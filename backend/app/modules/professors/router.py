"""Professors module: profile, availability, and supervised projects."""
from __future__ import annotations

from datetime import date, time
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.domain.enums import UserRole
from app.models.entities import (
    AvailabilitySlot,
    DefenseSlot,
    Professor,
    Project,
    Student,
    User,
)
from app.modules.academic_config.service import sync_professor_taxonomies

router = APIRouter(prefix="/professors", tags=["Enseignants"])


class ProfessorProfileUpdate(BaseModel):
    academic_grade: Optional[str] = Field(default=None, max_length=80)
    academic_specialization: Optional[str] = Field(default=None, max_length=160)
    domains: Optional[List[str]] = None
    technical_skills: Optional[List[str]] = None
    programming_languages: Optional[List[str]] = None
    frameworks: Optional[List[str]] = None
    research_interests: Optional[List[str]] = None
    previous_experience: Optional[str] = None
    supervision_history: Optional[List[str]] = None
    maximum_supervision_capacity: Optional[int] = Field(default=None, ge=0, le=20)
    maximum_jury_capacity: Optional[int] = Field(default=None, ge=0, le=30)
    availability: Optional[bool] = None


class AvailabilityUpdateItem(BaseModel):
    date: date
    start_time: time
    end_time: time
    is_available: bool


def _serialize_professor(p: Professor) -> dict:
    return {
        "id": p.id,
        "user_id": p.user_id,
        "full_name": p.user.full_name,
        "email": p.user.email,
        "department_id": p.department_id,
        "department_name": p.department.name if p.department else "",
        "academic_grade": p.academic_grade,
        "academic_specialization": p.academic_specialization,
        "domains": p.domains,
        "technical_skills": p.technical_skills,
        "programming_languages": p.programming_languages,
        "frameworks": p.frameworks,
        "research_interests": p.research_interests,
        "previous_experience": p.previous_experience,
        "supervision_history": p.supervision_history,
        "maximum_supervision_capacity": p.maximum_supervision_capacity,
        "current_supervision_count": p.current_supervision_count,
        "remaining_capacity": max(0, p.maximum_supervision_capacity - p.current_supervision_count),
        "maximum_jury_capacity": p.maximum_jury_capacity,
        "availability": p.availability,
        "is_jury_eligible": p.is_jury_eligible,
    }


@router.get("")
def list_professors_directory(
    domain: Optional[str] = Query(default=None),
    available_only: bool = Query(default=False),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> list:
    profs = (
        db.query(Professor)
        .options(joinedload(Professor.user), joinedload(Professor.department))
        .all()
    )
    results = []
    for p in profs:
        if available_only and (not p.availability or p.current_supervision_count >= p.maximum_supervision_capacity):
            continue
        if domain and not any(domain.lower() in d.lower() for d in p.domains):
            continue
        results.append(_serialize_professor(p))
    results.sort(key=lambda x: x["full_name"])
    return results


@router.get("/me")
def get_my_professor_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PROFESSOR)),
) -> dict:
    p = (
        db.query(Professor)
        .options(joinedload(Professor.user), joinedload(Professor.department))
        .filter(Professor.user_id == current_user.id)
        .first()
    )
    if not p:
        raise HTTPException(status_code=404, detail="Profil enseignant introuvable.")
    return _serialize_professor(p)


@router.put("/me")
def update_my_professor_profile(
    payload: ProfessorProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PROFESSOR)),
) -> dict:
    p = (
        db.query(Professor)
        .options(joinedload(Professor.user), joinedload(Professor.department))
        .filter(Professor.user_id == current_user.id)
        .first()
    )
    if not p:
        raise HTTPException(status_code=404, detail="Profil enseignant introuvable.")

    if payload.maximum_supervision_capacity is not None:
        if payload.maximum_supervision_capacity < p.current_supervision_count:
            raise HTTPException(
                status_code=400,
                detail=f"La capacité maximale ne peut être inférieure au nombre d'encadrements actuels ({p.current_supervision_count}).",
            )
        p.maximum_supervision_capacity = payload.maximum_supervision_capacity

    list_fields = {
        "domains",
        "technical_skills",
        "programming_languages",
        "frameworks",
        "research_interests",
    }
    try:
        for field_name in [
            "academic_grade",
            "academic_specialization",
            "domains",
            "technical_skills",
            "programming_languages",
            "frameworks",
            "research_interests",
            "previous_experience",
            "supervision_history",
            "maximum_jury_capacity",
            "availability",
        ]:
            val = getattr(payload, field_name)
            if val is not None:
                if field_name in list_fields:
                    val = list(dict.fromkeys(item.strip() for item in val if item and item.strip()))
                elif isinstance(val, str):
                    val = val.strip()
                setattr(p, field_name, val)

        db.flush()
        sync_professor_taxonomies(db, p)
        db.commit()
    except Exception:
        db.rollback()
        raise
    db.refresh(p)
    return _serialize_professor(p)


@router.get("/me/availability")
def get_my_availability(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PROFESSOR)),
) -> list:
    p = db.query(Professor).filter(Professor.user_id == current_user.id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Profil enseignant introuvable.")
    defense_slots = db.query(DefenseSlot).order_by(DefenseSlot.date, DefenseSlot.start_time).all()
    avail_map = {
        (a.date, a.start_time, a.end_time): a
        for a in db.query(AvailabilitySlot).filter(AvailabilitySlot.professor_id == p.id).all()
    }
    return [
        {
            "defense_slot_id": ds.id,
            "date": ds.date.isoformat(),
            "start_time": ds.start_time.strftime("%H:%M"),
            "end_time": ds.end_time.strftime("%H:%M"),
            "label": ds.label or "",
            "is_available": avail_map[(ds.date, ds.start_time, ds.end_time)].is_available
            if (ds.date, ds.start_time, ds.end_time) in avail_map
            else True,
        }
        for ds in defense_slots
    ]


@router.put("/me/availability")
def update_my_availability(
    slots: List[AvailabilityUpdateItem],
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PROFESSOR)),
) -> dict:
    p = db.query(Professor).filter(Professor.user_id == current_user.id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Profil enseignant introuvable.")

    for item in slots:
        existing = (
            db.query(AvailabilitySlot)
            .filter_by(
                professor_id=p.id,
                date=item.date,
                start_time=item.start_time,
                end_time=item.end_time,
            )
            .first()
        )
        if existing:
            existing.is_available = item.is_available
        else:
            db.add(
                AvailabilitySlot(
                    professor_id=p.id,
                    date=item.date,
                    start_time=item.start_time,
                    end_time=item.end_time,
                    is_available=item.is_available,
                )
            )
    db.commit()
    return {"updated_count": len(slots)}


@router.get("/me/supervised-projects")
def list_my_supervised_projects(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PROFESSOR)),
) -> list:
    p = db.query(Professor).filter(Professor.user_id == current_user.id).first()
    if not p:
        return []
    projects = (
        db.query(Project)
        .options(
            joinedload(Project.student).joinedload(Student.user),
            joinedload(Project.milestones),
        )
        .filter(Project.supervisor_id == p.id)
        .order_by(Project.created_at.desc())
        .all()
    )
    today = date.today()
    out = []
    for proj in projects:
        sorted_ms = sorted(proj.milestones, key=lambda x: x.order_index)
        ms_list = [
            {
                "id": m.id,
                "title": m.title,
                "description": m.description,
                "status": m.status,
                "progress_pct": m.progress_pct,
                "deliverable_link": m.deliverable_link,
                "due_date": m.due_date.isoformat() if m.due_date else None,
                "is_delayed": bool(m.due_date and m.due_date < today and m.status != "APPROVED"),
                "student_note": m.student_note,
                "professor_feedback": m.professor_feedback,
            }
            for m in sorted_ms
        ]
        overall_pct = round(sum(m["progress_pct"] for m in ms_list) / len(ms_list)) if ms_list else 0
        delayed_cnt = sum(1 for m in ms_list if m["is_delayed"])

        expected_vals: List[float] = []
        prev_due = proj.created_at.date() if proj.created_at else today
        for m in sorted_ms:
            if not m.due_date:
                expected_vals.append(0.0)
            elif today >= m.due_date:
                expected_vals.append(100.0)
            elif prev_due is not None and today > prev_due and m.due_date > prev_due:
                span = (m.due_date - prev_due).days
                elapsed = (today - prev_due).days
                expected_vals.append(max(0.0, min(100.0, (elapsed / span) * 100.0)))
            else:
                expected_vals.append(0.0)
            prev_due = m.due_date
        expected_pct = round(sum(expected_vals) / len(expected_vals)) if expected_vals else 0
        progress_delta = overall_pct - expected_pct
        if delayed_cnt > 0 or progress_delta <= -10:
            schedule_pace = "BEHIND"
        elif progress_delta >= 10:
            schedule_pace = "AHEAD"
        else:
            schedule_pace = "ON_SCHEDULE"

        out.append(
            {
                "id": proj.id,
                "title": proj.title,
                "description": proj.description,
                "domain": proj.domain,
                "subdomain": proj.subdomain,
                "extracted_skills": proj.extracted_skills,
                "preferred_technologies": proj.preferred_technologies,
                "project_type": proj.project_type,
                "team_member_names": proj.team_member_names or [],
                "status": proj.status,
                "defense_eligible": proj.defense_eligible,
                "overall_progress_pct": overall_pct,
                "expected_progress_pct": expected_pct,
                "progress_delta_pct": progress_delta,
                "schedule_pace": schedule_pace,
                "delayed_milestones_count": delayed_cnt,
                "student_name": proj.student.user.full_name,
                "student_email": proj.student.user.email,
                "student_number": proj.student.student_number,
                "milestones": ms_list,
                "created_at": proj.created_at.isoformat(),
            }
        )
    return out
