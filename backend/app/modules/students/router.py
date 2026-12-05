"""Students module: profile management."""
from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import require_roles
from app.domain.enums import ProjectVisibility, UserRole
from app.models.entities import Student, TeamMember, User
from app.modules.academic_config.service import resolve_student_program_and_level, sync_student_taxonomies
from app.modules.teams.router import normalize_cohort_label

router = APIRouter(prefix="/students", tags=["Étudiants"])


class StudentProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=3, max_length=160)
    academic_year: Optional[str] = Field(default=None, max_length=40)
    specialization: Optional[str] = Field(default=None, max_length=120)
    technical_skills: Optional[List[str]] = None
    research_interests: Optional[List[str]] = None
    profile_visibility: Optional[ProjectVisibility] = None
    bio: Optional[str] = None


@router.get("/me")
def get_my_student_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
) -> dict:
    st = (
        db.query(Student)
        .options(joinedload(Student.department), joinedload(Student.user))
        .filter(Student.user_id == current_user.id)
        .first()
    )
    if not st:
        raise HTTPException(status_code=404, detail="Profil étudiant introuvable.")
    return {
        "id": st.id,
        "user_id": st.user_id,
        "full_name": st.user.full_name,
        "email": st.user.email,
        "student_number": st.student_number,
        "department_id": st.department_id,
        "department_name": st.department.name if st.department else "",
        "academic_year": st.academic_year,
        "specialization": st.specialization,
        "technical_skills": st.technical_skills,
        "research_interests": st.research_interests,
        "profile_visibility": st.profile_visibility,
        "bio": st.bio or "",
    }


@router.put("/me")
def update_my_student_profile(
    payload: StudentProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
) -> dict:
    st = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not st:
        raise HTTPException(status_code=404, detail="Profil étudiant introuvable.")
    spec_changed = (
        payload.specialization is not None
        and normalize_cohort_label(payload.specialization) != normalize_cohort_label(st.specialization)
    )
    if spec_changed:
        in_team = db.query(TeamMember).filter(TeamMember.student_id == st.id).first()
        if in_team:
            raise HTTPException(
                status_code=409,
                detail="Impossible de changer de spécialité après avoir rejoint un groupe PFE (règle de même spécialité).",
            )
    try:
        if payload.full_name is not None and payload.full_name.strip():
            current_user.full_name = payload.full_name.strip()
        if payload.specialization is not None and payload.specialization.strip():
            st.specialization = payload.specialization.strip()
        if payload.academic_year is not None:
            st.academic_year = payload.academic_year.strip()
        if (spec_changed or payload.academic_year is not None) and st.department_id is not None:
            prog_id, lvl_id = resolve_student_program_and_level(
                db, st.department_id, st.specialization, st.academic_year
            )
            if spec_changed:
                st.program_id = prog_id
            elif prog_id is not None:
                st.program_id = prog_id
            if lvl_id is not None:
                st.level_id = lvl_id
        if payload.technical_skills is not None:
            st.technical_skills = list(dict.fromkeys(s.strip() for s in payload.technical_skills if s and s.strip()))
        if payload.research_interests is not None:
            st.research_interests = list(
                dict.fromkeys(s.strip() for s in payload.research_interests if s and s.strip())
            )
        if payload.profile_visibility is not None:
            st.profile_visibility = payload.profile_visibility.value
        if payload.bio is not None:
            st.bio = payload.bio.strip()

        db.flush()
        sync_student_taxonomies(db, st)
        db.commit()
    except Exception:
        db.rollback()
        raise
    return get_my_student_profile(db=db, current_user=current_user)
