"""Supervisor Matching API router."""
from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.ai.matcher import MatchingWeights, ProjectMatchInput
from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.domain.enums import FeedbackRating, ProjectVisibility, UserRole
from app.models.entities import (
    AuditLog,
    Department,
    DepartmentMatchingConfig,
    JuryAssignment,
    Professor,
    Project,
    RecommendationFeedback,
    Student,
    SystemConfiguration,
    User,
)
from app.modules.teams.router import student_can_access_project
from app.modules.supervisor_matching.service import (
    get_matching_weights,
    load_professor_candidates,
    matcher,
    recommend_for_project,
    run_offline_evaluation,
)

router = APIRouter(prefix="/matching", tags=["Matching IA Encadrants"])


class AdHocMatchRequest(BaseModel):
    title: str = Field(min_length=3, max_length=220)
    description: str = Field(min_length=10)
    domain: str = Field(min_length=2, max_length=120)
    subdomain: Optional[str] = None
    technical_skills: List[str] = Field(default_factory=list)
    preferred_technologies: List[str] = Field(default_factory=list)
    research_interests: List[str] = Field(default_factory=list)
    include_ineligible: bool = True


class WeightsUpdateRequest(BaseModel):
    technical_skills: float = Field(ge=0.0, le=1.0)
    semantic_similarity: float = Field(ge=0.0, le=1.0)
    academic_domain: float = Field(ge=0.0, le=1.0)
    research_interests: float = Field(ge=0.0, le=1.0)


class RecommendationFeedbackRequest(BaseModel):
    project_id: int
    professor_id: int
    rating: FeedbackRating
    comment: Optional[str] = None
    displayed_score: Optional[float] = None


def _assert_can_access_project_matching(db: Session, current_user: User, proj: Project) -> None:
    if current_user.role == UserRole.ADMIN.value:
        return
    if current_user.role == UserRole.STUDENT.value:
        student = db.query(Student).filter(Student.user_id == current_user.id).first()
        if not student or not student_can_access_project(db, student.id, proj):
            raise HTTPException(status_code=403, detail="Accès refusé à ce projet.")
        return
    if current_user.role == UserRole.PROFESSOR.value:
        prof = db.query(Professor).filter(Professor.user_id == current_user.id).first()
        prof_id = prof.id if prof else -1
        has_req = any(r.professor_id == prof_id for r in proj.supervision_requests)
        is_jury = (
            db.query(JuryAssignment).filter_by(project_id=proj.id, professor_id=prof_id).first() is not None
        )
        if (
            proj.supervisor_id != prof_id
            and not is_jury
            and proj.visibility != ProjectVisibility.PUBLIC.value
            and not has_req
        ):
            raise HTTPException(status_code=403, detail="Accès refusé à ce projet privé.")
        return
    raise HTTPException(status_code=403, detail="Accès refusé à ce projet.")


@router.get("/projects/{project_id}/recommendations")
def get_project_recommendations(
    project_id: int,
    include_ineligible: bool = Query(default=True),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    proj = db.query(Project).filter(Project.id == project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Projet introuvable.")
    _assert_can_access_project_matching(db, current_user, proj)
    return recommend_for_project(db, proj, include_ineligible=include_ineligible)


@router.post("/recommend")
def adhoc_recommendations(
    payload: AdHocMatchRequest,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> dict:
    weights = get_matching_weights(db)
    candidates = load_professor_candidates(db)
    proj_input = ProjectMatchInput(
        title=payload.title,
        description=payload.description,
        domain=payload.domain,
        subdomain=payload.subdomain,
        technical_skills=payload.technical_skills,
        preferred_technologies=payload.preferred_technologies,
        research_interests=payload.research_interests,
    )
    return matcher.match(
        project=proj_input,
        candidates=candidates,
        weights=weights,
        include_ineligible=payload.include_ineligible,
    )


@router.get("/weights")
def read_matching_weights(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> dict:
    w = get_matching_weights(db)
    return {
        "technical_skills": round(w.technical_skills, 3),
        "semantic_similarity": round(w.semantic_similarity, 3),
        "academic_domain": round(w.academic_domain, 3),
        "research_interests": round(w.research_interests, 3),
    }


@router.put("/weights")
def update_matching_weights(
    payload: WeightsUpdateRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    total = (
        payload.technical_skills
        + payload.semantic_similarity
        + payload.academic_domain
        + payload.research_interests
    )
    if total <= 0:
        raise HTTPException(status_code=400, detail="La somme des pondérations doit être strictement positive.")

    norm = MatchingWeights(**payload.model_dump()).normalized()
    data = {
        "technical_skills": round(norm.technical_skills, 4),
        "semantic_similarity": round(norm.semantic_similarity, 4),
        "academic_domain": round(norm.academic_domain, 4),
        "research_interests": round(norm.research_interests, 4),
    }
    cfg = db.query(SystemConfiguration).filter_by(key="matching_weights").first()
    if cfg:
        cfg.value = data
    else:
        db.add(SystemConfiguration(key="matching_weights", value=data))

    # Sync typed DepartmentMatchingConfig so Admin UI updates take effect immediately (no split-brain)
    target_dept_id = admin.department_id
    if target_dept_id is None:
        info_dept = db.query(Department).filter(Department.code == "INFO").first() or db.query(Department).first()
        target_dept_id = info_dept.id if info_dept else None
    if target_dept_id is not None:
        dmc = db.query(DepartmentMatchingConfig).filter_by(department_id=target_dept_id).first()
        if dmc:
            dmc.weight_skills = data["technical_skills"]
            dmc.weight_semantic = data["semantic_similarity"]
            dmc.weight_domain = data["academic_domain"]
            dmc.weight_research = data["research_interests"]
        else:
            db.add(
                DepartmentMatchingConfig(
                    department_id=target_dept_id,
                    weight_skills=data["technical_skills"],
                    weight_semantic=data["semantic_similarity"],
                    weight_domain=data["academic_domain"],
                    weight_research=data["research_interests"],
                )
            )

    db.add(
        AuditLog(
            user_id=admin.id,
            action="MATCHING_WEIGHTS_UPDATED",
            entity_type="SystemConfiguration",
            details=data,
        )
    )
    db.commit()
    return data


@router.post("/feedback", status_code=201)
def submit_recommendation_feedback(
    payload: RecommendationFeedbackRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    proj = db.query(Project).filter(Project.id == payload.project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Projet introuvable.")
    _assert_can_access_project_matching(db, current_user, proj)
    if not db.query(Professor).filter(Professor.id == payload.professor_id).first():
        raise HTTPException(status_code=404, detail="Enseignant introuvable.")

    fb = RecommendationFeedback(
        user_id=current_user.id,
        project_id=payload.project_id,
        professor_id=payload.professor_id,
        rating=payload.rating.value,
        comment=payload.comment,
        displayed_score=payload.displayed_score,
    )
    db.add(fb)
    db.commit()
    db.refresh(fb)
    return {"id": fb.id, "rating": fb.rating}


@router.get("/evaluate")
def evaluate_matching_engine(
    k: int = Query(default=3, ge=1, le=10),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    return run_offline_evaluation(db, k=k)
