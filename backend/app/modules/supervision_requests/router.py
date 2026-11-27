"""Supervision Requests API router."""
from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload

from app.core.calendar_rules import assert_phase_open
from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.domain.enums import UserRole
from app.models.entities import Professor, Project, Student, SupervisionRequest, TeamMember, User
from app.modules.supervision_requests.service import (
    accept_supervision_request,
    cancel_supervision_request,
    create_supervision_request,
    reject_supervision_request,
    request_revision_on_supervision_request,
    resubmit_supervision_request,
)

router = APIRouter(prefix="/supervision-requests", tags=["Demandes d'Encadrement"])


class CreateSupervisionRequestPayload(BaseModel):
    project_id: int
    professor_id: int
    message: str = Field(default="", max_length=1500)


class DecisionNotePayload(BaseModel):
    note: Optional[str] = Field(default=None, max_length=1000)


class ResubmitRequestPayload(BaseModel):
    updated_title: Optional[str] = Field(default=None, min_length=5, max_length=220)
    updated_description: Optional[str] = Field(default=None, min_length=15)
    student_message: Optional[str] = Field(default=None, max_length=1500)


def _serialize_request(r: SupervisionRequest) -> dict:
    return {
        "id": r.id,
        "project_id": r.project_id,
        "project_title": r.project.title,
        "project_description": r.project.description,
        "project_domain": r.project.domain,
        "project_subdomain": r.project.subdomain,
        "project_skills": r.project.extracted_skills,
        "project_technologies": r.project.preferred_technologies,
        "student_name": r.project.student.user.full_name,
        "student_email": r.project.student.user.email,
        "student_number": r.project.student.student_number,
        "professor_id": r.professor_id,
        "professor_name": r.professor.user.full_name,
        "professor_email": r.professor.user.email,
        "professor_specialization": r.professor.academic_specialization,
        "professor_current_count": r.professor.current_supervision_count,
        "professor_max_capacity": r.professor.maximum_supervision_capacity,
        "status": r.status,
        "message": r.message,
        "professor_response_note": r.professor_response_note,
        "compatibility_score": r.compatibility_score,
        "created_at": r.created_at.isoformat(),
        "response_at": r.response_at.isoformat() if r.response_at else None,
    }


@router.post("", status_code=201)
def submit_supervision_request(
    payload: CreateSupervisionRequestPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
) -> dict:
    assert_phase_open(db, "project_selection")
    req = create_supervision_request(
        db=db,
        student_user=current_user,
        project_id=payload.project_id,
        professor_id=payload.professor_id,
        message=payload.message,
    )
    loaded = (
        db.query(SupervisionRequest)
        .options(
            joinedload(SupervisionRequest.project).joinedload(Project.student).joinedload(Student.user),
            joinedload(SupervisionRequest.professor).joinedload(Professor.user),
        )
        .filter(SupervisionRequest.id == req.id)
        .first()
    )
    return _serialize_request(loaded)


@router.get("")
def list_supervision_requests(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list:
    q = db.query(SupervisionRequest).options(
        joinedload(SupervisionRequest.project).joinedload(Project.student).joinedload(Student.user),
        joinedload(SupervisionRequest.professor).joinedload(Professor.user),
    )
    if current_user.role == UserRole.STUDENT.value:
        st = db.query(Student).filter(Student.user_id == current_user.id).first()
        if not st:
            return []
        membership = db.query(TeamMember).filter(TeamMember.student_id == st.id).first()
        if membership:
            q = q.join(Project).filter((Project.student_id == st.id) | (Project.team_id == membership.team_id))
        else:
            q = q.join(Project).filter(Project.student_id == st.id)
    elif current_user.role == UserRole.PROFESSOR.value:
        prof = db.query(Professor).filter(Professor.user_id == current_user.id).first()
        q = q.filter(SupervisionRequest.professor_id == (prof.id if prof else -1))

    if status_filter:
        q = q.filter(SupervisionRequest.status == status_filter)

    items = q.order_by(SupervisionRequest.created_at.desc()).all()
    return [_serialize_request(r) for r in items]


@router.post("/{request_id}/accept")
def accept_request(
    request_id: int,
    payload: DecisionNotePayload = DecisionNotePayload(),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PROFESSOR)),
) -> dict:
    req = accept_supervision_request(db, current_user, request_id, note=payload.note)
    return _serialize_request(req)


@router.post("/{request_id}/reject")
def reject_request(
    request_id: int,
    payload: DecisionNotePayload = DecisionNotePayload(),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PROFESSOR)),
) -> dict:
    req = reject_supervision_request(db, current_user, request_id, note=payload.note)
    return _serialize_request(req)


@router.post("/{request_id}/cancel")
def cancel_request(
    request_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
) -> dict:
    req = cancel_supervision_request(db, current_user, request_id)
    return _serialize_request(req)


@router.post("/{request_id}/request-revision")
def request_idea_revision(
    request_id: int,
    payload: DecisionNotePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PROFESSOR)),
) -> dict:
    req = request_revision_on_supervision_request(db, current_user, request_id, note=payload.note or "")
    return _serialize_request(req)


@router.post("/{request_id}/resubmit")
def resubmit_revised_request(
    request_id: int,
    payload: ResubmitRequestPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
) -> dict:
    req = resubmit_supervision_request(
        db,
        current_user,
        request_id,
        updated_title=payload.updated_title,
        updated_description=payload.updated_description,
        student_message=payload.student_message,
    )
    return _serialize_request(req)
