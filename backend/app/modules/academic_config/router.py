"""Database-driven Multi-Department Organization, Taxonomy & Configuration API."""
from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.ai.taxonomy import normalize_text
from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.domain.enums import SkillCategory, TeamCohortPolicy, UserRole
from app.models.entities import (
    AcademicDomain,
    AcademicLevel,
    AcademicProgram,
    Department,
    DepartmentAcademicRule,
    DepartmentMatchingConfig,
    EvaluationCriterion,
    EvaluationRubric,
    Faculty,
    ProjectCategory,
    ProjectStageTemplate,
    ResearchInterest,
    Skill,
    University,
    User,
)
from app.modules.academic_config.service import (
    _slugify,
    bootstrap_department_defaults,
    resolve_academic_domain,
)

router = APIRouter(prefix="/academic", tags=["Architecture Multi-Départements"])


class FacultyCreatePayload(BaseModel):
    university_id: Optional[int] = None
    name: str = Field(min_length=3, max_length=180)
    code: str = Field(min_length=2, max_length=24)


class ProgramCreatePayload(BaseModel):
    level_code: str = Field(min_length=1, max_length=24)
    level_label: str = Field(min_length=2, max_length=80)
    code: str = Field(min_length=2, max_length=48)
    name: str = Field(min_length=3, max_length=160)
    min_team_size: int = Field(default=1, ge=1, le=6)
    max_team_size: int = Field(default=3, ge=1, le=6)


class MatchingConfigUpdatePayload(BaseModel):
    weight_skills: float = Field(ge=0.0, le=1.0)
    weight_semantic: float = Field(ge=0.0, le=1.0)
    weight_domain: float = Field(ge=0.0, le=1.0)
    weight_research: float = Field(ge=0.0, le=1.0)
    allow_cross_department_supervisors: bool = False
    cross_department_penalty: float = Field(default=0.15, ge=0.0, le=1.0)
    default_domain_name: str = Field(default="Général", min_length=2, max_length=120)


class StageTemplateItemPayload(BaseModel):
    order_index: int = Field(ge=1, le=30)
    code: str = Field(min_length=2, max_length=48)
    title: str = Field(min_length=3, max_length=160)
    description: str = Field(default="", max_length=500)
    default_offset_days: int = Field(default=30, ge=1, le=365)
    is_required: bool = True


class SkillCreatePayload(BaseModel):
    department_id: Optional[int] = None  # NULL = shared across university
    name: str = Field(min_length=2, max_length=120)
    category: SkillCategory = SkillCategory.COMPETENCY
    aliases: List[str] = Field(default_factory=list)
    related_domains: List[str] = Field(default_factory=list)


class DomainCreatePayload(BaseModel):
    department_id: Optional[int] = None
    name: str = Field(min_length=2, max_length=120)
    keywords: List[str] = Field(default_factory=list)
    related_domains: List[str] = Field(default_factory=list)
    is_default: bool = False


class RubricCriterionPayload(BaseModel):
    code: str = Field(min_length=2, max_length=60)
    label: str = Field(min_length=2, max_length=160)
    weight: float = Field(ge=0.0, le=100.0)


class DepartmentRuleUpdatePayload(BaseModel):
    academic_year_label: str = Field(default="2026/2027", min_length=4, max_length=40)
    team_cohort_policy: TeamCohortPolicy = TeamCohortPolicy.SAME_PROGRAM
    min_team_size: int = Field(default=1, ge=1, le=6)
    max_team_size: int = Field(default=3, ge=1, le=6)
    allow_external_co_supervisor: bool = False
    enforce_department_jury_match: bool = False
    default_professor_supervision_capacity: int = Field(default=4, ge=0, le=20)
    default_professor_jury_capacity: int = Field(default=5, ge=0, le=30)


@router.get("/structure")
def get_academic_structure(db: Session = Depends(get_db)) -> dict:
    """Public read of universities, faculties, departments, levels, and academic programs."""
    univs = db.query(University).filter(University.is_active.is_(True)).order_by(University.id).all()
    facs = db.query(Faculty).filter(Faculty.is_active.is_(True)).order_by(Faculty.name).all()
    depts = (
        db.query(Department)
        .options(
            joinedload(Department.faculty),
            joinedload(Department.academic_levels),
            joinedload(Department.academic_programs).joinedload(AcademicProgram.level),
        )
        .filter(Department.is_active.is_(True))
        .order_by(Department.name)
        .all()
    )
    return {
        "universities": [{"id": u.id, "name": u.name, "code": u.code, "country_system": u.country_system} for u in univs],
        "faculties": [
            {"id": f.id, "university_id": f.university_id, "name": f.name, "code": f.code}
            for f in facs
        ],
        "departments": [
            {
                "id": d.id,
                "name": d.name,
                "code": d.code,
                "faculty_id": d.faculty_id,
                "faculty_name": d.faculty.name if d.faculty else d.faculty_name,
                "levels": [
                    {
                        "id": lv.id,
                        "code": lv.code,
                        "label": lv.label,
                        "default_evaluators_count": lv.default_evaluators_count,
                    }
                    for lv in sorted(d.academic_levels, key=lambda x: x.display_order)
                    if lv.is_active
                ],
                "programs": [
                    {
                        "id": p.id,
                        "code": p.code,
                        "name": p.name,
                        "level_id": p.level_id,
                        "level_code": p.level.code if p.level else None,
                        "min_team_size": p.min_team_size,
                        "max_team_size": p.max_team_size,
                    }
                    for p in d.academic_programs
                    if p.is_active
                ],
            }
            for d in depts
        ],
    }


@router.post("/faculties", status_code=201)
def create_faculty(
    payload: FacultyCreatePayload,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    if db.query(Faculty).filter((Faculty.name == payload.name) | (Faculty.code == payload.code.upper())).first():
        raise HTTPException(status_code=409, detail="Faculté déjà existante.")
    univ_id = payload.university_id
    if univ_id is None:
        univ = db.query(University).order_by(University.id).first()
        if not univ:
            univ = University(name="Université PFE CONNECT", code="UNIV-PFE")
            db.add(univ)
            db.flush()
        univ_id = univ.id
    fac = Faculty(university_id=univ_id, name=payload.name.strip(), code=payload.code.strip().upper())
    db.add(fac)
    db.commit()
    return {"id": fac.id, "university_id": fac.university_id, "name": fac.name, "code": fac.code}


@router.post("/departments/{department_id}/programs", status_code=201)
def create_department_program(
    department_id: int,
    payload: ProgramCreatePayload,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    dept = db.query(Department).filter_by(id=department_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Département introuvable.")
    lvl = (
        db.query(AcademicLevel)
        .filter_by(department_id=department_id, code=payload.level_code.strip().upper())
        .first()
    )
    if not lvl:
        lvl = AcademicLevel(
            department_id=department_id,
            code=payload.level_code.strip().upper(),
            label=payload.level_label.strip(),
            default_evaluators_count=2,
            display_order=db.query(AcademicLevel).filter_by(department_id=department_id).count() + 1,
        )
        db.add(lvl)
        db.flush()
    if db.query(AcademicProgram).filter_by(department_id=department_id, code=payload.code.strip()).first():
        raise HTTPException(status_code=409, detail="Ce code de parcours existe déjà dans ce département.")
    prog = AcademicProgram(
        department_id=department_id,
        level_id=lvl.id,
        code=payload.code.strip(),
        name=payload.name.strip(),
        min_team_size=min(payload.min_team_size, payload.max_team_size),
        max_team_size=max(payload.min_team_size, payload.max_team_size),
    )
    db.add(prog)
    db.commit()
    return {"id": prog.id, "department_id": department_id, "level_id": lvl.id, "code": prog.code, "name": prog.name}


@router.get("/taxonomies")
def list_department_taxonomies(
    department_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
) -> dict:
    """List domains, project categories, skills, and research interests (shared + dept-scoped)."""
    dom_q = db.query(AcademicDomain).filter(AcademicDomain.is_active.is_(True))
    cat_q = db.query(ProjectCategory).filter(ProjectCategory.is_active.is_(True))
    sk_q = db.query(Skill).filter(Skill.is_active.is_(True))
    ri_q = db.query(ResearchInterest).filter(ResearchInterest.is_active.is_(True))

    if department_id is not None:
        dom_q = dom_q.filter(or_(AcademicDomain.department_id.is_(None), AcademicDomain.department_id == department_id))
        cat_q = cat_q.filter(or_(ProjectCategory.department_id.is_(None), ProjectCategory.department_id == department_id))
        sk_q = sk_q.filter(or_(Skill.department_id.is_(None), Skill.department_id == department_id))
        ri_q = ri_q.filter(or_(ResearchInterest.department_id.is_(None), ResearchInterest.department_id == department_id))

    return {
        "domains": [{"id": d.id, "department_id": d.department_id, "name": d.name, "is_default": d.is_default} for d in dom_q.order_by(AcademicDomain.name).all()],
        "categories": [{"id": c.id, "department_id": c.department_id, "code": c.code, "name": c.name} for c in cat_q.order_by(ProjectCategory.name).all()],
        "skills": [{"id": s.id, "department_id": s.department_id, "name": s.name, "category": s.category} for s in sk_q.order_by(Skill.name).all()],
        "research_interests": [{"id": r.id, "department_id": r.department_id, "name": r.name} for r in ri_q.order_by(ResearchInterest.name).all()],
    }


@router.post("/taxonomies/skills", status_code=201)
def create_taxonomy_skill(
    payload: SkillCreatePayload,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    norm = normalize_text(payload.name.strip())
    existing = (
        db.query(Skill)
        .filter(
            or_(Skill.department_id.is_(None), Skill.department_id == payload.department_id),
            Skill.normalized_name == norm,
        )
        .first()
    )
    if existing:
        return {"id": existing.id, "name": existing.name, "department_id": existing.department_id, "reused": True}
    sk = Skill(
        department_id=payload.department_id,
        name=payload.name.strip(),
        normalized_name=norm,
        category=payload.category.value,
        aliases=payload.aliases,
        patterns=[],
        related_domains=payload.related_domains,
    )
    db.add(sk)
    db.commit()
    return {"id": sk.id, "name": sk.name, "department_id": sk.department_id, "reused": False}


@router.post("/taxonomies/domains", status_code=201)
def create_taxonomy_domain(
    payload: DomainCreatePayload,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    cleaned_name = payload.name.strip()
    slug = _slugify(cleaned_name)
    existing = resolve_academic_domain(db, cleaned_name, payload.department_id)
    if not existing:
        existing = (
            db.query(AcademicDomain)
            .filter(
                AcademicDomain.department_id == payload.department_id,
                AcademicDomain.slug == slug,
            )
            .first()
        )
    if existing:
        return {
            "id": existing.id,
            "name": existing.name,
            "slug": existing.slug,
            "department_id": existing.department_id,
            "reused": True,
        }
    dom = AcademicDomain(
        department_id=payload.department_id,
        name=cleaned_name,
        slug=slug,
        keywords=[normalize_text(k) for k in payload.keywords if k.strip()],
        related_domains=payload.related_domains,
        is_default=payload.is_default,
        is_active=True,
    )
    db.add(dom)
    db.commit()
    return {
        "id": dom.id,
        "name": dom.name,
        "slug": dom.slug,
        "department_id": dom.department_id,
        "reused": False,
    }


@router.get("/departments/{department_id}/config")
def get_department_config(
    department_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> dict:
    dept = db.query(Department).filter_by(id=department_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Département introuvable.")
    bootstrap_department_defaults(db, dept, is_cs_reference=(dept.code == "INFO"))
    db.commit()

    mc = db.query(DepartmentMatchingConfig).filter_by(department_id=department_id).first()
    rule = db.query(DepartmentAcademicRule).filter_by(department_id=department_id).first()
    stages = (
        db.query(ProjectStageTemplate)
        .filter_by(department_id=department_id, is_active=True)
        .order_by(ProjectStageTemplate.order_index)
        .all()
    )
    rubrics = (
        db.query(EvaluationRubric)
        .options(joinedload(EvaluationRubric.criteria))
        .filter_by(department_id=department_id, is_active=True)
        .all()
    )
    return {
        "department_id": department_id,
        "matching": {
            "weight_skills": mc.weight_skills,
            "weight_semantic": mc.weight_semantic,
            "weight_domain": mc.weight_domain,
            "weight_research": mc.weight_research,
            "allow_cross_department_supervisors": mc.allow_cross_department_supervisors,
            "cross_department_penalty": mc.cross_department_penalty,
            "default_domain_name": mc.default_domain_name,
        }
        if mc
        else None,
        "academic_rules": {
            "academic_year_label": rule.academic_year_label,
            "team_cohort_policy": rule.team_cohort_policy,
            "min_team_size": rule.min_team_size,
            "max_team_size": rule.max_team_size,
            "enforce_department_jury_match": rule.enforce_department_jury_match,
            "allowed_deliverable_types": rule.allowed_deliverable_types,
            "grading_scale_max": rule.grading_scale_max,
        }
        if rule
        else None,
        "stages": [
            {
                "order_index": s.order_index,
                "code": s.code,
                "title": s.title,
                "description": s.description,
                "default_offset_days": s.default_offset_days,
            }
            for s in stages
        ],
        "rubrics": [
            {
                "id": r.id,
                "name": r.name,
                "level_id": r.level_id,
                "max_score": r.max_score,
                "criteria": [
                    {"code": c.code, "label": c.label, "weight": c.weight}
                    for c in sorted(r.criteria, key=lambda x: x.order_index)
                ],
            }
            for r in rubrics
        ],
    }


@router.put("/departments/{department_id}/matching-config")
def update_department_matching_config(
    department_id: int,
    payload: MatchingConfigUpdatePayload,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    dept = db.query(Department).filter_by(id=department_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Département introuvable.")
    total = payload.weight_skills + payload.weight_semantic + payload.weight_domain + payload.weight_research
    if total <= 0:
        raise HTTPException(status_code=400, detail="La somme des pondérations doit être strictement positive.")
    mc = db.query(DepartmentMatchingConfig).filter_by(department_id=department_id).first()
    if not mc:
        mc = DepartmentMatchingConfig(department_id=department_id)
        db.add(mc)
    mc.weight_skills = round(payload.weight_skills / total, 4)
    mc.weight_semantic = round(payload.weight_semantic / total, 4)
    mc.weight_domain = round(payload.weight_domain / total, 4)
    mc.weight_research = round(payload.weight_research / total, 4)
    mc.allow_cross_department_supervisors = payload.allow_cross_department_supervisors
    mc.cross_department_penalty = payload.cross_department_penalty
    mc.default_domain_name = payload.default_domain_name.strip()
    db.commit()
    return {"department_id": department_id, "status": "updated"}


@router.put("/departments/{department_id}/stages")
def replace_department_stages(
    department_id: int,
    stages: List[StageTemplateItemPayload],
    level_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    if not stages:
        raise HTTPException(status_code=400, detail="Au moins une étape de projet est requise.")
    dept = db.query(Department).filter_by(id=department_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Département introuvable.")
    db.query(ProjectStageTemplate).filter(
        ProjectStageTemplate.department_id == department_id,
        ProjectStageTemplate.level_id == level_id,
    ).delete(synchronize_session=False)
    for item in stages:
        db.add(
            ProjectStageTemplate(
                department_id=department_id,
                level_id=level_id,
                order_index=item.order_index,
                code=item.code.strip().upper(),
                title=item.title.strip(),
                description=item.description.strip(),
                default_offset_days=item.default_offset_days,
                is_required=item.is_required,
                is_active=True,
            )
        )
    from app.models.entities import AuditLog
    db.add(
        AuditLog(
            user_id=admin.id,
            action="STAGE_TEMPLATES_UPDATED",
            entity_type="Department",
            entity_id=department_id,
            details={"stages_count": len(stages), "titles": [s.title.strip() for s in stages]},
        )
    )
    db.commit()
    return {"department_id": department_id, "stages_count": len(stages)}


@router.get("/my-stages")
def get_admin_department_stages(
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Return the default PFE stages configured by Administration for the current department."""
    dept = (
        db.query(Department).filter_by(id=admin.department_id).first()
        if admin.department_id is not None
        else db.query(Department).order_by(Department.id.asc()).first()
    )
    if not dept:
        raise HTTPException(status_code=404, detail="Département introuvable.")
    stages = (
        db.query(ProjectStageTemplate)
        .filter(
            ProjectStageTemplate.department_id == dept.id,
            ProjectStageTemplate.level_id.is_(None),
            ProjectStageTemplate.is_active.is_(True),
        )
        .order_by(ProjectStageTemplate.order_index.asc())
        .all()
    )
    return {
        "department_id": dept.id,
        "stages": [
            {
                "order_index": s.order_index,
                "code": s.code,
                "title": s.title,
                "description": s.description,
                "default_offset_days": s.default_offset_days,
                "is_required": s.is_required,
            }
            for s in stages
        ],
    }


@router.put("/my-stages")
def update_admin_department_stages(
    stages: List[StageTemplateItemPayload],
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Update the default PFE stages for the current department (applied to newly created projects)."""
    dept = (
        db.query(Department).filter_by(id=admin.department_id).first()
        if admin.department_id is not None
        else db.query(Department).order_by(Department.id.asc()).first()
    )
    if not dept:
        raise HTTPException(status_code=404, detail="Département introuvable.")
    return replace_department_stages(
        department_id=dept.id,
        stages=stages,
        level_id=None,
        db=db,
        admin=admin,
    )


@router.put("/departments/{department_id}/rubric")
def upsert_department_rubric(
    department_id: int,
    criteria: List[RubricCriterionPayload],
    level_id: Optional[int] = Query(default=None),
    name: str = Query(default="Grille d'évaluation"),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    total = sum(c.weight for c in criteria)
    if abs(total - 100.0) > 0.01:
        raise HTTPException(status_code=400, detail="La somme des poids doit être égale à 100%.")
    dept = db.query(Department).filter_by(id=department_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Département introuvable.")
    rubric = (
        db.query(EvaluationRubric)
        .filter(EvaluationRubric.department_id == department_id, EvaluationRubric.level_id == level_id)
        .first()
    )
    if not rubric:
        rubric = EvaluationRubric(department_id=department_id, level_id=level_id, name=name.strip(), max_score=20.0)
        db.add(rubric)
        db.flush()
    else:
        rubric.name = name.strip()
        db.query(EvaluationCriterion).filter_by(rubric_id=rubric.id).delete()
    for idx, c in enumerate(criteria, start=1):
        db.add(
            EvaluationCriterion(
                rubric_id=rubric.id,
                code=c.code.strip(),
                label=c.label.strip(),
                weight=c.weight,
                order_index=idx,
            )
        )
    db.commit()
    return {"department_id": department_id, "rubric_id": rubric.id, "criteria_count": len(criteria)}


@router.put("/departments/{department_id}/academic-rules")
def update_department_academic_rules(
    department_id: int,
    payload: DepartmentRuleUpdatePayload,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    dept = db.query(Department).filter_by(id=department_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Département introuvable.")
    rule = db.query(DepartmentAcademicRule).filter_by(department_id=department_id).first()
    if not rule:
        rule = DepartmentAcademicRule(department_id=department_id)
        db.add(rule)
    rule.academic_year_label = payload.academic_year_label.strip()
    rule.team_cohort_policy = payload.team_cohort_policy.value
    rule.min_team_size = min(payload.min_team_size, payload.max_team_size)
    rule.max_team_size = max(payload.min_team_size, payload.max_team_size)
    rule.allow_external_co_supervisor = payload.allow_external_co_supervisor
    rule.enforce_department_jury_match = payload.enforce_department_jury_match
    rule.default_professor_supervision_capacity = payload.default_professor_supervision_capacity
    rule.default_professor_jury_capacity = payload.default_professor_jury_capacity
    db.commit()
    return {"department_id": department_id, "status": "updated"}
