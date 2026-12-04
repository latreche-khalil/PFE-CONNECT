"""Professors module: profile, availability, supervised projects, and bidirectional student project discovery."""
from __future__ import annotations

from datetime import date, time
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload

from app.ai.matcher import MatchingWeights, ProfessorCandidate, ProjectMatchInput, SupervisorMatcher
from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.domain.enums import InterestStatus, ProjectStatus, ProjectVisibility, UserRole
from app.models.entities import (
    AvailabilitySlot,
    DefenseSlot,
    Notification,
    Professor,
    ProfessorInterest,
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


class ExpressInterestRequest(BaseModel):
    message: str = Field(min_length=5, max_length=1000)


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


@router.get("/discover-projects")
def discover_public_student_projects(
    domain: Optional[str] = Query(default=None),
    skill: Optional[str] = Query(default=None),
    project_type: Optional[str] = Query(default=None),
    only_recommended: bool = Query(default=False),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PROFESSOR)),
) -> list:
    """Bidirectional AI discovery: browse opt-in PUBLIC student proposals ranked by compatibility
    with the logged-in professor's specialization, skills, and research interests."""
    p = (
        db.query(Professor)
        .options(joinedload(Professor.user), joinedload(Professor.department))
        .filter(Professor.user_id == current_user.id)
        .first()
    )
    if not p:
        return []

    projects = (
        db.query(Project)
        .options(
            joinedload(Project.student).joinedload(Student.user),
            joinedload(Project.professor_interests),
        )
        .filter(
            Project.visibility == ProjectVisibility.PUBLIC.value,
            Project.supervisor_id.is_(None),
            Project.status.in_([ProjectStatus.SUBMITTED.value, ProjectStatus.DRAFT.value]),
        )
        .order_by(Project.created_at.desc())
        .all()
    )

    filtered_projects = []
    for proj in projects:
        if domain and domain.lower() not in proj.domain.lower():
            continue
        if project_type and proj.project_type != project_type:
            continue
        if skill:
            all_sk = " ".join(proj.extracted_skills + proj.preferred_technologies + proj.research_interests).lower()
            if skill.lower() not in all_sk:
                continue
        filtered_projects.append(proj)

    if not filtered_projects:
        return []

    prof_candidate = ProfessorCandidate(
        professor_id=p.id,
        user_id=p.user_id,
        full_name=p.user.full_name,
        email=p.user.email,
        department_name=p.department.name if p.department else "",
        academic_grade=p.academic_grade or "",
        academic_specialization=p.academic_specialization or "",
        domains=p.domains or [],
        technical_skills=p.technical_skills or [],
        programming_languages=p.programming_languages or [],
        frameworks=p.frameworks or [],
        research_interests=p.research_interests or [],
        previous_experience=p.previous_experience or "",
        supervision_history=p.supervision_history or [],
        maximum_supervision_capacity=max(p.maximum_supervision_capacity or 1, (p.current_supervision_count or 0) + 1),
        current_supervision_count=p.current_supervision_count or 0,
        availability=True,
    )

    proj_inputs = [
        ProjectMatchInput(
            title=proj.title,
            description=proj.description,
            domain=proj.domain,
            subdomain=proj.subdomain,
            technical_skills=proj.extracted_skills or [],
            preferred_technologies=proj.preferred_technologies or [],
            research_interests=proj.research_interests or [],
        )
        for proj in filtered_projects
    ]

    matcher = SupervisorMatcher()
    weights = MatchingWeights().normalized()
    # Batch bilingual TF-IDF similarity: professor profile vs all open public student proposals
    sem_sims, _ = matcher.provider.compute_similarities(
        prof_candidate.semantic_text(),
        [pi.semantic_text() for pi in proj_inputs],
        force_tfidf=True,
    )

    results = []
    for proj, proj_input, sem_sim in zip(filtered_projects, proj_inputs, sem_sims):
        required_skills = proj_input.all_required_skills()
        skill_score, matched_skills, _ = matcher._score_skills(required_skills, prof_candidate)
        domain_score, domain_reason = matcher._score_domain(proj_input, prof_candidate)
        research_score, matched_research = matcher._score_research(proj_input, prof_candidate)

        overall = (
            weights.technical_skills * skill_score
            + weights.semantic_similarity * sem_sim
            + weights.academic_domain * domain_score
            + weights.research_interests * research_score
        )
        if domain_score <= 0.2 and skill_score < 0.25:
            overall *= 0.65

        compat_pct = round(overall * 100.0, 1)
        is_recommended = bool(compat_pct >= 45.0 or (domain_score >= 0.65 and len(matched_skills) >= 1))
        if only_recommended and not is_recommended:
            continue

        reasons: List[str] = []
        if domain_reason:
            reasons.append(domain_reason)
        if matched_skills:
            reasons.append(f"Compétences communes : {', '.join(matched_skills[:5])}.")
        if matched_research:
            reasons.append(f"Axes de recherche concordants : {', '.join(matched_research[:3])}.")

        my_interest = next((i for i in proj.professor_interests if i.professor_id == p.id), None)
        # Privacy: expose student name & specialization only (not private email/number) on opt-in public projects
        results.append(
            {
                "id": proj.id,
                "title": proj.title,
                "description": proj.description,
                "domain": proj.domain,
                "subdomain": proj.subdomain,
                "extracted_skills": proj.extracted_skills,
                "preferred_technologies": proj.preferred_technologies,
                "research_interests": proj.research_interests,
                "project_type": proj.project_type,
                "student_display_name": proj.student.user.full_name,
                "student_specialization": proj.student.specialization,
                "created_at": proj.created_at.isoformat(),
                "my_interest_status": my_interest.status if my_interest else None,
                "compatibility_score": compat_pct,
                "is_recommended": is_recommended,
                "matched_skills": matched_skills,
                "match_reasons": reasons,
            }
        )

    results.sort(key=lambda item: (-item["compatibility_score"], item["created_at"]), reverse=False)
    return results


@router.post("/projects/{project_id}/interest", status_code=201)
def express_interest_in_student_project(
    project_id: int,
    payload: ExpressInterestRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PROFESSOR)),
) -> dict:
    p = db.query(Professor).filter(Professor.user_id == current_user.id).first()
    proj = (
        db.query(Project)
        .options(joinedload(Project.student).joinedload(Student.user))
        .filter(Project.id == project_id)
        .first()
    )
    if not proj:
        raise HTTPException(status_code=404, detail="Projet introuvable.")
    if proj.visibility != ProjectVisibility.PUBLIC.value:
        raise HTTPException(status_code=403, detail="Ce projet n'est pas ouvert à la découverte par les enseignants.")
    if proj.supervisor_id is not None:
        raise HTTPException(status_code=400, detail="Ce projet dispose déjà d'un encadrant.")

    existing = (
        db.query(ProfessorInterest)
        .filter_by(project_id=proj.id, professor_id=p.id)
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="Vous avez déjà manifesté votre intérêt pour ce projet.")

    interest = ProfessorInterest(
        project_id=proj.id,
        professor_id=p.id,
        message=payload.message.strip(),
        status=InterestStatus.PENDING.value,
    )
    db.add(interest)
    db.add(
        Notification(
            user_id=proj.student.user_id,
            title="Un enseignant s'intéresse à votre projet PFE",
            message=f"{current_user.full_name} a manifesté son intérêt pour votre projet « {proj.title} ».",
        )
    )
    db.commit()
    db.refresh(interest)
    return {"id": interest.id, "status": interest.status}
