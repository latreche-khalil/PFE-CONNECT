"""Explainable Multi-Criteria AI Supervisor Matching Engine.

Combines structured technical skill matching (45%), multilingual semantic similarity (25%),
academic domain alignment (20%), and research interest alignment (10%) with strict capacity
eligibility filtering and grounded explanations.
"""
from __future__ import annotations

from dataclasses import dataclass, field
import math
from typing import Dict, List, Optional, Set, Tuple

from app.ai.embeddings import SemanticSimilarityProvider, semantic_provider
from app.ai.taxonomy import RELATED_DOMAINS, canonicalize_skill, normalize_text


@dataclass
class MatchingWeights:
    technical_skills: float = 0.45
    semantic_similarity: float = 0.25
    academic_domain: float = 0.20
    research_interests: float = 0.10

    def normalized(self) -> "MatchingWeights":
        total = (
            self.technical_skills
            + self.semantic_similarity
            + self.academic_domain
            + self.research_interests
        )
        if total <= 0:
            return MatchingWeights()
        return MatchingWeights(
            technical_skills=self.technical_skills / total,
            semantic_similarity=self.semantic_similarity / total,
            academic_domain=self.academic_domain / total,
            research_interests=self.research_interests / total,
        )


@dataclass
class ProjectMatchInput:
    title: str
    description: str
    domain: str
    subdomain: Optional[str] = None
    technical_skills: List[str] = field(default_factory=list)
    preferred_technologies: List[str] = field(default_factory=list)
    research_interests: List[str] = field(default_factory=list)
    department_id: Optional[int] = None

    def all_required_skills(self) -> List[str]:
        seen: Set[str] = set()
        result: List[str] = []
        for s in self.technical_skills + self.preferred_technologies:
            canon = canonicalize_skill(s)
            key = normalize_text(canon)
            if key and key not in seen:
                seen.add(key)
                result.append(canon)
        return result

    def semantic_text(self) -> str:
        parts = [
            self.title,
            self.description,
            self.domain,
            self.subdomain or "",
            " ".join(self.technical_skills),
            " ".join(self.preferred_technologies),
            " ".join(self.research_interests),
        ]
        return " ".join(p for p in parts if p).strip()


@dataclass
class ProfessorCandidate:
    professor_id: int
    user_id: int
    full_name: str
    email: str
    department_name: str
    academic_grade: str
    academic_specialization: str
    domains: List[str]
    technical_skills: List[str]
    programming_languages: List[str]
    frameworks: List[str]
    research_interests: List[str]
    previous_experience: str
    supervision_history: List[str]
    maximum_supervision_capacity: int
    current_supervision_count: int
    availability: bool
    department_id: Optional[int] = None

    @property
    def remaining_capacity(self) -> int:
        return max(0, self.maximum_supervision_capacity - self.current_supervision_count)

    @property
    def is_eligible(self) -> bool:
        return bool(self.availability and self.current_supervision_count < self.maximum_supervision_capacity)

    def all_profile_skills(self) -> Dict[str, str]:
        """Map normalized canonical skill -> display label from verified profile fields only."""
        mapping: Dict[str, str] = {}
        for item in self.technical_skills + self.programming_languages + self.frameworks:
            canon = canonicalize_skill(item)
            mapping[normalize_text(canon)] = canon
        return mapping

    def semantic_text(self) -> str:
        parts = [
            self.academic_specialization,
            " ".join(self.domains),
            " ".join(self.technical_skills),
            " ".join(self.programming_languages),
            " ".join(self.frameworks),
            " ".join(self.research_interests),
            self.previous_experience,
            " ".join(self.supervision_history),
        ]
        return " ".join(p for p in parts if p).strip()


@dataclass
class SupervisorRecommendation:
    professor_id: int
    full_name: str
    email: str
    department_name: str
    academic_grade: str
    academic_specialization: str
    overall_score: float
    technical_skills_score: float
    semantic_similarity_score: float
    academic_domain_score: float
    research_interests_score: float
    matched_skills: List[str]
    missing_or_unverified_skills: List[str]
    matched_research_interests: List[str]
    explanations: List[str]
    is_eligible: bool
    ineligibility_reason: Optional[str]
    current_supervision_count: int
    maximum_supervision_capacity: int
    remaining_capacity: int
    availability: bool
    supervision_history: List[str]
    all_skills: List[str]
    research_interests: List[str]

    def to_dict(self) -> dict:
        return {
            "professor_id": self.professor_id,
            "full_name": self.full_name,
            "email": self.email,
            "department_name": self.department_name,
            "academic_grade": self.academic_grade,
            "academic_specialization": self.academic_specialization,
            "overall_score": self.overall_score,
            "score_breakdown": {
                "technical_skills": self.technical_skills_score,
                "semantic_similarity": self.semantic_similarity_score,
                "academic_domain": self.academic_domain_score,
                "research_interests": self.research_interests_score,
            },
            "matched_skills": self.matched_skills,
            "missing_or_unverified_skills": self.missing_or_unverified_skills,
            "matched_research_interests": self.matched_research_interests,
            "explanations": self.explanations,
            "is_eligible": self.is_eligible,
            "ineligibility_reason": self.ineligibility_reason,
            "current_supervision_count": self.current_supervision_count,
            "maximum_supervision_capacity": self.maximum_supervision_capacity,
            "remaining_capacity": self.remaining_capacity,
            "availability": self.availability,
            "supervision_history": self.supervision_history,
            "all_skills": self.all_skills,
            "research_interests": self.research_interests,
        }


class SupervisorMatcher:
    """Computes explainable compatibility rankings between a project and professor candidates."""

    def __init__(self, provider: Optional[SemanticSimilarityProvider] = None) -> None:
        self.provider = provider or semantic_provider

    def _compute_skill_idf(self, candidates: List[ProfessorCandidate]) -> Dict[str, float]:
        """Compute corpus-level IDF weights so rare specialist skills (CNN, Snort, OR-Tools, Solidity)
        carry higher discriminative weight than ubiquitous skills (Python, SQL)."""
        n_docs = max(1, len(candidates))
        doc_freq: Dict[str, int] = {}
        for prof in candidates:
            for sk_norm in prof.all_profile_skills().keys():
                doc_freq[sk_norm] = doc_freq.get(sk_norm, 0) + 1
        return {
            sk: math.log((n_docs + 1.0) / (df + 1.0)) + 1.0
            for sk, df in doc_freq.items()
        }

    def _score_skills(
        self,
        required_skills: List[str],
        prof: ProfessorCandidate,
        skill_idf: Optional[Dict[str, float]] = None,
    ) -> Tuple[float, List[str], List[str]]:
        if not required_skills:
            return 0.5, [], []

        prof_skills = prof.all_profile_skills()
        prof_history_norm = normalize_text(
            f"{prof.previous_experience} {' '.join(prof.supervision_history)}"
        )

        matched: List[str] = []
        missing: List[str] = []
        weighted_points = 0.0
        total_weight = 0.0
        default_rare_idf = max(skill_idf.values(), default=2.0) if skill_idf else 1.5

        for req in required_skills:
            req_norm = normalize_text(req)
            w_idf = skill_idf.get(req_norm, default_rare_idf) if skill_idf else 1.0
            total_weight += w_idf

            if req_norm in prof_skills:
                matched.append(req)
                weighted_points += 1.0 * w_idf
            elif any(req_norm in ps or ps in req_norm for ps in prof_skills if len(ps) >= 3):
                matched.append(req)
                weighted_points += 0.85 * w_idf
            elif len(req_norm) >= 3 and req_norm in prof_history_norm:
                matched.append(req)
                weighted_points += 0.70 * w_idf
            else:
                missing.append(req)

        score = min(1.0, weighted_points / total_weight) if total_weight > 0 else 0.0
        return score, matched, missing

    def _score_domain(
        self,
        project: ProjectMatchInput,
        prof: ProfessorCandidate,
        related_domains: Optional[Dict[str, Set[str]]] = None,
    ) -> Tuple[float, Optional[str]]:
        proj_dom_norm = normalize_text(project.domain)
        proj_sub_norm = normalize_text(project.subdomain or "")
        # Also extract core keywords of subdomain (e.g. "trustworthy ai" from "Trustworthy AI (IA de Confiance)")
        sub_core_tokens = [
            t for t in proj_sub_norm.replace("(", " ").replace(")", " ").split() if len(t) >= 4
        ]
        prof_domains_norm = [normalize_text(d) for d in prof.domains]
        prof_spec_norm = normalize_text(prof.academic_specialization)
        prof_all_domain_text = f"{prof_spec_norm} {' '.join(prof_domains_norm)}"

        sub_matched = False
        if proj_sub_norm:
            if proj_sub_norm in prof_all_domain_text or any(proj_sub_norm in pd for pd in prof_domains_norm):
                sub_matched = True
            elif sub_core_tokens and sum(1 for tok in sub_core_tokens if tok in prof_all_domain_text) >= min(2, len(sub_core_tokens)):
                sub_matched = True

        # Exact domain + exact niche/subdomain match gets 100%
        for d_raw, d_norm in zip(prof.domains, prof_domains_norm):
            if proj_dom_norm and (proj_dom_norm == d_norm or proj_dom_norm in d_norm or d_norm in proj_dom_norm):
                if sub_matched:
                    return 1.0, f"Spécialiste exact du domaine « {project.domain} » et de la sous-spécialité « {project.subdomain} »."
                if proj_sub_norm:
                    return 0.78, f"Domaine parent aligné (« {d_raw} »), mais sous-spécialité « {project.subdomain} » non principale."
                return 0.92, f"Domaine académique directement aligné : « {d_raw} »."

        if sub_matched:
            return 0.96, f"Spécialisation académique alignée sur « {project.subdomain} »."

        # Check related domains table (DB-driven map if provided, else fallback)
        domain_rel_map = related_domains if related_domains is not None else RELATED_DOMAINS
        related = {normalize_text(rd) for rd in domain_rel_map.get(project.domain, set())}
        for d_raw, d_norm in zip(prof.domains, prof_domains_norm):
            if d_norm in related:
                return 0.65, f"Domaine connexe pertinent : « {d_raw} »."

        if proj_dom_norm and proj_dom_norm in prof_spec_norm:
            return 0.85, "Domaine mentionné dans la spécialisation de l'enseignant."

        return 0.15, None

    def _score_research(
        self,
        project: ProjectMatchInput,
        prof: ProfessorCandidate,
    ) -> Tuple[float, List[str]]:
        if not project.research_interests:
            # Check if project description overlaps professor research interests
            desc_norm = normalize_text(f"{project.title} {project.description}")
            hits = [ri for ri in prof.research_interests if normalize_text(ri) in desc_norm]
            if hits:
                return min(1.0, 0.55 + 0.2 * len(hits)), hits
            return 0.4, []

        prof_ri_pairs = [(ri, normalize_text(ri)) for ri in prof.research_interests]
        prof_exp_norm = normalize_text(f"{prof.previous_experience} {' '.join(prof.supervision_history)}")
        matched: List[str] = []
        points = 0.0

        for p_ri in project.research_interests:
            p_norm = normalize_text(p_ri)
            p_tokens = {t for t in p_norm.split() if len(t) >= 3}
            best = 0.0
            best_label = None
            for raw_ri, r_norm in prof_ri_pairs:
                if p_norm == r_norm or p_norm in r_norm or r_norm in p_norm:
                    best = 1.0
                    best_label = raw_ri
                    break
                r_tokens = {t for t in r_norm.split() if len(t) >= 3}
                if p_tokens and r_tokens:
                    jaccard = len(p_tokens & r_tokens) / len(p_tokens | r_tokens)
                    if jaccard > best:
                        best = jaccard
                        best_label = raw_ri
            if best >= 0.45 and best_label:
                points += best
                if best_label not in matched:
                    matched.append(best_label)
            elif p_norm and p_norm in prof_exp_norm:
                points += 0.6
                if p_ri not in matched:
                    matched.append(p_ri)

        return min(1.0, points / len(project.research_interests)), matched

    def match(
        self,
        project: ProjectMatchInput,
        candidates: List[ProfessorCandidate],
        weights: Optional[MatchingWeights] = None,
        include_ineligible: bool = False,
        force_tfidf: bool = False,
        mode: str = "combined",
        related_domains: Optional[Dict[str, Set[str]]] = None,
        concept_bridges: Optional[List[Tuple[str, str]]] = None,
        cross_department_penalty: float = 0.0,
    ) -> Dict[str, object]:
        """Rank professors for a project with full score breakdowns and grounded explanations.

        Modes supported for evaluation/benchmarking:
        - "combined" (default weighted scoring)
        - "tfidf_only"
        - "structured_skills_only"
        - "semantic_only"
        """
        w = (weights or MatchingWeights()).normalized()
        required_skills = project.all_required_skills()

        candidate_texts = [c.semantic_text() for c in candidates]
        semantic_sims, semantic_backend = self.provider.compute_similarities(
            project.semantic_text(),
            candidate_texts,
            force_tfidf=force_tfidf or (mode == "tfidf_only"),
            concept_bridges=concept_bridges,
        )

        eligible_recs: List[SupervisorRecommendation] = []
        filtered_out: List[SupervisorRecommendation] = []
        skill_idf = self._compute_skill_idf(candidates)

        for prof, sem_sim in zip(candidates, semantic_sims):
            skill_score, matched_skills, missing_skills = self._score_skills(
                required_skills, prof, skill_idf=skill_idf
            )
            domain_score, domain_reason = self._score_domain(project, prof, related_domains=related_domains)
            research_score, matched_research = self._score_research(project, prof)

            # Grounded supervision history relevance bonus (up to +0.05 on research/semantic alignment)
            best_hist = None
            best_overlap = 0
            if prof.supervision_history:
                proj_tokens = {
                    t for t in normalize_text(project.semantic_text()).split() if len(t) >= 4
                }
                for hist in prof.supervision_history:
                    h_tokens = {t for t in normalize_text(hist).split() if len(t) >= 4}
                    ov = len(proj_tokens & h_tokens)
                    if ov > best_overlap:
                        best_overlap = ov
                        best_hist = hist
                if best_overlap >= 2:
                    research_score = min(1.0, research_score + 0.15)

            if mode == "tfidf_only" or mode == "semantic_only":
                overall = sem_sim
            elif mode == "structured_skills_only":
                overall = skill_score
            else:
                # Re-normalize active weights when required skills are absent so missing input doesn't inject a fake 50% floor
                w_sk = w.technical_skills if required_skills else 0.0
                w_sem = w.semantic_similarity
                w_dom = w.academic_domain
                w_ri = w.research_interests if (project.research_interests or matched_research) else 0.0
                w_sum = w_sk + w_sem + w_dom + w_ri
                if w_sum > 0:
                    overall = (
                        (w_sk / w_sum) * skill_score
                        + (w_sem / w_sum) * sem_sim
                        + (w_dom / w_sum) * domain_score
                        + (w_ri / w_sum) * research_score
                    )
                else:
                    overall = sem_sim
                # Penalize cross-domain false positives when neither skills nor domain match
                if domain_score <= 0.2 and (not required_skills or skill_score < 0.25):
                    overall *= 0.65
                # Apply configured cross-department proximity penalty when project & professor departments differ
                is_cross_dept = (
                    project.department_id is not None
                    and prof.department_id is not None
                    and prof.department_id != project.department_id
                )
                if is_cross_dept and cross_department_penalty > 0.0:
                    overall *= max(0.1, 1.0 - min(0.9, float(cross_department_penalty)))

            explanations: List[str] = []
            if domain_reason:
                explanations.append(domain_reason)
            if matched_skills:
                explanations.append(
                    f"Compétences vérifiées dans le profil : {', '.join(matched_skills[:6])}."
                )
            if matched_research:
                explanations.append(
                    f"Axes de recherche concordants : {', '.join(matched_research[:4])}."
                )
            if best_hist and best_overlap >= 1:
                explanations.append(f"Expérience d'encadrement pertinente : « {best_hist} ».")
            if (
                mode == "combined"
                and project.department_id is not None
                and prof.department_id is not None
                and prof.department_id != project.department_id
                and cross_department_penalty > 0.0
            ):
                explanations.append(
                    f"Profil inter-département ({prof.department_name}) : pénalité de proximité de {int(round(cross_department_penalty * 100))}% appliquée."
                )
            if not required_skills:
                explanations.append(
                    "Note : compétences techniques du projet non renseignées — score calculé sur le domaine, le titre et la description."
                )
            if not explanations:
                explanations.append(
                    "Compatibilité sémantique partielle basée sur le profil académique général."
                )

            inelig_reason: Optional[str] = None
            if not prof.availability:
                inelig_reason = "Enseignant actuellement indisponible pour de nouveaux encadrements."
            elif prof.current_supervision_count >= prof.maximum_supervision_capacity:
                inelig_reason = (
                    f"Capacité maximale atteinte ({prof.current_supervision_count}/{prof.maximum_supervision_capacity})."
                )

            rec = SupervisorRecommendation(
                professor_id=prof.professor_id,
                full_name=prof.full_name,
                email=prof.email,
                department_name=prof.department_name,
                academic_grade=prof.academic_grade,
                academic_specialization=prof.academic_specialization,
                overall_score=round(overall * 100.0, 1),
                technical_skills_score=round(skill_score * 100.0, 1),
                semantic_similarity_score=round(sem_sim * 100.0, 1),
                academic_domain_score=round(domain_score * 100.0, 1),
                research_interests_score=round(research_score * 100.0, 1),
                matched_skills=matched_skills,
                missing_or_unverified_skills=missing_skills,
                matched_research_interests=matched_research,
                explanations=explanations,
                is_eligible=prof.is_eligible,
                ineligibility_reason=inelig_reason,
                current_supervision_count=prof.current_supervision_count,
                maximum_supervision_capacity=prof.maximum_supervision_capacity,
                remaining_capacity=prof.remaining_capacity,
                availability=prof.availability,
                supervision_history=prof.supervision_history,
                all_skills=list(prof.all_profile_skills().values()),
                research_interests=prof.research_interests,
            )

            if prof.is_eligible:
                eligible_recs.append(rec)
            else:
                filtered_out.append(rec)

        eligible_recs.sort(key=lambda r: (-r.overall_score, -r.technical_skills_score, r.professor_id))
        filtered_out.sort(key=lambda r: (-r.overall_score, r.professor_id))

        return {
            "semantic_backend": semantic_backend,
            "weights_used": {
                "technical_skills": round(w.technical_skills, 3),
                "semantic_similarity": round(w.semantic_similarity, 3),
                "academic_domain": round(w.academic_domain, 3),
                "research_interests": round(w.research_interests, 3),
            },
            "disclaimer": (
                "Le score de compatibilité reflète l'alignement technique et sémantique entre votre "
                "projet et les profils déclarés ; il ne constitue pas une probabilité d'acceptation."
            ),
            "eligible_count": len(eligible_recs),
            "filtered_out_count": len(filtered_out),
            "recommendations": [r.to_dict() for r in eligible_recs],
            "filtered_out": [r.to_dict() for r in filtered_out] if include_ineligible else [],
        }

    def _score_jury_skills(
        self,
        core_skills: List[str],
        tech_skills: List[str],
        prof: ProfessorCandidate,
        skill_idf: Dict[str, float],
    ) -> float:
        """Score technical alignment specifically for jury evaluation:
        prioritizes core conceptual skills over tooling libraries that professors
        rarely enumerate verbatim in academic profiles."""
        prof_skills = prof.all_profile_skills()
        prof_text_norm = normalize_text(
            f"{prof.academic_specialization} {' '.join(prof.domains)} "
            f"{prof.previous_experience} {' '.join(prof.supervision_history)} "
            f"{' '.join(prof.research_interests)}"
        )

        def _match_one(req: str) -> float:
            req_norm = normalize_text(req)
            if not req_norm:
                return 0.0
            if req_norm in prof_skills:
                return 1.0
            if any(req_norm in ps or ps in req_norm for ps in prof_skills if len(ps) >= 3):
                return 0.88
            if len(req_norm) >= 3 and req_norm in prof_text_norm:
                return 0.72
            return 0.0

        # Canonicalize & deduplicate core vs secondary tool skills
        seen: Set[str] = set()
        core_list: List[str] = []
        for s in core_skills:
            c = canonicalize_skill(s)
            k = normalize_text(c)
            if k and k not in seen:
                seen.add(k)
                core_list.append(c)

        tech_list: List[str] = []
        for s in tech_skills:
            c = canonicalize_skill(s)
            k = normalize_text(c)
            if k and k not in seen:
                seen.add(k)
                tech_list.append(c)

        if not core_list and not tech_list:
            return 0.5

        weighted_hits = 0.0
        total_w = 0.0
        matched_count = 0

        for req in core_list:
            req_norm = normalize_text(req)
            # Do NOT penalize skills absent from the entire faculty corpus with max IDF
            w_idf = skill_idf.get(req_norm, 1.0)
            score_i = _match_one(req)
            if score_i > 0:
                matched_count += 1
            weighted_hits += score_i * w_idf
            total_w += w_idf

        for req in tech_list:
            req_norm = normalize_text(req)
            # Secondary tools carry lighter weight (0.35x) for jury evaluators;
            # ignore tools that no professor in the department lists at all unless matched
            score_i = _match_one(req)
            if req_norm not in skill_idf and score_i == 0.0:
                continue
            w_idf = 0.35 * skill_idf.get(req_norm, 1.0)
            if score_i > 0:
                matched_count += 1
            weighted_hits += score_i * w_idf
            total_w += w_idf

        if total_w <= 0:
            return 0.5
        raw_ratio = min(1.0, weighted_hits / total_w)
        # Concave calibration for jury breadth: matching 2+ core specialist skills is strong jury qualification
        if matched_count >= 2:
            return min(1.0, max(raw_ratio, 0.55 + 0.45 * raw_ratio))
        if matched_count == 1:
            return min(1.0, max(raw_ratio, 0.35 + 0.50 * raw_ratio))
        return raw_ratio

    def compute_compatibility_matrix(
        self,
        projects: List[Tuple[int, ProjectMatchInput]],
        professors: List[ProfessorCandidate],
        weights: Optional[MatchingWeights] = None,
        related_domains: Optional[Dict[str, Set[str]]] = None,
        concept_bridges: Optional[List[Tuple[str, str]]] = None,
        cross_department_penalty: float = 0.0,
        jury_mode: bool = False,
    ) -> Dict[Tuple[int, int], float]:
        """Compute pairwise compatibility scores (0..100) for optimization engines.

        When `jury_mode=True`, uses academic jury evaluation weighting (higher emphasis on
        academic domain alignment and core conceptual skills, without penalizing evaluators
        for unenumerated coding libraries or cross-language TF-IDF compression).
        """
        matrix: Dict[Tuple[int, int], float] = {}
        if not projects or not professors:
            return matrix

        if not jury_mode:
            for project_id, proj_input in projects:
                res = self.match(
                    proj_input,
                    professors,
                    weights=weights,
                    include_ineligible=True,
                    force_tfidf=True,
                    related_domains=related_domains,
                    concept_bridges=concept_bridges,
                    cross_department_penalty=cross_department_penalty,
                )
                for item in res["recommendations"] + res["filtered_out"]:
                    matrix[(project_id, item["professor_id"])] = float(item["overall_score"])
            return matrix

        # Jury-calibrated compatibility scoring (honest discrimination: specialists 75-96%, off-domain 10-30%)
        candidate_texts = [c.semantic_text() for c in professors]
        skill_idf = self._compute_skill_idf(professors)

        for project_id, proj_input in projects:
            # Avoid penalizing exact domain match due to program name stored in subdomain
            jury_proj_for_domain = ProjectMatchInput(
                title=proj_input.title,
                description=proj_input.description,
                domain=proj_input.domain,
                subdomain=None,
                technical_skills=proj_input.technical_skills,
                preferred_technologies=proj_input.preferred_technologies,
                research_interests=proj_input.research_interests,
                department_id=proj_input.department_id,
            )
            semantic_sims, _backend = self.provider.compute_similarities(
                proj_input.semantic_text(),
                candidate_texts,
                force_tfidf=True,
                concept_bridges=concept_bridges,
            )

            for prof, sem_sim in zip(professors, semantic_sims):
                domain_score, _reason = self._score_domain(
                    jury_proj_for_domain, prof, related_domains=related_domains
                )
                skill_score = self._score_jury_skills(
                    proj_input.technical_skills or [],
                    proj_input.preferred_technologies or [],
                    prof,
                    skill_idf=skill_idf,
                )
                research_score, matched_ri = self._score_research(proj_input, prof)

                # Calibrate raw TF-IDF cosine (naturally compressed in 0.15..0.55 on short bilingual academic texts)
                sem_cal = min(1.0, sem_sim / 0.55) if domain_score >= 0.55 else sem_sim

                has_skills = bool(proj_input.technical_skills or proj_input.preferred_technologies)
                has_ri = bool(proj_input.research_interests or matched_ri)
                w_dom = 0.45
                w_sk = 0.30 if has_skills else 0.0
                w_sem = 0.15
                w_ri = 0.10 if has_ri else 0.0
                w_tot = w_dom + w_sk + w_sem + w_ri
                overall = (
                    (w_dom / w_tot) * domain_score
                    + (w_sk / w_tot) * skill_score
                    + (w_sem / w_tot) * sem_cal
                    + (w_ri / w_tot) * research_score
                )
                # Preserve strong off-domain penalty so non-specialists stay genuinely low
                if domain_score <= 0.2 and (not has_skills or skill_score < 0.30):
                    overall *= 0.65
                is_cross_dept = (
                    proj_input.department_id is not None
                    and prof.department_id is not None
                    and prof.department_id != proj_input.department_id
                )
                if is_cross_dept and cross_department_penalty > 0.0:
                    overall *= max(0.1, 1.0 - min(0.9, float(cross_department_penalty)))

                matrix[(project_id, prof.professor_id)] = round(min(1.0, max(0.0, overall)) * 100.0, 1)

        return matrix
