"""Database-backed Academic Organization, Taxonomy, and Department Configuration service.

Keeps algorithms and business logic in Python while storing all organizational hierarchies,
taxonomies, matching weights, lifecycle stage templates, evaluation rubrics, and academic
rules as declarative database records.
"""
from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy import inspect, or_, text
from sqlalchemy.orm import Session, joinedload

from app.ai.embeddings import _CONCEPT_BRIDGES
from app.ai.matcher import MatchingWeights
from app.ai.taxonomy import (
    DOMAIN_KEYWORDS,
    RELATED_DOMAINS,
    SKILL_ALIASES,
    SUBDOMAIN_RULES,
    TAXONOMY,
    normalize_text,
)
from app.core.config import get_settings
from app.domain.enums import SkillCategory, TeamCohortPolicy
from app.models.entities import (
    AcademicDomain,
    AcademicLevel,
    AcademicProgram,
    ConceptBridge,
    Department,
    DepartmentAcademicRule,
    DepartmentDocument,
    DepartmentMatchingConfig,
    EvaluationCriterion,
    EvaluationRubric,
    Faculty,
    Professor,
    Project,
    ProjectCategory,
    ProjectStageTemplate,
    ProjectTopic,
    ResearchInterest,
    Skill,
    Student,
    SystemConfiguration,
    University,
    User,
)
from app.modules.academic_config.defaults import (
    CS_DELIVERABLE_TYPES,
    CS_LEVELS,
    CS_PROGRAMS,
    CS_RUBRIC_L3,
    CS_RUBRIC_M2,
    CS_STAGE_TEMPLATES_DEFAULT,
    DEFAULT_CS_DEPARTMENT,
    DEFAULT_FACULTY,
    DEFAULT_MENTION_THRESHOLDS,
    DEFAULT_UNIVERSITY,
    FACULTY_OF_SCIENCES_SIBLING_DEPARTMENTS,
    GENERIC_DELIVERABLE_TYPES,
    GENERIC_RUBRIC_DEFAULT,
    GENERIC_STAGE_TEMPLATES_DEFAULT,
    SHARED_PROJECT_CATEGORIES,
    SHARED_SKILLS,
)


def _slugify(value: str) -> str:
    norm = normalize_text(value or "").strip()
    slug = re.sub(r"[^a-z0-9]+", "-", norm).strip("-")
    return (slug or "item")[:80]


def ensure_default_university_and_faculty(
    db: Session,
    *,
    faculty_name: Optional[str] = None,
    faculty_code: Optional[str] = None,
) -> Tuple[University, Faculty]:
    """Idempotently ensure the root University and target Faculty exist."""
    univ = db.query(University).order_by(University.id).first()
    if not univ:
        univ = University(
            name=DEFAULT_UNIVERSITY["name"],
            code=DEFAULT_UNIVERSITY["code"],
            country_system=DEFAULT_UNIVERSITY["country_system"],
        )
        db.add(univ)
        db.flush()

    target_name = (faculty_name or DEFAULT_FACULTY["name"]).strip()
    fac = db.query(Faculty).filter(Faculty.name == target_name).first()
    if not fac and faculty_code:
        fac = db.query(Faculty).filter(Faculty.code == faculty_code.strip().upper()).first()
    if not fac:
        code_val = (faculty_code or _slugify(target_name)[:20].upper().replace("-", "_")).strip()
        if target_name == DEFAULT_FACULTY["name"] and not faculty_code:
            code_val = DEFAULT_FACULTY["code"]
        existing_code = db.query(Faculty).filter(Faculty.code == code_val).first()
        if existing_code:
            code_val = f"{code_val[:18]}_{db.query(Faculty).count() + 1}"
        fac = Faculty(
            university_id=univ.id,
            name=target_name,
            code=code_val,
        )
        db.add(fac)
        db.flush()
    return univ, fac


def _seed_shared_project_categories(db: Session) -> Dict[str, ProjectCategory]:
    categories_by_code: Dict[str, ProjectCategory] = {}
    for item in SHARED_PROJECT_CATEGORIES:
        cat = (
            db.query(ProjectCategory)
            .filter(ProjectCategory.department_id.is_(None), ProjectCategory.code == item["code"])
            .first()
        )
        if not cat:
            cat = ProjectCategory(
                department_id=None,
                code=item["code"],
                name=item["name"],
                description=item["description"],
                is_active=True,
            )
            db.add(cat)
            db.flush()
        categories_by_code[item["code"]] = cat
    return categories_by_code


def _seed_shared_skills(db: Session) -> Dict[str, Skill]:
    """Ensure cross-department skills exist ONCE with department_id = None."""
    by_norm: Dict[str, Skill] = {}
    for item in SHARED_SKILLS:
        norm = normalize_text(item["name"]).strip()
        sk = (
            db.query(Skill)
            .filter(Skill.department_id.is_(None), Skill.normalized_name == norm)
            .first()
        )
        if not sk:
            sk = Skill(
                department_id=None,
                name=item["name"],
                normalized_name=norm,
                category=item["category"],
                aliases=list(item.get("aliases") or []),
                patterns=list(item.get("patterns") or []),
                related_domains=list(item.get("related_domains") or []),
                is_active=True,
            )
            db.add(sk)
            db.flush()
        by_norm[norm] = sk
    return by_norm


def _upsert_cs_taxonomy_in_db(db: Session, department_id: int) -> None:
    """Populate database taxonomy tables from reference CS taxonomy without duplicating shared entries."""
    _seed_shared_project_categories(db)
    shared_skills = _seed_shared_skills(db)

    subdomain_by_domain: Dict[str, List[Dict[str, Any]]] = {}
    for dom_name, sub_name, terms in SUBDOMAIN_RULES:
        subdomain_by_domain.setdefault(dom_name, []).append(
            {"subdomain": sub_name, "terms": list(terms)}
        )

    seen_domains = {
        r[0]
        for r in db.query(AcademicDomain.name)
        .filter(AcademicDomain.department_id == department_id)
        .all()
    }
    for domain_name, kw_tuple in DOMAIN_KEYWORDS.items():
        if domain_name not in seen_domains:
            db.add(
                AcademicDomain(
                    department_id=department_id,
                    name=domain_name,
                    slug=_slugify(domain_name),
                    keywords=list(kw_tuple),
                    subdomain_rules=subdomain_by_domain.get(domain_name, []),
                    related_domains=sorted(RELATED_DOMAINS.get(domain_name, set())),
                    is_default=(domain_name == "Intelligence Artificielle"),
                    is_active=True,
                )
            )
            seen_domains.add(domain_name)

    for domain_name, related in RELATED_DOMAINS.items():
        if domain_name not in seen_domains:
            db.add(
                AcademicDomain(
                    department_id=department_id,
                    name=domain_name,
                    slug=_slugify(domain_name),
                    keywords=[],
                    subdomain_rules=subdomain_by_domain.get(domain_name, []),
                    related_domains=sorted(related),
                    is_default=False,
                    is_active=True,
                )
            )
            seen_domains.add(domain_name)

    alias_reverse: Dict[str, List[str]] = {}
    for alias_key, canonical in SKILL_ALIASES.items():
        alias_reverse.setdefault(canonical, []).append(alias_key)

    cat_map = {
        "skill": SkillCategory.COMPETENCY.value,
        "language": SkillCategory.LANGUAGE.value,
        "framework": SkillCategory.TOOL.value,
    }
    seen_ris = {
        r[0]
        for r in db.query(ResearchInterest.normalized_name)
        .filter(ResearchInterest.department_id == department_id)
        .all()
    }
    seen_skills = {
        r[0]
        for r in db.query(Skill.normalized_name)
        .filter(Skill.department_id == department_id)
        .all()
    }
    for entry in TAXONOMY:
        norm = normalize_text(entry.canonical).strip()
        if entry.category == "research":
            if norm not in seen_ris:
                db.add(
                    ResearchInterest(
                        department_id=department_id,
                        name=entry.canonical,
                        normalized_name=norm,
                        aliases=alias_reverse.get(entry.canonical, []),
                        patterns=list(entry.patterns),
                        related_domains=list(entry.domains),
                        is_active=True,
                    )
                )
                seen_ris.add(norm)
        else:
            if norm in shared_skills or norm in seen_skills:
                continue
            db.add(
                Skill(
                    department_id=department_id,
                    name=entry.canonical,
                    normalized_name=norm,
                    category=cat_map.get(entry.category, SkillCategory.COMPETENCY.value),
                    aliases=alias_reverse.get(entry.canonical, []),
                    patterns=list(entry.patterns),
                    related_domains=list(entry.domains),
                    is_active=True,
                )
            )
            seen_skills.add(norm)

    seen_bridges = {
        (r[0], r[1])
        for r in db.query(ConceptBridge.source_term, ConceptBridge.target_term)
        .filter(ConceptBridge.department_id == department_id)
        .all()
    }
    for src, tgt in _CONCEPT_BRIDGES:
        if (src, tgt) not in seen_bridges:
            db.add(
                ConceptBridge(
                    department_id=department_id,
                    source_term=src,
                    target_term=tgt,
                    is_active=True,
                )
            )
            seen_bridges.add((src, tgt))
    db.flush()


def bootstrap_department_defaults(
    db: Session,
    department: Department,
    *,
    is_cs_reference: bool = False,
) -> Dict[str, AcademicLevel]:
    """Ensure a department has complete config, levels, stage templates, and evaluation rubrics."""
    _seed_shared_project_categories(db)
    _seed_shared_skills(db)

    if not db.query(DepartmentMatchingConfig).filter_by(department_id=department.id).first():
        db.add(
            DepartmentMatchingConfig(
                department_id=department.id,
                weight_skills=0.45,
                weight_semantic=0.25,
                weight_domain=0.20,
                weight_research=0.10,
                topic_weight_skills=0.38,
                topic_weight_semantic=0.32,
                topic_weight_domain=0.20,
                topic_weight_research=0.10,
                allow_cross_department_supervisors=False,
                cross_department_penalty=0.15,
                default_domain_name="Informatique Générale" if is_cs_reference else department.name,
            )
        )

    if not db.query(DepartmentAcademicRule).filter_by(department_id=department.id).first():
        db.add(
            DepartmentAcademicRule(
                department_id=department.id,
                academic_year_label="2026/2027",
                team_cohort_policy=TeamCohortPolicy.SAME_PROGRAM.value,
                min_team_size=1,
                max_team_size=3 if is_cs_reference else 4,
                allow_external_co_supervisor=False,
                president_eligible_grades=["Professeur"],
                jury_required_roles=["PRESIDENT", "EXAMINER"],
                enforce_department_jury_match=not is_cs_reference,
                default_professor_supervision_capacity=4,
                default_professor_jury_capacity=5,
                allowed_deliverable_types=list(CS_DELIVERABLE_TYPES if is_cs_reference else GENERIC_DELIVERABLE_TYPES),
                allowed_file_extensions=[".pdf", ".docx", ".doc", ".pptx", ".zip", ".txt", ".md"],
                grading_scale_max=20.0,
                mention_thresholds=list(DEFAULT_MENTION_THRESHOLDS),
            )
        )

    levels_by_code: Dict[str, AcademicLevel] = {
        lvl.code: lvl
        for lvl in db.query(AcademicLevel).filter_by(department_id=department.id).all()
    }
    if not levels_by_code and is_cs_reference:
        for item in CS_LEVELS:
            lvl = AcademicLevel(department_id=department.id, **item)
            db.add(lvl)
            db.flush()
            levels_by_code[lvl.code] = lvl

    if is_cs_reference:
        for prog_item in CS_PROGRAMS:
            lvl = levels_by_code.get(prog_item["level_code"])
            if not lvl:
                continue
            existing_prog = (
                db.query(AcademicProgram)
                .filter_by(department_id=department.id, code=prog_item["code"])
                .first()
            )
            if not existing_prog:
                db.add(
                    AcademicProgram(
                        department_id=department.id,
                        level_id=lvl.id,
                        code=prog_item["code"],
                        name=prog_item["name"],
                        min_team_size=prog_item["min_team_size"],
                        max_team_size=prog_item["max_team_size"],
                    )
                )

    if db.query(ProjectStageTemplate).filter_by(department_id=department.id).count() == 0:
        tpl_rows = CS_STAGE_TEMPLATES_DEFAULT if is_cs_reference else GENERIC_STAGE_TEMPLATES_DEFAULT
        for st in tpl_rows:
            db.add(
                ProjectStageTemplate(
                    department_id=department.id,
                    level_id=None,
                    order_index=st["order_index"],
                    code=st["code"],
                    title=st["title"],
                    description=st["description"],
                    default_offset_days=st["default_offset_days"],
                    is_required=True,
                )
            )

    if db.query(EvaluationRubric).filter_by(department_id=department.id).count() == 0:
        rubrics_to_seed = [CS_RUBRIC_M2, CS_RUBRIC_L3] if is_cs_reference else [GENERIC_RUBRIC_DEFAULT]
        for rb in rubrics_to_seed:
            lvl = levels_by_code.get(rb["level_code"]) if rb.get("level_code") else None
            rubric_obj = EvaluationRubric(
                department_id=department.id,
                level_id=lvl.id if lvl else None,
                name=rb["name"],
                max_score=rb["max_score"],
                is_active=True,
            )
            db.add(rubric_obj)
            db.flush()
            for crit in rb["criteria"]:
                db.add(
                    EvaluationCriterion(
                        rubric_id=rubric_obj.id,
                        code=crit["code"],
                        label=crit["label"],
                        weight=crit["weight"],
                        order_index=crit["order_index"],
                    )
                )

    if is_cs_reference:
        _upsert_cs_taxonomy_in_db(db, department.id)

    db.flush()
    return levels_by_code


def resolve_student_program_and_level(
    db: Session,
    department_id: int,
    specialization: Optional[str],
    academic_year: Optional[str],
) -> Tuple[Optional[int], Optional[int]]:
    """Match a student's specialization/academic_year to normalized program & level IDs."""
    programs = (
        db.query(AcademicProgram)
        .filter(AcademicProgram.department_id == department_id, AcademicProgram.is_active.is_(True))
        .all()
    )
    levels = (
        db.query(AcademicLevel)
        .filter(AcademicLevel.department_id == department_id, AcademicLevel.is_active.is_(True))
        .all()
    )

    spec_norm = normalize_text(specialization or "")
    year_norm = normalize_text(academic_year or "")
    combined = f"{year_norm} {spec_norm}".strip()

    # Determine explicit level hint first when present so L3 vs M2 never cross-match
    hinted_level_id: Optional[int] = None
    for lvl in levels:
        lcode = normalize_text(lvl.code)
        llabel = normalize_text(lvl.label)
        if combined and (lcode in combined or llabel in combined):
            hinted_level_id = lvl.id
            break

    candidate_progs = [p for p in programs if hinted_level_id is None or p.level_id == hinted_level_id]
    for p in candidate_progs:
        if spec_norm and spec_norm == normalize_text(p.name):
            return p.id, p.level_id

    for p in candidate_progs:
        pname_norm = normalize_text(p.name)
        pcode_norm = normalize_text(p.code).replace("_", " ")
        if spec_norm and (pname_norm in spec_norm or spec_norm in pname_norm or pcode_norm in spec_norm):
            return p.id, p.level_id

    return None, hinted_level_id


def _get_or_create_skill(db: Session, name: str, department_id: Optional[int]) -> Optional[Skill]:
    cleaned = (name or "").strip()
    if not cleaned:
        return None
    norm = normalize_text(cleaned)
    if not norm:
        return None

    # Prefer shared university-wide skill first, then department-specific skill
    skill = (
        db.query(Skill)
        .filter(Skill.department_id.is_(None), Skill.normalized_name == norm)
        .first()
    )
    if skill:
        return skill

    if department_id is not None:
        skill = (
            db.query(Skill)
            .filter(Skill.department_id == department_id, Skill.normalized_name == norm)
            .first()
        )
        if skill:
            return skill

    # Check alias matches in shared or department scope
    candidates = (
        db.query(Skill)
        .filter(or_(Skill.department_id.is_(None), Skill.department_id == department_id))
        .all()
    )
    for cand in candidates:
        alias_norms = {normalize_text(a) for a in (cand.aliases or [])}
        if norm in alias_norms:
            return cand

    skill = Skill(
        department_id=department_id,
        name=cleaned[:120],
        normalized_name=norm[:120],
        category=SkillCategory.COMPETENCY.value,
        aliases=[],
        patterns=[],
        related_domains=[],
        is_active=True,
    )
    db.add(skill)
    db.flush()
    return skill


def _get_or_create_research_interest(
    db: Session, name: str, department_id: Optional[int]
) -> Optional[ResearchInterest]:
    cleaned = (name or "").strip()
    if not cleaned:
        return None
    norm = normalize_text(cleaned)
    if not norm:
        return None

    # Prefer shared university-wide research interest first, then department-specific, then alias match
    ri = (
        db.query(ResearchInterest)
        .filter(ResearchInterest.department_id.is_(None), ResearchInterest.normalized_name == norm)
        .first()
    )
    if ri:
        return ri

    if department_id is not None:
        ri = (
            db.query(ResearchInterest)
            .filter(ResearchInterest.department_id == department_id, ResearchInterest.normalized_name == norm)
            .first()
        )
        if ri:
            return ri

    candidates = (
        db.query(ResearchInterest)
        .filter(or_(ResearchInterest.department_id.is_(None), ResearchInterest.department_id == department_id))
        .all()
    )
    for cand in candidates:
        alias_norms = {normalize_text(a) for a in (cand.aliases or [])}
        if norm in alias_norms:
            return cand

    ri = ResearchInterest(
        department_id=department_id,
        name=cleaned[:140],
        normalized_name=norm[:140],
        aliases=[],
        patterns=[],
        related_domains=[],
        is_active=True,
    )
    db.add(ri)
    db.flush()
    return ri


def resolve_academic_domain(
    db: Session, domain_name: Optional[str], department_id: Optional[int]
) -> Optional[AcademicDomain]:
    """Resolve an input domain label against active curated AcademicDomain records without auto-creating duplicates.

    Prefers department-scoped active domains over shared university-wide domains and normalizes
    case, accents, whitespace, and punctuation/apostrophes via canonical slug comparison.
    Returns None for custom/unrecognized domains so existing raw profile strings are preserved
    without polluting the academic_domains catalog.
    """
    cleaned = (domain_name or "").strip()
    if not cleaned:
        return None
    target_slug = _slugify(cleaned)
    norm = re.sub(r"\s+", " ", normalize_text(cleaned)).strip()
    rows = (
        db.query(AcademicDomain)
        .filter(
            AcademicDomain.is_active.is_(True),
            or_(AcademicDomain.department_id.is_(None), AcademicDomain.department_id == department_id),
        )
        .all()
    )
    # Deterministic precedence: department-specific match before shared (department_id IS NULL)
    ordered_rows = sorted(rows, key=lambda r: (0 if (department_id is not None and r.department_id == department_id) else 1, r.id))
    for row in ordered_rows:
        row_norm = re.sub(r"\s+", " ", normalize_text(row.name or "")).strip()
        if row_norm == norm or row.slug == target_slug or _slugify(row.name or "") == target_slug:
            return row
    return None


def sync_student_taxonomies(db: Session, student: Student) -> None:
    """Link a student's skill and research strings to normalized Skill and ResearchInterest rows."""
    skills: List[Skill] = []
    seen_skill_ids: set[int] = set()
    for raw in student.technical_skills or []:
        sk = _get_or_create_skill(db, raw, student.department_id)
        if sk and sk.id not in seen_skill_ids:
            seen_skill_ids.add(sk.id)
            skills.append(sk)
    student.skills_rel = skills

    interests: List[ResearchInterest] = []
    seen_ri_ids: set[int] = set()
    for raw in student.research_interests or []:
        ri = _get_or_create_research_interest(db, raw, student.department_id)
        if ri and ri.id not in seen_ri_ids:
            seen_ri_ids.add(ri.id)
            interests.append(ri)
    student.research_interests_rel = interests


def sync_professor_taxonomies(db: Session, professor: Professor) -> None:
    """Link a professor's skills, research interests, and academic domains cleanly."""
    skills: List[Skill] = []
    seen_skill_ids: set[int] = set()
    combined = list(professor.technical_skills or []) + list(professor.programming_languages or []) + list(professor.frameworks or [])
    for raw in combined:
        sk = _get_or_create_skill(db, raw, professor.department_id)
        if sk and sk.id not in seen_skill_ids:
            seen_skill_ids.add(sk.id)
            skills.append(sk)
    professor.skills_rel = skills

    interests: List[ResearchInterest] = []
    seen_ri_ids: set[int] = set()
    for raw in professor.research_interests or []:
        ri = _get_or_create_research_interest(db, raw, professor.department_id)
        if ri and ri.id not in seen_ri_ids:
            seen_ri_ids.add(ri.id)
            interests.append(ri)
    professor.research_interests_rel = interests

    doms: List[AcademicDomain] = []
    seen_dom_ids: set[int] = set()
    for raw_dom in professor.domains or []:
        dom = resolve_academic_domain(db, raw_dom, professor.department_id)
        if dom and dom.id not in seen_dom_ids:
            seen_dom_ids.add(dom.id)
            doms.append(dom)
    professor.domains_rel = doms


def sync_project_taxonomies(db: Session, project: Project) -> None:
    """Populate project academic FKs and M:N taxonomy links from student/project fields."""
    if project.student_id and not project.department_id:
        st = project.student or db.query(Student).filter_by(id=project.student_id).first()
        if st:
            project.department_id = st.department_id
            project.level_id = project.level_id or st.level_id
            project.program_id = project.program_id or st.program_id

    dept_id = project.department_id
    if not project.domain_id and project.domain:
        dom = resolve_academic_domain(db, project.domain, dept_id)
        if dom:
            project.domain_id = dom.id

    skills: List[Skill] = []
    seen_skill_ids: set[int] = set()
    for raw in list(project.extracted_skills or []) + list(project.preferred_technologies or []):
        sk = _get_or_create_skill(db, raw, dept_id)
        if sk and sk.id not in seen_skill_ids:
            seen_skill_ids.add(sk.id)
            skills.append(sk)
    project.skills_rel = skills

    interests: List[ResearchInterest] = []
    seen_ri_ids: set[int] = set()
    for raw in project.research_interests or []:
        ri = _get_or_create_research_interest(db, raw, dept_id)
        if ri and ri.id not in seen_ri_ids:
            seen_ri_ids.add(ri.id)
            interests.append(ri)
    project.research_interests_rel = interests


def sync_topic_taxonomies(
    db: Session,
    topic: ProjectTopic,
    secondary_domains: Optional[List[str]] = None,
) -> None:
    """Populate topic department/domain FKs and M:N domain, skill & program associations."""
    if topic.professor_id and not topic.department_id:
        prof = topic.professor or db.query(Professor).filter_by(id=topic.professor_id).first()
        if prof:
            topic.department_id = prof.department_id

    dept_id = topic.department_id
    primary_dom = resolve_academic_domain(db, topic.domain, dept_id) if topic.domain else None
    if primary_dom:
        topic.domain_id = primary_dom.id

    # Sync multi-domain M:N table (primary domain + any secondary domains)
    doms: List[AcademicDomain] = []
    seen_dom_ids: set[int] = set()
    if primary_dom:
        doms.append(primary_dom)
        seen_dom_ids.add(primary_dom.id)
    if secondary_domains is not None:
        for raw_dom in secondary_domains:
            dom = resolve_academic_domain(db, raw_dom, dept_id)
            if dom and dom.id not in seen_dom_ids:
                seen_dom_ids.add(dom.id)
                doms.append(dom)
        topic.domains_rel = doms
    else:
        for existing_dom in list(topic.domains_rel or []):
            if existing_dom.id not in seen_dom_ids:
                seen_dom_ids.add(existing_dom.id)
                doms.append(existing_dom)
        topic.domains_rel = doms

    skills: List[Skill] = []
    seen_skill_ids: set[int] = set()
    combined_skills = (
        list(topic.required_skills or [])
        + list(topic.required_technologies or [])
        + list(topic.preferred_skills or [])
    )
    for raw in combined_skills:
        sk = _get_or_create_skill(db, raw, dept_id)
        if sk and sk.id not in seen_skill_ids:
            seen_skill_ids.add(sk.id)
            skills.append(sk)
    topic.skills_rel = skills


def load_department_taxonomy(db: Session, department_id: Optional[int]) -> Optional[Dict[str, Any]]:
    """Load DB-managed taxonomy bundle (shared + department-specific) for AI analysis."""
    dom_q = db.query(AcademicDomain).filter(AcademicDomain.is_active.is_(True))
    skill_q = db.query(Skill).filter(Skill.is_active.is_(True))
    ri_q = db.query(ResearchInterest).filter(ResearchInterest.is_active.is_(True))
    bridge_q = db.query(ConceptBridge).filter(ConceptBridge.is_active.is_(True))

    if department_id is not None:
        dom_q = dom_q.filter(or_(AcademicDomain.department_id.is_(None), AcademicDomain.department_id == department_id))
        skill_q = skill_q.filter(or_(Skill.department_id.is_(None), Skill.department_id == department_id))
        ri_q = ri_q.filter(or_(ResearchInterest.department_id.is_(None), ResearchInterest.department_id == department_id))
        bridge_q = bridge_q.filter(or_(ConceptBridge.department_id.is_(None), ConceptBridge.department_id == department_id))

    domains = dom_q.all()
    skills = skill_q.all()
    research = ri_q.all()
    bridges = bridge_q.all()

    if not domains and not skills and not research:
        return None

    default_domain = next((d.name for d in domains if d.is_default), None)
    if not default_domain and department_id is not None:
        cfg = db.query(DepartmentMatchingConfig).filter_by(department_id=department_id).first()
        if cfg and cfg.default_domain_name:
            default_domain = cfg.default_domain_name

    return {
        "domains": domains,
        "skills": skills,
        "research_interests": research,
        "concept_bridges": [(b.source_term, b.target_term) for b in bridges],
        "default_domain": default_domain,
    }


def get_department_matching_weights(db: Session, department_id: Optional[int] = None) -> MatchingWeights:
    """Resolve matching weights from DepartmentMatchingConfig, fallback to SystemConfiguration/.env."""
    if department_id is not None:
        dmc = db.query(DepartmentMatchingConfig).filter_by(department_id=department_id).first()
        if dmc:
            return MatchingWeights(
                technical_skills=dmc.weight_skills,
                semantic_similarity=dmc.weight_semantic,
                academic_domain=dmc.weight_domain,
                research_interests=dmc.weight_research,
            ).normalized()

    cfg = (
        db.query(SystemConfiguration)
        .filter(SystemConfiguration.key == "matching_weights", SystemConfiguration.department_id == department_id)
        .first()
    )
    if not cfg:
        cfg = (
            db.query(SystemConfiguration)
            .filter(SystemConfiguration.key == "matching_weights", SystemConfiguration.department_id.is_(None))
            .first()
        )
    if cfg and isinstance(cfg.value, dict):
        return MatchingWeights(
            technical_skills=float(cfg.value.get("technical_skills", 0.45)),
            semantic_similarity=float(cfg.value.get("semantic_similarity", 0.25)),
            academic_domain=float(cfg.value.get("academic_domain", 0.20)),
            research_interests=float(cfg.value.get("research_interests", 0.10)),
        ).normalized()

    settings = get_settings()
    return MatchingWeights(
        technical_skills=settings.match_weight_skills,
        semantic_similarity=settings.match_weight_semantic,
        academic_domain=settings.match_weight_domain,
        research_interests=settings.match_weight_research,
    ).normalized()


def get_department_stage_templates(
    db: Session, department_id: Optional[int], level_id: Optional[int] = None
) -> List[ProjectStageTemplate]:
    """Return ordered milestone/stage templates for a department (with optional level override)."""
    if department_id is None:
        return []
    if level_id is not None:
        level_rows = (
            db.query(ProjectStageTemplate)
            .filter(
                ProjectStageTemplate.department_id == department_id,
                ProjectStageTemplate.level_id == level_id,
                ProjectStageTemplate.is_active.is_(True),
            )
            .order_by(ProjectStageTemplate.order_index)
            .all()
        )
        if level_rows:
            return level_rows
    return (
        db.query(ProjectStageTemplate)
        .filter(
            ProjectStageTemplate.department_id == department_id,
            ProjectStageTemplate.level_id.is_(None),
            ProjectStageTemplate.is_active.is_(True),
        )
        .order_by(ProjectStageTemplate.order_index)
        .all()
    )


def get_department_rubric_criteria(
    db: Session, department_id: Optional[int], level_id: Optional[int] = None, level_code: Optional[str] = None
) -> Optional[List[Dict[str, Any]]]:
    """Load DB-stored evaluation rubric criteria for a department + optional level."""
    if department_id is None:
        return None

    target_level_id = level_id
    if target_level_id is None and level_code:
        lvl = (
            db.query(AcademicLevel)
            .filter(AcademicLevel.department_id == department_id, AcademicLevel.code == level_code.upper())
            .first()
        )
        if lvl:
            target_level_id = lvl.id

    rubric: Optional[EvaluationRubric] = None
    if target_level_id is not None:
        rubric = (
            db.query(EvaluationRubric)
            .options(joinedload(EvaluationRubric.criteria))
            .filter(
                EvaluationRubric.department_id == department_id,
                EvaluationRubric.level_id == target_level_id,
                EvaluationRubric.is_active.is_(True),
            )
            .first()
        )
    if not rubric:
        rubric = (
            db.query(EvaluationRubric)
            .options(joinedload(EvaluationRubric.criteria))
            .filter(
                EvaluationRubric.department_id == department_id,
                EvaluationRubric.level_id.is_(None),
                EvaluationRubric.is_active.is_(True),
            )
            .first()
        )
    if not rubric or not rubric.criteria:
        return None

    return [
        {"key": c.code, "label": c.label, "weight": c.weight}
        for c in sorted(rubric.criteria, key=lambda x: x.order_index)
    ]


def seed_faculty_of_sciences_departments(db: Session, faculty: Faculty) -> List[Department]:
    """Idempotently provision MATH, SM, BIO, and AGRO under Faculté des Sciences."""
    _seed_shared_project_categories(db)
    shared_skills = _seed_shared_skills(db)
    provisioned: List[Department] = []

    for spec in FACULTY_OF_SCIENCES_SIBLING_DEPARTMENTS:
        dept = db.query(Department).filter(Department.code == spec["code"]).first()
        if not dept:
            dept = Department(
                name=spec["name"],
                code=spec["code"],
                faculty_id=faculty.id,
                faculty_name=faculty.name,
                is_active=True,
            )
            db.add(dept)
            db.flush()

        # 1. Academic levels & programs
        levels_by_code: Dict[str, AcademicLevel] = {
            lvl.code: lvl
            for lvl in db.query(AcademicLevel).filter_by(department_id=dept.id).all()
        }
        for lv_item in spec["levels"]:
            if lv_item["code"] not in levels_by_code:
                lv = AcademicLevel(department_id=dept.id, **lv_item)
                db.add(lv)
                db.flush()
                levels_by_code[lv.code] = lv

        for prog_item in spec["programs"]:
            lv = levels_by_code.get(prog_item["level_code"])
            if not lv:
                continue
            if not db.query(AcademicProgram).filter_by(department_id=dept.id, code=prog_item["code"]).first():
                db.add(
                    AcademicProgram(
                        department_id=dept.id,
                        level_id=lv.id,
                        code=prog_item["code"],
                        name=prog_item["name"],
                        min_team_size=prog_item["min_team_size"],
                        max_team_size=prog_item["max_team_size"],
                    )
                )

        # 2. Matching config & academic rules
        if not db.query(DepartmentMatchingConfig).filter_by(department_id=dept.id).first():
            mc = spec["matching_config"]
            db.add(
                DepartmentMatchingConfig(
                    department_id=dept.id,
                    weight_skills=mc["weight_skills"],
                    weight_semantic=mc["weight_semantic"],
                    weight_domain=mc["weight_domain"],
                    weight_research=mc["weight_research"],
                    topic_weight_skills=mc["topic_weight_skills"],
                    topic_weight_semantic=mc["topic_weight_semantic"],
                    topic_weight_domain=mc["topic_weight_domain"],
                    topic_weight_research=mc["topic_weight_research"],
                    allow_cross_department_supervisors=mc["allow_cross_department_supervisors"],
                    cross_department_penalty=mc["cross_department_penalty"],
                    default_domain_name=spec["default_domain_name"],
                )
            )

        if not db.query(DepartmentAcademicRule).filter_by(department_id=dept.id).first():
            db.add(
                DepartmentAcademicRule(
                    department_id=dept.id,
                    academic_year_label="2026/2027",
                    team_cohort_policy=TeamCohortPolicy.SAME_PROGRAM.value,
                    min_team_size=1,
                    max_team_size=3,
                    allow_external_co_supervisor=spec["matching_config"]["allow_cross_department_supervisors"],
                    president_eligible_grades=["Professeur"],
                    jury_required_roles=["PRESIDENT", "EXAMINER"],
                    enforce_department_jury_match=True,
                    default_professor_supervision_capacity=4,
                    default_professor_jury_capacity=5,
                    allowed_deliverable_types=list(spec["deliverable_types"]),
                    allowed_file_extensions=list(spec["file_extensions"]),
                    grading_scale_max=20.0,
                    mention_thresholds=list(DEFAULT_MENTION_THRESHOLDS),
                )
            )

        # 3. Stages & Evaluation Rubrics
        if db.query(ProjectStageTemplate).filter_by(department_id=dept.id).count() == 0:
            for st in spec["stages"]:
                db.add(
                    ProjectStageTemplate(
                        department_id=dept.id,
                        level_id=None,
                        order_index=st["order_index"],
                        code=st["code"],
                        title=st["title"],
                        description=st["description"],
                        default_offset_days=st["default_offset_days"],
                        is_required=True,
                    )
                )

        if db.query(EvaluationRubric).filter_by(department_id=dept.id).count() == 0:
            for rb in spec["rubrics"]:
                lv = levels_by_code.get(rb["level_code"]) if rb.get("level_code") else None
                rubric_obj = EvaluationRubric(
                    department_id=dept.id,
                    level_id=lv.id if lv else None,
                    name=rb["name"],
                    max_score=rb["max_score"],
                    is_active=True,
                )
                db.add(rubric_obj)
                db.flush()
                for crit in rb["criteria"]:
                    db.add(
                        EvaluationCriterion(
                            rubric_id=rubric_obj.id,
                            code=crit["code"],
                            label=crit["label"],
                            weight=crit["weight"],
                            order_index=crit["order_index"],
                        )
                    )

        # 4. Taxonomies (domains, department-specific skills, research interests, concept bridges)
        for dom_item in spec["domains"]:
            if not db.query(AcademicDomain).filter_by(department_id=dept.id, name=dom_item["name"]).first():
                db.add(
                    AcademicDomain(
                        department_id=dept.id,
                        name=dom_item["name"],
                        slug=_slugify(dom_item["name"]),
                        keywords=list(dom_item["keywords"]),
                        subdomain_rules=[],
                        related_domains=list(dom_item["related_domains"]),
                        is_default=bool(dom_item.get("is_default", False)),
                        is_active=True,
                    )
                )

        for sk_item in spec["skills"]:
            norm = normalize_text(sk_item["name"]).strip()
            if norm in shared_skills:
                continue
            if not db.query(Skill).filter_by(department_id=dept.id, normalized_name=norm).first():
                db.add(
                    Skill(
                        department_id=dept.id,
                        name=sk_item["name"],
                        normalized_name=norm,
                        category=sk_item["category"],
                        aliases=list(sk_item.get("aliases") or []),
                        patterns=list(sk_item.get("patterns") or []),
                        related_domains=list(sk_item.get("related_domains") or []),
                        is_active=True,
                    )
                )

        for ri_item in spec["research_interests"]:
            norm = normalize_text(ri_item["name"]).strip()
            if not db.query(ResearchInterest).filter_by(department_id=dept.id, normalized_name=norm).first():
                db.add(
                    ResearchInterest(
                        department_id=dept.id,
                        name=ri_item["name"],
                        normalized_name=norm,
                        aliases=[],
                        patterns=list(ri_item.get("patterns") or []),
                        related_domains=list(ri_item.get("related_domains") or []),
                        is_active=True,
                    )
                )

        for src, tgt in spec.get("concept_bridges") or []:
            if not db.query(ConceptBridge).filter_by(department_id=dept.id, source_term=src, target_term=tgt).first():
                db.add(
                    ConceptBridge(
                        department_id=dept.id,
                        source_term=src,
                        target_term=tgt,
                        is_active=True,
                    )
                )

        provisioned.append(dept)

    db.flush()
    return provisioned


def backfill_cs_department_data(db: Session, *, include_science_departments: bool = True) -> None:
    """Ensure all existing CS entities have proper organizational, taxonomy, and config links,
    and optionally provision the 4 sibling departments of Faculté des Sciences."""
    _, fac = ensure_default_university_and_faculty(
        db,
        faculty_name=DEFAULT_FACULTY["name"],
        faculty_code=DEFAULT_FACULTY["code"],
    )

    info_dept = db.query(Department).filter(Department.code == DEFAULT_CS_DEPARTMENT["code"]).first()
    if not info_dept:
        info_dept = db.query(Department).order_by(Department.id).first()

    if info_dept:
        info_dept.faculty_id = fac.id
        info_dept.faculty_name = fac.name
        is_cs = info_dept.code == DEFAULT_CS_DEPARTMENT["code"]
        bootstrap_department_defaults(db, info_dept, is_cs_reference=is_cs)

        for st in db.query(Student).filter(Student.department_id == info_dept.id).all():
            if not st.program_id or not st.level_id:
                prog_id, lvl_id = resolve_student_program_and_level(
                    db, st.department_id, st.specialization, st.academic_year
                )
                st.program_id = st.program_id or prog_id
                st.level_id = st.level_id or lvl_id
            sync_student_taxonomies(db, st)

        for prof in db.query(Professor).filter(Professor.department_id == info_dept.id).all():
            sync_professor_taxonomies(db, prof)

        proj_cols = {c["name"] for c in inspect(db.get_bind()).get_columns("projects")}
        if "academic_year_id" in proj_cols and "source_topic_id" in proj_cols:
            for proj in db.query(Project).all():
                if not proj.department_id:
                    proj.department_id = proj.student.department_id if proj.student else info_dept.id
                sync_project_taxonomies(db, proj)
        else:
            # Forward-compatible fallback when running during earlier Alembic revisions (e.g. 0002 before 0006)
            proj_rows = db.execute(
                text("SELECT id, student_id, department_id, domain_id, domain FROM projects")
            ).fetchall()
            for pid, st_id, dept_id, dom_id, dom_name in proj_rows:
                resolved_dept = dept_id
                if not resolved_dept and st_id:
                    st_obj = db.query(Student).filter_by(id=st_id).first()
                    resolved_dept = st_obj.department_id if st_obj else info_dept.id
                resolved_dept = resolved_dept or info_dept.id
                resolved_dom = dom_id
                if not resolved_dom and dom_name:
                    dom_obj = resolve_academic_domain(db, dom_name, resolved_dept)
                    if dom_obj:
                        resolved_dom = dom_obj.id
                db.execute(
                    text("UPDATE projects SET department_id = :d, domain_id = :dom WHERE id = :id"),
                    {"d": resolved_dept, "dom": resolved_dom, "id": pid},
                )

        topic_cols = {c["name"] for c in inspect(db.get_bind()).get_columns("project_topics")}
        if {"code", "preferred_skills", "level_id", "academic_year_id"}.issubset(topic_cols):
            for topic in db.query(ProjectTopic).all():
                if not topic.department_id:
                    topic.department_id = topic.professor.department_id if topic.professor else info_dept.id
                sync_topic_taxonomies(db, topic)
        else:
            # Forward-compatible fallback when running during earlier Alembic revisions (e.g. 0002 before 0004)
            rows = db.execute(
                text("SELECT id, professor_id, department_id, domain_id, domain FROM project_topics")
            ).fetchall()
            for tid, prof_id, dept_id, dom_id, dom_name in rows:
                resolved_dept = dept_id
                if not resolved_dept and prof_id:
                    p = db.query(Professor).filter_by(id=prof_id).first()
                    resolved_dept = p.department_id if p else info_dept.id
                resolved_dept = resolved_dept or info_dept.id
                resolved_dom = dom_id
                if not resolved_dom and dom_name:
                    dom_obj = resolve_academic_domain(db, dom_name, resolved_dept)
                    if dom_obj:
                        resolved_dom = dom_obj.id
                db.execute(
                    text("UPDATE project_topics SET department_id = :d, domain_id = :dom WHERE id = :id"),
                    {"d": resolved_dept, "dom": resolved_dom, "id": tid},
                )

        for doc in db.query(DepartmentDocument).filter(DepartmentDocument.department_id.is_(None)).all():
            doc.department_id = info_dept.id

        # Link existing users to their department and grant existing ADMIN users super-admin access
        for user in db.query(User).all():
            if user.role == "ADMIN":
                user.is_super_admin = True
                if user.department_id is None:
                    user.department_id = info_dept.id
            elif user.department_id is None:
                if user.student_profile:
                    user.department_id = user.student_profile.department_id
                elif user.professor_profile:
                    user.department_id = user.professor_profile.department_id

        # Preserve any customized legacy SystemConfiguration matching_weights into INFO's DepartmentMatchingConfig
        mw_cfg = db.query(SystemConfiguration).filter_by(key="matching_weights").first()
        if mw_cfg and isinstance(mw_cfg.value, dict):
            dmc = db.query(DepartmentMatchingConfig).filter_by(department_id=info_dept.id).first()
            if dmc:
                dmc.weight_skills = float(mw_cfg.value.get("technical_skills", dmc.weight_skills))
                dmc.weight_semantic = float(mw_cfg.value.get("semantic_similarity", dmc.weight_semantic))
                dmc.weight_domain = float(mw_cfg.value.get("academic_domain", dmc.weight_domain))
                dmc.weight_research = float(mw_cfg.value.get("research_interests", dmc.weight_research))
            if mw_cfg.department_id is None:
                mw_cfg.department_id = info_dept.id

        # Scope existing singleton SystemConfiguration rows to INFO if unset
        for sc in db.query(SystemConfiguration).filter(SystemConfiguration.department_id.is_(None)).all():
            sc.department_id = info_dept.id

    if include_science_departments:
        seed_faculty_of_sciences_departments(db, fac)

    db.commit()
