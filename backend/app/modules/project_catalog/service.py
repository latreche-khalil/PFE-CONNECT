"""Project Catalog service: topic serialization and shared AI topic recommendation logic."""
from __future__ import annotations

import math
import re
from collections import Counter
from typing import Dict, List, Optional

from sqlalchemy.orm import Session, joinedload

from app.ai.embeddings import semantic_provider
from app.ai.taxonomy import canonicalize_skill, normalize_text
from app.domain.enums import TopicStatus
from app.models.entities import (
    AcademicDomain,
    AcademicLevel,
    AcademicProgram,
    ConceptBridge,
    Department,
    DepartmentMatchingConfig,
    Faculty,
    Professor,
    ProjectTopic,
    ResearchInterest,
    Skill,
    Student,
)


def _topic_domain_names(t: ProjectTopic) -> List[str]:
    """Return ordered, deduplicated primary + secondary domain names for a topic."""
    names: List[str] = []
    seen: set[str] = set()
    for raw in [t.domain] + [d.name for d in (t.domains_rel or []) if d and d.name]:
        cleaned = (raw or "").strip()
        key = normalize_text(cleaned)
        if cleaned and key and key not in seen:
            seen.add(key)
            names.append(cleaned)
    return names


def _topic_semantic_text(tp: ProjectTopic) -> str:
    """Canonical passage text used for both startup warmup and live topic matching."""
    return " ".join(
        [
            tp.title,
            tp.description,
            tp.problem_statement or "",
            " ".join(_topic_domain_names(tp)),
            " ".join(tp.keywords or []),
            " ".join(tp.required_skills or []),
            " ".join(tp.preferred_skills or []),
            " ".join(tp.required_technologies or []),
            tp.preferred_student_profile or "",
        ]
    )


def _collect_discovery_pools(
    db: Session, open_topics: List[ProjectTopic]
) -> tuple[Dict[str, dict], List[str], List[str], Dict[str, List[ProjectTopic]]]:
    """Collect deduplicated DB academic domains, concise concepts, and contextualized concept passages."""
    active_domains = (
        db.query(AcademicDomain)
        .filter(AcademicDomain.is_active.is_(True))
        .all()
    )
    topics_by_domain: Dict[str, List[ProjectTopic]] = {}
    concept_pool: List[str] = []
    concept_texts: List[str] = []
    seen_concepts_norm: set[str] = set()

    def _add_concept(raw: str, context_text: Optional[str] = None) -> None:
        cleaned = (raw or "").strip()
        if not cleaned or len(cleaned) > 64:
            return
        cn = normalize_text(cleaned)
        if cn and cn not in seen_concepts_norm:
            seen_concepts_norm.add(cn)
            concept_pool.append(cleaned)
            concept_texts.append((context_text or cleaned).strip())

    for tp in open_topics:
        for d_name in _topic_domain_names(tp):
            topics_by_domain.setdefault(normalize_text(d_name), []).append(tp)
        for kw in tp.keywords or []:
            _add_concept(kw)

    for ri in db.query(ResearchInterest).filter(ResearchInterest.is_active.is_(True)).all():
        ctx = f"{ri.name} ({', '.join(ri.related_domains)})" if ri.related_domains else ri.name
        _add_concept(ri.name, context_text=ctx)

    dom_buckets: Dict[str, dict] = {}
    for d in active_domains:
        dn = normalize_text(d.name)
        if not dn:
            continue
        bucket = dom_buckets.setdefault(dn, {"name": d.name, "tokens": []})
        bucket["tokens"].extend([d.name] + list(d.keywords or []) + list(d.related_domains or []))

    return dom_buckets, concept_pool, concept_texts, topics_by_domain


def warmup_open_topics_embedding_cache(db: Session) -> int:
    """Pre-compute neural vectors for open topics, DB domains, and concepts so first query is instant."""
    if not semantic_provider.enable_st:
        return 0
    topics = (
        db.query(ProjectTopic)
        .options(joinedload(ProjectTopic.domains_rel))
        .filter(ProjectTopic.status == TopicStatus.OPEN.value)
        .all()
    )
    if not topics:
        return 0
    dom_buckets, _concept_pool, concept_texts, _ = _collect_discovery_pools(db, topics)
    passages = [_topic_semantic_text(tp) for tp in topics]
    passages.extend(
        " ".join(dict.fromkeys(b["tokens"])) for b in dom_buckets.values() if b["tokens"]
    )
    passages.extend(concept_texts)
    return semantic_provider.warmup_passages(passages)


def serialize_topic(t: ProjectTopic) -> dict:
    """Serialize a ProjectTopic for authenticated portal consumers."""
    return {
        "id": t.id,
        "code": t.code,
        "professor_id": t.professor_id,
        "professor_name": t.professor.user.full_name,
        "professor_email": t.professor.user.email,
        "professor_specialization": t.professor.academic_specialization,
        "professor_remaining_capacity": max(
            0, t.professor.maximum_supervision_capacity - t.professor.current_supervision_count
        ),
        "title": t.title,
        "description": t.description,
        "problem_statement": t.problem_statement or "",
        "domain": t.domain,
        "domains": _topic_domain_names(t),
        "required_skills": list(t.required_skills or []),
        "preferred_skills": list(t.preferred_skills or []),
        "required_technologies": list(t.required_technologies or []),
        "keywords": list(t.keywords or []),
        "expected_objectives": t.expected_objectives or "",
        "expected_deliverables": list(t.expected_deliverables or []),
        "difficulty_level": t.difficulty_level,
        "preferred_student_profile": t.preferred_student_profile or "",
        "min_team_size": t.min_team_size,
        "max_team_size": t.max_team_size,
        "available_capacity": t.available_capacity,
        "status": t.status,
        "created_at": t.created_at.isoformat(),
    }


def _build_db_matching_context(db: Session) -> dict:
    """Load discipline-agnostic taxonomy, aliases, bridges, levels, programs, and weights from DB."""
    bridges = [
        (b.source_term, b.target_term)
        for b in db.query(ConceptBridge).filter(ConceptBridge.is_active.is_(True)).all()
    ]

    skill_alias_map: Dict[str, str] = {}
    for sk in db.query(Skill).filter(Skill.is_active.is_(True)).all():
        canon = normalize_text(sk.normalized_name or sk.name)
        if not canon:
            continue
        skill_alias_map[canon] = canon
        skill_alias_map[normalize_text(sk.name)] = canon
        for alias in sk.aliases or []:
            an = normalize_text(alias)
            if an:
                skill_alias_map[an] = canon

    domain_relations: Dict[str, set[str]] = {}
    for dom in db.query(AcademicDomain).filter(AcademicDomain.is_active.is_(True)).all():
        dn = normalize_text(dom.name)
        if not dn:
            continue
        rel_set = domain_relations.setdefault(dn, set())
        for rel in dom.related_domains or []:
            rn = normalize_text(rel)
            if rn:
                rel_set.add(rn)
                domain_relations.setdefault(rn, set()).add(dn)

    levels = db.query(AcademicLevel).filter(AcademicLevel.is_active.is_(True)).all()
    programs = db.query(AcademicProgram).filter(AcademicProgram.is_active.is_(True)).all()

    weights_by_dept: Dict[int, tuple[float, float, float, float]] = {}
    for cfg in db.query(DepartmentMatchingConfig).all():
        raw = (
            max(0.0, float(cfg.topic_weight_skills)),
            max(0.0, float(cfg.topic_weight_semantic)),
            max(0.0, float(cfg.topic_weight_domain)),
            max(0.0, float(cfg.topic_weight_research)),
        )
        total = sum(raw)
        if total > 0:
            weights_by_dept[cfg.department_id] = tuple(v / total for v in raw)  # type: ignore[assignment]

    return {
        "bridges": bridges,
        "skill_alias_map": skill_alias_map,
        "domain_relations": domain_relations,
        "levels": levels,
        "programs": programs,
        "weights_by_dept": weights_by_dept,
    }


def _canon_skill(raw: str, alias_map: Dict[str, str]) -> str:
    norm = normalize_text(raw)
    if not norm:
        return ""
    if norm in alias_map:
        return alias_map[norm]
    fallback = normalize_text(canonicalize_skill(raw))
    return alias_map.get(fallback, fallback)


def _expand_skill_terms(raw_skills: List[str], alias_map: Dict[str, str]) -> set[str]:
    """Canonicalize skills and split compound labels like 'C / C++' or 'Arduino / ESP32'."""
    out: set[str] = set()
    for raw in raw_skills or []:
        if not raw or not raw.strip():
            continue
        c_full = _canon_skill(raw, alias_map)
        if c_full:
            out.add(c_full)
        if "/" in raw or "&" in raw:
            for part in re.split(r"[/&]+", raw):
                c_part = _canon_skill(part.strip(), alias_map)
                if c_part and len(c_part) >= 2:
                    out.add(c_part)
    return out


def _build_bridge_lookup(db_bridges: List[tuple[str, str]]) -> Dict[str, set[str]]:
    """Bidirectional FR <-> EN concept bridge map for cross-lingual skill & research matching."""
    from app.ai.embeddings import _CONCEPT_BRIDGES

    lookup: Dict[str, set[str]] = {}
    for raw_src, raw_tgt in list(_CONCEPT_BRIDGES) + list(db_bridges or []):
        src = normalize_text(raw_src)
        tgt = normalize_text(raw_tgt)
        if not src or not tgt:
            continue
        lookup.setdefault(src, set()).add(tgt)
        lookup.setdefault(tgt, set()).add(src)
    return lookup


def _term_variants(term_norm: str, bridge_lookup: Dict[str, set[str]]) -> set[str]:
    variants = {term_norm}
    for src, targets in bridge_lookup.items():
        if src == term_norm or (len(src) >= 5 and (src in term_norm or term_norm in src)):
            variants.update(targets)
    return variants


def _match_student_levels_and_programs(
    academic_year: str,
    specialization: str,
    levels: List[AcademicLevel],
    programs: List[AcademicProgram],
) -> tuple[set[int], set[str], set[int], set[str]]:
    """Resolve student's academic level & program IDs/tokens strictly from DB records."""
    combined = normalize_text(f"{academic_year} {specialization}").strip()
    spec_norm = normalize_text(specialization or "").strip()

    matched_level_ids: set[int] = set()
    matched_level_tokens: set[str] = set()
    for lvl in levels:
        code_n = normalize_text(lvl.code)
        label_n = normalize_text(lvl.label)
        if combined and (
            (code_n and f" {code_n} " in f" {combined} ")
            or (label_n and label_n in combined)
        ):
            matched_level_ids.add(lvl.id)
            if code_n:
                matched_level_tokens.add(code_n)
            if label_n:
                matched_level_tokens.add(label_n)
                first_word = label_n.split()[0]
                if len(first_word) >= 4:
                    matched_level_tokens.add(first_word)

    matched_program_ids: set[int] = set()
    matched_program_codes: set[str] = set()
    for prog in programs:
        if matched_level_ids and prog.level_id not in matched_level_ids:
            continue
        pcode_n = normalize_text(prog.code)
        pname_n = normalize_text(prog.name)
        pcode_spaced = pcode_n.replace("_", " ")
        if spec_norm and (
            spec_norm == pname_n
            or (pname_n and pname_n in spec_norm)
            or (len(spec_norm) >= 4 and spec_norm in pname_n)
            or (pcode_n and pcode_n in spec_norm)
            or (pcode_spaced and pcode_spaced in spec_norm)
        ):
            matched_program_ids.add(prog.id)
            if pcode_n:
                matched_program_codes.add(pcode_n)

    return matched_level_ids, matched_level_tokens, matched_program_ids, matched_program_codes


def _score_open_topics(
    db: Session,
    *,
    technical_skills: List[str],
    specialization: str,
    academic_year: str = "",
    research_interests: Optional[List[str]] = None,
    bio_or_description: str = "",
    limit: int = 20,
    provider=None,
    force_tfidf: bool = False,
    exploratory_mode: bool = False,
) -> tuple[str, int, List[tuple[ProjectTopic, dict]]]:
    """DB-driven, discipline-agnostic AI semantic + smoothed IDF + multi-domain topic ranking."""
    topics = (
        db.query(ProjectTopic)
        .options(
            joinedload(ProjectTopic.professor).joinedload(Professor.user),
            joinedload(ProjectTopic.domains_rel),
            joinedload(ProjectTopic.target_programs).joinedload(AcademicProgram.level),
            joinedload(ProjectTopic.research_interests_rel),
        )
        .filter(ProjectTopic.status == TopicStatus.OPEN.value)
        .all()
    )
    if not topics:
        return semantic_provider.active_backend, 0, []

    ctx = _build_db_matching_context(db)
    alias_map = ctx["skill_alias_map"]
    domain_relations = ctx["domain_relations"]
    weights_by_dept = ctx["weights_by_dept"]
    levels = ctx["levels"]
    programs = ctx["programs"]

    student_skills_norm = _expand_skill_terms(technical_skills or [], alias_map)
    bridge_lookup = _build_bridge_lookup(ctx["bridges"])
    # Expand student skill set with cross-lingual FR<->EN concept equivalents for matching
    student_skills_expanded: set[str] = set(student_skills_norm)
    for sk in student_skills_norm:
        student_skills_expanded.update(_term_variants(sk, bridge_lookup))
    student_ri_norms = [normalize_text(r) for r in (research_interests or []) if normalize_text(r)]
    student_text = " ".join(
        [
            specialization or "",
            academic_year or "",
            " ".join(technical_skills or []),
            " ".join(research_interests or []),
            bio_or_description or "",
        ]
    ).strip()

    topic_texts = [_topic_semantic_text(tp) for tp in topics]
    active_provider = provider or semantic_provider
    sims, backend_name = active_provider.compute_similarities(
        student_text,
        topic_texts,
        force_tfidf=force_tfidf,
        concept_bridges=ctx["bridges"] or None,
    )

    spec_norm = normalize_text(specialization or "")
    spec_tokens = [tok for tok in spec_norm.split() if len(tok) >= 4]
    (
        student_level_ids,
        student_level_tokens,
        student_program_ids,
        student_program_codes,
    ) = _match_student_levels_and_programs(academic_year, specialization, levels, programs)

    # Identify all DB level tokens for generic cross-level mismatch detection (no hardcoded L3/M2 strings)
    all_level_tokens_by_id: Dict[int, set[str]] = {}
    for lvl in levels:
        toks = set()
        if normalize_text(lvl.code):
            toks.add(normalize_text(lvl.code))
        lbl = normalize_text(lvl.label)
        if lbl:
            toks.add(lbl)
            if len(lbl.split()[0]) >= 4:
                toks.add(lbl.split()[0])
        all_level_tokens_by_id[lvl.id] = toks

    # Resolve student's domain(s) in the DB domain relation graph
    student_related_doms: set[str] = set()
    for dn, rels in domain_relations.items():
        if dn and spec_norm and (dn == spec_norm or dn in spec_norm or spec_norm in dn):
            student_related_doms.update(rels)

    # Compute IDF across all open topics so rare, specialized skills give stronger signal
    topic_skill_df: Dict[str, int] = {}
    for tp in topics:
        seen_tp = {
            cs
            for s in ((tp.required_skills or []) + (tp.required_technologies or []))
            if (cs := _canon_skill(s, alias_map))
        }
        for sk in seen_tp:
            topic_skill_df[sk] = topic_skill_df.get(sk, 0) + 1
    n_topics = max(1, len(topics))

    def _idf(sk_norm: str) -> float:
        return math.log((n_topics + 1.0) / (topic_skill_df.get(sk_norm, 1) + 1.0)) + 1.0

    student_tot_idf = sum(_idf(sk) for sk in student_skills_norm)

    scored: List[tuple[ProjectTopic, dict]] = []
    for tp, sem_sim in zip(topics, sims):
        # 1. Smoothed IDF skill score + text/cross-lingual grounding (prevents low recall on short wizards)
        req_all = list(dict.fromkeys((tp.required_skills or []) + (tp.required_technologies or [])))
        topic_desc_norm = normalize_text(
            f"{tp.title} {tp.description or ''} {tp.problem_statement or ''} {' '.join(tp.keywords or [])}"
        )
        topic_desc_padded = f" {topic_desc_norm} "

        matched_sk: List[str] = []
        missing_sk: List[str] = []
        w_hits = 0.0
        w_tot = 0.0
        matched_norms: set[str] = set()
        for s in req_all:
            sk_norm = _canon_skill(s, alias_map)
            w_idf = _idf(sk_norm)
            w_tot += w_idf
            sk_variants = _term_variants(sk_norm, bridge_lookup) if sk_norm else set()
            is_direct_match = bool(sk_norm and (sk_norm in student_skills_expanded or (sk_variants & student_skills_expanded)))
            if is_direct_match:
                matched_sk.append(s)
                w_hits += w_idf
                matched_norms.add(sk_norm)
            else:
                missing_sk.append(s)

        # Also detect student skills/specialties mentioned directly in the topic title/description/keywords
        text_hits = 0
        for raw_st in technical_skills or []:
            st_norm = _canon_skill(raw_st, alias_map)
            if not st_norm or st_norm in matched_norms or len(st_norm) < 3:
                continue
            st_variants = _term_variants(st_norm, bridge_lookup)
            if any(
                (len(v) >= 4 and f" {v} " in topic_desc_padded)
                or (len(v) >= 6 and v in topic_desc_norm)
                for v in st_variants
            ):
                text_hits += 1
                if raw_st not in matched_sk:
                    matched_sk.append(raw_st)
                matched_norms.add(st_norm)

        if w_tot > 0 and student_tot_idf > 0:
            # Gentle Bayesian smoothing + focus on covering topic needs without over-penalizing extra student skills
            topic_cov = w_hits / (w_tot + 0.45)
            student_cov = min(1.0, sum(_idf(sk) for sk in matched_norms) / student_tot_idf)
            text_bonus = min(0.28, 0.14 * text_hits)
            skill_ratio = min(1.0, 0.75 * topic_cov + 0.25 * student_cov + text_bonus)
        elif text_hits > 0:
            skill_ratio = min(0.85, 0.35 + 0.18 * text_hits)
        elif w_tot > 0:
            skill_ratio = 0.35
        else:
            skill_ratio = 0.35

        # Preferred skills act strictly as an additive bonus (up to +0.15, capped at 1.0), never a penalty
        pref_skills = list(dict.fromkeys(tp.preferred_skills or []))
        matched_pref = [
            s for s in pref_skills if _canon_skill(s, alias_map) in student_skills_norm
        ]
        if pref_skills and matched_pref:
            pref_bonus = min(0.15, 0.15 * (len(matched_pref) / len(pref_skills)))
            skill_ratio = min(1.0, skill_ratio + pref_bonus)

        # 2. Sharp DB-driven multi-domain score
        dom_names = _topic_domain_names(tp)
        primary_dom_norm = normalize_text(dom_names[0]) if dom_names else ""
        secondary_dom_norms = [normalize_text(d) for d in dom_names[1:]]
        domain_match_label: Optional[str] = None

        if primary_dom_norm and spec_norm and (
            primary_dom_norm == spec_norm
            or primary_dom_norm in spec_norm
            or (len(spec_norm) >= 4 and spec_norm in primary_dom_norm)
        ):
            domain_score = 1.0
            domain_match_label = dom_names[0]
        elif any(
            sd and spec_norm and (sd == spec_norm or sd in spec_norm or (len(spec_norm) >= 4 and spec_norm in sd))
            for sd in secondary_dom_norms
        ):
            domain_score = 0.82
            domain_match_label = next(
                (d for d in dom_names[1:] if normalize_text(d) in spec_norm or spec_norm in normalize_text(d)),
                dom_names[0],
            )
        elif any(
            dn in student_related_doms
            or any(tok in dn for tok in spec_tokens if len(tok) >= 5)
            for dn in ([primary_dom_norm] + secondary_dom_norms)
            if dn
        ):
            domain_score = 0.52
        else:
            domain_score = 0.12

        # 3. DB-driven level & program alignment (works for any department's AcademicLevel / AcademicProgram)
        prof_target = normalize_text(tp.preferred_student_profile or "")
        tp_progs = list(tp.target_programs or [])
        tp_prog_ids = {p.id for p in tp_progs}
        tp_level_ids = {p.level_id for p in tp_progs if p.level_id is not None}

        program_matched = bool(
            (student_program_ids and (student_program_ids & tp_prog_ids))
            or any(pc in prof_target for pc in student_program_codes)
        )
        level_mismatch = False
        if program_matched:
            level_score = 1.0
        elif student_level_ids and tp_level_ids:
            if student_level_ids & tp_level_ids:
                level_score = 0.90
            else:
                level_score = 0.15
                level_mismatch = True
        elif student_level_tokens and prof_target:
            if any(tok in prof_target for tok in student_level_tokens):
                level_score = 0.88
            else:
                other_level_mentioned = any(
                    lid not in student_level_ids and any(tok in prof_target for tok in toks)
                    for lid, toks in all_level_tokens_by_id.items()
                )
                if other_level_mentioned:
                    level_score = 0.15
                    level_mismatch = True
                else:
                    level_score = 0.65
        else:
            level_score = 0.70

        # 4. Explicit research interests & topic keywords alignment (discipline-agnostic)
        topic_kw_pool = [
            normalize_text(k)
            for k in (
                list(tp.keywords or [])
                + [ri.name for ri in (tp.research_interests_rel or [])]
                + dom_names
            )
            if normalize_text(k)
        ]
        topic_full_norm = normalize_text(
            f"{tp.title} {tp.description or ''} {tp.problem_statement or ''} {' '.join(topic_kw_pool)}"
        )
        matched_ri: List[str] = []
        if student_ri_norms:
            for raw_ri, ri_norm in zip(research_interests or [], student_ri_norms):
                ri_variants = _term_variants(ri_norm, bridge_lookup)
                matched_here = False
                for v in ri_variants:
                    v_tokens = [tok for tok in v.split() if len(tok) >= 4]
                    if (
                        v in topic_full_norm
                        or any(v in kw or kw in v for kw in topic_kw_pool)
                        or (len(v_tokens) >= 2 and all(tok in topic_full_norm for tok in v_tokens[:2]))
                    ):
                        matched_here = True
                        break
                if matched_here:
                    matched_ri.append(raw_ri)
            ri_score = min(1.0, len(matched_ri) / max(1, min(len(student_ri_norms), 3)))
            research_fit_score = 0.55 * ri_score + 0.45 * level_score
        else:
            research_fit_score = level_score

        # 5. Weighted combination from DB DepartmentMatchingConfig (semantic-first in exploratory Discovery mode)
        if exploratory_mode:
            w_skills, w_sem, w_dom, w_ri = 0.10, 0.50, 0.20, 0.20
        else:
            w_skills, w_sem, w_dom, w_ri = weights_by_dept.get(
                tp.department_id or -1, (0.35, 0.25, 0.22, 0.18)
            )
        # Dynamically shift unused structured weights into semantic similarity when user leaves skills/domain blank
        if not student_skills_norm:
            w_sem += w_skills * 0.85
            w_skills *= 0.15
        if not spec_norm:
            w_sem += w_dom * 0.85
            w_dom *= 0.15
        w_sum = w_skills + w_sem + w_dom + w_ri
        if w_sum > 0:
            w_skills, w_sem, w_dom, w_ri = (
                w_skills / w_sum,
                w_sem / w_sum,
                w_dom / w_sum,
                w_ri / w_sum,
            )

        combined = (
            w_skills * skill_ratio
            + w_sem * sem_sim
            + w_dom * domain_score
            + w_ri * research_fit_score
        )
        if level_mismatch:
            combined *= 0.72

        has_slots = bool(
            tp.professor
            and tp.professor.availability
            and tp.professor.current_supervision_count < tp.professor.maximum_supervision_capacity
        )
        if not has_slots:
            combined *= 0.88

        reasons: List[str] = []
        if domain_match_label:
            reasons.append(f"Domaine aligné : {domain_match_label}")
        if program_matched:
            reasons.append("Parcours académique exactement compatible")
        if matched_sk:
            reasons.append(f"Compétences maîtrisées : {', '.join(matched_sk[:4])}")
        if matched_pref:
            reasons.append(f"Compétences appréciées (bonus) : {', '.join(matched_pref[:3])}")
        if matched_ri:
            reasons.append(f"Axes / mots-clés alignés : {', '.join(matched_ri[:3])}")
        if sem_sim >= 0.42:
            reasons.append(f"Proximité sémantique : {round(sem_sim * 100)}%")
        if not reasons:
            reasons.append("Sujet ouvert compatible avec votre profil académique")

        remaining_cap = (
            max(0, tp.professor.maximum_supervision_capacity - tp.professor.current_supervision_count)
            if tp.professor
            else 0
        )
        metrics = {
            "match_score": round(min(100.0, combined * 100.0), 1),
            "score_breakdown": {
                "skills": round(skill_ratio * 100.0, 1),
                "semantic": round(sem_sim * 100.0, 1),
                "domain": round(domain_score * 100.0, 1),
                "research_and_fit": round(research_fit_score * 100.0, 1),
            },
            "matched_skills": matched_sk,
            "missing_skills": missing_sk,
            "skill_coverage_pct": round((len(matched_sk) / len(req_all)) * 100) if req_all else 0,
            "match_reasons": reasons,
            "_has_slots": has_slots,
            "_remaining_capacity": remaining_cap,
        }
        scored.append((tp, metrics))

    scored.sort(key=lambda pair: (-pair[1]["match_score"], -pair[1]["_remaining_capacity"], pair[0].id))
    return backend_name, len(topics), scored[:limit]


def recommend_topics_for_student_profile(
    db: Session,
    *,
    technical_skills: List[str],
    specialization: str,
    academic_year: str = "",
    research_interests: Optional[List[str]] = None,
    bio: str = "",
    limit: int = 20,
) -> dict:
    """Authenticated student topic recommendation response (preserves internal portal fields)."""
    backend_name, _total, ranked = _score_open_topics(
        db,
        technical_skills=technical_skills,
        specialization=specialization,
        academic_year=academic_year,
        research_interests=research_interests,
        bio_or_description=bio,
        limit=limit,
    )
    items = []
    for tp, m in ranked:
        row = serialize_topic(tp)
        row["match_score"] = m["match_score"]
        row["score_breakdown"] = m["score_breakdown"]
        row["matched_skills"] = m["matched_skills"]
        row["missing_skills"] = m["missing_skills"]
        row["skill_coverage_pct"] = m["skill_coverage_pct"]
        row["match_reasons"] = m["match_reasons"]
        items.append(row)
    return {
        "semantic_backend": backend_name,
        "student_specialization": specialization,
        "items": items,
    }


def _serialize_public_scored_topic(
    tp: ProjectTopic,
    m: dict,
    *,
    availability_status: Optional[str] = None,
) -> dict:
    """Strictly sanitized public topic serialization shared by matching and discovery."""
    row = {
        "code": tp.code,
        "title": tp.title,
        "description": tp.description,
        "problem_statement": tp.problem_statement or "",
        "domain": tp.domain,
        "domains": _topic_domain_names(tp),
        "required_skills": list(tp.required_skills or []),
        "preferred_skills": list(tp.preferred_skills or []),
        "required_technologies": list(tp.required_technologies or []),
        "keywords": list(tp.keywords or []),
        "expected_objectives": tp.expected_objectives or "",
        "expected_deliverables": list(tp.expected_deliverables or []),
        "difficulty_level": tp.difficulty_level,
        "preferred_student_profile": tp.preferred_student_profile or "",
        "min_team_size": tp.min_team_size,
        "max_team_size": tp.max_team_size,
        "supervisor_name": tp.professor.user.full_name if tp.professor and tp.professor.user else "",
        "supervisor_specialization": tp.professor.academic_specialization if tp.professor else "",
        "accepting_applications": bool(tp.available_capacity > 0 and m["_has_slots"]),
        "match_score": m["match_score"],
        "score_breakdown": m["score_breakdown"],
        "matched_skills": m["matched_skills"],
        "missing_skills": m["missing_skills"],
        "skill_coverage_pct": m["skill_coverage_pct"],
        "match_reasons": m["match_reasons"],
    }
    if availability_status is not None:
        row["availability_status"] = availability_status
    return row


def recommend_public_topics(
    db: Session,
    *,
    skills: List[str],
    academic_domain: str,
    academic_level: str = "",
    research_interests: Optional[List[str]] = None,
    description: str = "",
    limit: int = 10,
) -> dict:
    """Stateless public topic recommendation response strictly stripped of internal IDs and PII."""
    backend_name, total_evaluated, ranked = _score_open_topics(
        db,
        technical_skills=skills,
        specialization=academic_domain,
        academic_year=academic_level,
        research_interests=research_interests,
        bio_or_description=description,
        limit=limit,
    )
    return {
        "semantic_backend": backend_name,
        "academic_domain": academic_domain,
        "total_evaluated": total_evaluated,
        "items": [_serialize_public_scored_topic(tp, m) for tp, m in ranked],
    }


def discover_public_projects(
    db: Session,
    *,
    interest_text: str,
    academic_level: str = "",
    current_skills: Optional[List[str]] = None,
    limit: int = 8,
) -> dict:
    """DB-driven Academic Project Discovery Engine for exploratory students.

    1. Interprets free-text multilingual interests (AR/FR/EN) via embeddings + DB ConceptBridges.
    2. Extracts academic concepts & related DB domains without hardcoded discipline terms.
    3. Ranks existing open department topics (`AVAILABLE_IN_DEPARTMENT`).
    4. Aggregates recommended skills to develop from top matching topics.
    5. Synthesizes distinct exploratory research directions (`EXPLORATORY_IDEA_NOT_YET_PROPOSED`).
    """
    ctx = _build_db_matching_context(db)
    bridges = ctx["bridges"] or None
    alias_map = ctx["skill_alias_map"]

    open_topics = (
        db.query(ProjectTopic)
        .options(
            joinedload(ProjectTopic.professor).joinedload(Professor.user),
            joinedload(ProjectTopic.domains_rel),
        )
        .filter(ProjectTopic.status == TopicStatus.OPEN.value)
        .order_by(ProjectTopic.id.asc())
        .all()
    )
    open_topics.sort(key=_topic_numeric_sort_key)

    dom_buckets, concept_pool, concept_texts, topics_by_domain = _collect_discovery_pools(db, open_topics)

    # 1. Batch-score DB academic domains in one call
    related_domains: List[dict] = []
    if dom_buckets:
        dom_keys = list(dom_buckets.keys())
        dom_texts = [" ".join(dict.fromkeys(dom_buckets[k]["tokens"])) for k in dom_keys]
        dom_sims, _ = semantic_provider.compute_similarities(
            interest_text, dom_texts, concept_bridges=bridges
        )
        ranked_doms = sorted(
            zip(dom_keys, dom_sims),
            key=lambda pair: (
                -(pair[1] + (0.04 if topics_by_domain.get(pair[0]) else 0.0)),
                -len(topics_by_domain.get(pair[0], [])),
            ),
        )
        top_dom_score = ranked_doms[0][1] if ranked_doms else 0.0
        strong_doms = [
            (k, s) for k, s in ranked_doms if s >= max(0.08, top_dom_score * 0.55)
        ]
        selected_doms = (strong_doms or ranked_doms)[:4]
        for k, s in selected_doms:
            dom_topics = topics_by_domain.get(k, [])
            related_domains.append(
                {
                    "domain": dom_buckets[k]["name"],
                    "relevance_pct": round(min(100.0, s * 100.0), 1),
                    "available_topics_count": len(dom_topics),
                    "sample_topic_titles": [t.title for t in dom_topics[:2]],
                }
            )

    # Batch-score concise academic concepts in one call using contextualized passages
    detected_concepts: List[str] = []
    if concept_pool:
        c_sims, _ = semantic_provider.compute_similarities(
            interest_text, concept_texts, concept_bridges=bridges
        )
        ranked_concepts = sorted(zip(concept_pool, c_sims), key=lambda pair: -pair[1])
        top_c_score = ranked_concepts[0][1] if ranked_concepts else 0.0
        strong_concepts = [
            name for name, sc in ranked_concepts if sc >= max(0.12, top_c_score * 0.65)
        ]
        detected_concepts = (strong_concepts or [name for name, _sc in ranked_concepts])[:8]

    # 2. Rank real open department topics in semantic-first exploratory mode anchored on top discovered domains
    backend_name, total_evaluated, ranked_topics = _score_open_topics(
        db,
        technical_skills=list(current_skills or []),
        specialization=", ".join(d["domain"] for d in related_domains[:2]),
        academic_year=academic_level,
        research_interests=detected_concepts[:2],
        bio_or_description=interest_text,
        limit=limit,
        exploratory_mode=True,
    )
    available_topics = [
        _serialize_public_scored_topic(
            tp, m, availability_status="AVAILABLE_IN_DEPARTMENT"
        )
        for tp, m in ranked_topics
    ]

    # 3. Aggregate skills to develop across top available topics (excluding skills student already knows)
    known_norm = {
        cs for s in (current_skills or []) if (cs := _canon_skill(s, alias_map))
    }
    skill_freq: Counter[str] = Counter()
    skill_display: Dict[str, str] = {}
    for tp, _m in ranked_topics:
        per_topic_seen: set[str] = set()
        for raw_sk in (
            list(tp.required_skills or [])
            + list(tp.required_technologies or [])
            + list(tp.preferred_skills or [])
        ):
            cn = _canon_skill(raw_sk, alias_map)
            if not cn or cn in known_norm or cn in per_topic_seen:
                continue
            per_topic_seen.add(cn)
            skill_freq[cn] += 1
            skill_display.setdefault(cn, raw_sk.strip())

    skills_to_develop = [
        {
            "skill": skill_display[cn],
            "frequency": cnt,
            "reason": f"Demandée dans {cnt} sujet(s) proche(s) de vos centres d'intérêt",
        }
        for cn, cnt in skill_freq.most_common(8)
    ]

    # 4. Synthesize distinct exploratory research directions NOT yet proposed verbatim by a supervisor
    top_title_blob = normalize_text(" ".join(t["title"] for t in available_topics))
    exploratory_directions: List[dict] = []
    top_skills_pool = [item["skill"] for item in skills_to_develop[:4]]
    fallback_dom = related_domains[0]["domain"] if related_domains else "Interdisciplinaire"

    # Combine top concepts that are NOT verbatim covered as a standalone topic title
    uncovered_concepts = [
        c for c in detected_concepts if normalize_text(c) not in top_title_blob
    ]
    seed_concepts = uncovered_concepts or detected_concepts

    def _looks_redundant(concept_str: str, dom_str: str) -> bool:
        c_toks = [t[:5] for t in normalize_text(concept_str).split() if len(t) >= 4]
        d_toks = [t[:5] for t in normalize_text(dom_str).split() if len(t) >= 4]
        if not c_toks or not d_toks:
            return False
        overlap = sum(1 for ct in c_toks if any(ct == dt for dt in d_toks))
        return overlap >= min(len(c_toks), len(d_toks))

    for idx in range(min(3, max(1, len(related_domains)))):
        dom_name = related_domains[idx]["domain"] if idx < len(related_domains) else fallback_dom
        c_primary = next(
            (c for c in seed_concepts[idx:] + seed_concepts[:idx] if not _looks_redundant(c, dom_name)),
            seed_concepts[idx % len(seed_concepts)] if seed_concepts else dom_name,
        )
        c_secondary = next(
            (c for c in detected_concepts if c != c_primary and not _looks_redundant(c, dom_name)),
            dom_name,
        )
        related_pair = list(dict.fromkeys([c for c in (c_primary, c_secondary) if c]))
        direction_title = (
            f"{c_primary} appliqué à {dom_name}"
            if not _looks_redundant(c_primary, dom_name)
            else f"Approche exploratoire avancée en {dom_name} ({c_secondary})"
        )
        exploratory_directions.append(
            {
                "direction_title": direction_title,
                "research_domain": dom_name,
                "related_concepts": related_pair,
                "rationale": (
                    "Piste exploratoire générée par croisement de vos intérêts avec le référentiel "
                    "académique — non encore proposée directement par un encadrant."
                ),
                "suggested_skills": top_skills_pool[:3],
                "availability_status": "EXPLORATORY_IDEA_NOT_YET_PROPOSED",
            }
        )

    return {
        "semantic_backend": backend_name,
        "interest_text": interest_text,
        "total_evaluated": total_evaluated,
        "detected_concepts": detected_concepts,
        "related_domains": related_domains,
        "skills_to_develop": skills_to_develop,
        "available_topics": available_topics,
        "exploratory_directions": exploratory_directions,
    }


def get_public_matching_options(db: Session) -> dict:
    """Return distinct public catalog domains, top skills, and research themes from DB (no IDs/PII)."""
    open_topics = (
        db.query(ProjectTopic)
        .options(joinedload(ProjectTopic.domains_rel))
        .filter(ProjectTopic.status == TopicStatus.OPEN.value)
        .all()
    )
    domain_set: set[str] = set()
    skill_counts: Counter[str] = Counter()
    research_counts: Counter[str] = Counter()

    for tp in open_topics:
        for dom_name in _topic_domain_names(tp):
            domain_set.add(dom_name)
        for s in (tp.required_skills or []) + (tp.required_technologies or []) + (tp.preferred_skills or []):
            cleaned = (s or "").strip()
            if cleaned:
                skill_counts[cleaned] += 1
        for kw in tp.keywords or []:
            cleaned = (kw or "").strip()
            if cleaned and cleaned not in domain_set:
                research_counts[cleaned] += 1

    domains = sorted(domain_set)

    for (ri_list,) in db.query(Professor.research_interests).all():
        for r in ri_list or []:
            cleaned = (r or "").strip()
            if cleaned:
                research_counts[cleaned] += 1
    for (ri_list,) in db.query(Student.research_interests).all():
        for r in ri_list or []:
            cleaned = (r or "").strip()
            if cleaned:
                research_counts[cleaned] += 1

    return {
        "academic_domains": domains,
        "academic_levels": ["Licence 3", "Master 2"],
        "skills": [k for k, _ in skill_counts.most_common(30)],
        "research_interests": [k for k, _ in research_counts.most_common(20)],
    }


def _topic_numeric_sort_key(tp: ProjectTopic) -> tuple[int, int, int]:
    code = (tp.code or "").strip().lower()
    if code.startswith("projet-") and code.split("-", 1)[1].isdigit():
        return (0, int(code.split("-", 1)[1]), tp.id)
    return (1, tp.id, tp.id)


def list_public_catalog_topics(
    db: Session,
    *,
    domain: Optional[str] = None,
    level: Optional[str] = None,
    q: Optional[str] = None,
    page: int = 1,
    page_size: int = 20,
) -> dict:
    """Return paginated public-safe open PFE topics ordered projet-1..N (no IDs, emails, or PII)."""
    topics = (
        db.query(ProjectTopic)
        .options(
            joinedload(ProjectTopic.professor).joinedload(Professor.user),
            joinedload(ProjectTopic.domains_rel),
        )
        .filter(ProjectTopic.status == TopicStatus.OPEN.value)
        .order_by(ProjectTopic.id.asc())
        .all()
    )
    topics.sort(key=_topic_numeric_sort_key)

    dom_filter = normalize_text(domain or "")
    lvl_filter = (level or "").strip().upper()
    q_filter = normalize_text(q or "")

    filtered: List[ProjectTopic] = []
    for tp in topics:
        dom_names = _topic_domain_names(tp)
        if dom_filter and not any(normalize_text(d) == dom_filter for d in dom_names):
            continue
        prof_target = normalize_text(tp.preferred_student_profile or "")
        if lvl_filter == "L3" and "licence" not in prof_target:
            continue
        if lvl_filter == "M2" and "master" not in prof_target:
            continue
        if q_filter:
            sup_name = tp.professor.user.full_name if tp.professor and tp.professor.user else ""
            hay = normalize_text(
                " ".join(
                    [
                        tp.code or "",
                        tp.title,
                        tp.description,
                        tp.problem_statement or "",
                        sup_name,
                        tp.preferred_student_profile or "",
                        " ".join(dom_names),
                        " ".join(tp.required_skills or []),
                        " ".join(tp.preferred_skills or []),
                        " ".join(tp.required_technologies or []),
                        " ".join(tp.keywords or []),
                    ]
                )
            )
            if q_filter not in hay:
                continue
        filtered.append(tp)

    total = len(filtered)
    total_pages = max(1, math.ceil(total / page_size))
    safe_page = min(max(1, page), total_pages)
    start = (safe_page - 1) * page_size
    page_items = filtered[start : start + page_size]

    items = []
    for tp in page_items:
        has_slots = bool(
            tp.professor
            and tp.professor.availability
            and tp.professor.current_supervision_count < tp.professor.maximum_supervision_capacity
        )
        items.append(
            {
                "code": tp.code,
                "title": tp.title,
                "description": tp.description,
                "problem_statement": tp.problem_statement or "",
                "domain": tp.domain,
                "domains": _topic_domain_names(tp),
                "required_skills": list(tp.required_skills or []),
                "preferred_skills": list(tp.preferred_skills or []),
                "required_technologies": list(tp.required_technologies or []),
                "keywords": list(tp.keywords or []),
                "expected_objectives": tp.expected_objectives or "",
                "expected_deliverables": list(tp.expected_deliverables or []),
                "difficulty_level": tp.difficulty_level,
                "preferred_student_profile": tp.preferred_student_profile or "",
                "min_team_size": tp.min_team_size,
                "max_team_size": tp.max_team_size,
                "supervisor_name": tp.professor.user.full_name if tp.professor and tp.professor.user else "",
                "supervisor_specialization": tp.professor.academic_specialization if tp.professor else "",
                "accepting_applications": bool(tp.available_capacity > 0 and has_slots),
            }
        )

    return {
        "total": total,
        "page": safe_page,
        "page_size": page_size,
        "total_pages": total_pages,
        "items": items,
    }


def get_public_landing_overview(db: Session) -> dict:
    """Return real, sanitized database metrics, configurable disciplines, and live sample topics."""
    open_topics = (
        db.query(ProjectTopic)
        .options(
            joinedload(ProjectTopic.professor).joinedload(Professor.user),
            joinedload(ProjectTopic.domains_rel),
        )
        .filter(ProjectTopic.status == TopicStatus.OPEN.value)
        .order_by(ProjectTopic.id.asc())
        .all()
    )
    open_topics.sort(key=_topic_numeric_sort_key)

    domain_set: set[str] = set()
    for tp in open_topics:
        for dom_name in _topic_domain_names(tp):
            domain_set.add(dom_name)

    active_supervisors = db.query(Professor).filter(Professor.availability.is_(True)).count()
    all_departments = db.query(Department).order_by(Department.id.asc()).all()
    configured_disciplines = [{"code": d.code, "name": d.name} for d in all_departments]

    # Build real Faculty -> Departments hierarchy with actual topic & supervisor counts (no fabricated usage)
    topics_by_dept: Counter[int] = Counter()
    for tp in open_topics:
        if tp.department_id is not None:
            topics_by_dept[tp.department_id] += 1

    profs_by_dept: Counter[int] = Counter()
    for (dept_id,) in db.query(Professor.department_id).filter(Professor.availability.is_(True)).all():
        if dept_id is not None:
            profs_by_dept[dept_id] += 1

    faculties = db.query(Faculty).order_by(Faculty.id.asc()).all()
    academic_units = []
    for fac in faculties:
        fac_depts = [d for d in all_departments if d.faculty_id == fac.id]
        if not fac_depts:
            continue
        academic_units.append(
            {
                "faculty_code": fac.code,
                "faculty_name": fac.name,
                "departments": [
                    {
                        "code": d.code,
                        "name": d.name,
                        "open_topics_count": topics_by_dept.get(d.id, 0),
                        "supervisors_count": profs_by_dept.get(d.id, 0),
                        "has_active_catalog": topics_by_dept.get(d.id, 0) > 0,
                    }
                    for d in fac_depts
                ],
            }
        )

    # Pick 3 diverse, rich open topics for the live Hero & Platform Preview cards (strictly sanitized)
    sample_topics = []
    seen_domains: set[str] = set()
    for tp in open_topics:
        if len(sample_topics) >= 3:
            break
        if len(tp.required_skills or []) >= 2 and tp.domain not in seen_domains:
            seen_domains.add(tp.domain)
            sample_topics.append(tp)
    if len(sample_topics) < 3:
        for tp in open_topics:
            if len(sample_topics) >= 3:
                break
            if tp not in sample_topics:
                sample_topics.append(tp)

    samples_serialized = [
        {
            "code": tp.code,
            "title": tp.title,
            "description": tp.description,
            "problem_statement": tp.problem_statement or "",
            "domain": tp.domain,
            "domains": _topic_domain_names(tp),
            "required_skills": list(tp.required_skills or [])[:5],
            "preferred_skills": list(tp.preferred_skills or [])[:3],
            "required_technologies": list(tp.required_technologies or [])[:4],
            "keywords": list(tp.keywords or [])[:5],
            "expected_objectives": tp.expected_objectives or "",
            "expected_deliverables": list(tp.expected_deliverables or [])[:4],
            "difficulty_level": tp.difficulty_level,
            "preferred_student_profile": tp.preferred_student_profile or "",
            "min_team_size": tp.min_team_size,
            "max_team_size": tp.max_team_size,
            "supervisor_name": tp.professor.user.full_name if tp.professor and tp.professor.user else "",
            "supervisor_specialization": tp.professor.academic_specialization if tp.professor else "",
            "accepting_applications": bool(tp.available_capacity > 0),
        }
        for tp in sample_topics
    ]

    return {
        "open_topics_count": len(open_topics),
        "supervisors_count": active_supervisors,
        "domains_count": len(domain_set),
        "configured_disciplines": configured_disciplines,
        "academic_units": academic_units,
        "sample_topics": samples_serialized,
    }
