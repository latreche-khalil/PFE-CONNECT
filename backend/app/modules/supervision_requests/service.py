"""Transactional Supervision Request workflow service with concurrency-safe capacity checks."""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Optional

from fastapi import HTTPException
from sqlalchemy import update
from sqlalchemy.orm import Session, joinedload

from app.core.calendar_rules import assert_phase_open
from app.domain.enums import MilestoneStatus, ProjectStatus, RequestStatus
from app.models.entities import (
    AuditLog,
    Notification,
    Professor,
    Project,
    ProjectMilestone,
    Student,
    SupervisionRequest,
    TeamMember,
    User,
)
from app.modules.academic_config.service import get_department_stage_templates
from app.modules.supervisor_matching.service import recommend_for_project
from app.modules.teams.router import student_can_access_project


def _project_student_user_ids(db: Session, proj: Project) -> list[int]:
    user_ids = [proj.student.user_id] if proj.student else []
    if proj.team_id is not None:
        members = (
            db.query(TeamMember)
            .options(joinedload(TeamMember.student))
            .filter(TeamMember.team_id == proj.team_id)
            .all()
        )
        for m in members:
            if m.student and m.student.user_id not in user_ids:
                user_ids.append(m.student.user_id)
    return user_ids


def create_supervision_request(
    db: Session,
    student_user: User,
    project_id: int,
    professor_id: int,
    message: str,
) -> SupervisionRequest:
    assert_phase_open(db, "supervisor_selection")
    st = db.query(Student).filter(Student.user_id == student_user.id).first()
    if not st:
        raise HTTPException(status_code=404, detail="Profil étudiant introuvable.")

    proj = (
        db.query(Project)
        .options(joinedload(Project.supervisor).joinedload(Professor.user))
        .filter(Project.id == project_id)
        .first()
    )
    if not proj or not student_can_access_project(db, st.id, proj):
        raise HTTPException(status_code=404, detail="Projet introuvable ou non autorisé.")
    if proj.supervisor_id is not None:
        sup_name = (
            proj.supervisor.user.full_name
            if proj.supervisor and proj.supervisor.user
            else "un encadrant"
        )
        raise HTTPException(
            status_code=400,
            detail=(
                f"Vous disposez déjà d'un projet PFE (« {proj.title} ») encadré par {sup_name}. "
                "Vous ne pouvez pas envoyer de demande à un autre encadrant."
            ),
        )

    prof = (
        db.query(Professor)
        .options(joinedload(Professor.user))
        .filter(Professor.id == professor_id)
        .first()
    )
    if not prof:
        raise HTTPException(status_code=404, detail="Enseignant introuvable.")
    if not prof.availability:
        raise HTTPException(status_code=400, detail="Cet enseignant n'est pas disponible actuellement.")
    if prof.current_supervision_count >= prof.maximum_supervision_capacity:
        raise HTTPException(
            status_code=400,
            detail=f"Cet enseignant a atteint sa capacité maximale d'encadrement ({prof.current_supervision_count}/{prof.maximum_supervision_capacity}).",
        )

    # Prevent duplicate active requests for the same (project, professor)
    dup = (
        db.query(SupervisionRequest)
        .filter(
            SupervisionRequest.project_id == proj.id,
            SupervisionRequest.professor_id == prof.id,
            SupervisionRequest.status.in_([RequestStatus.PENDING.value, RequestStatus.ACCEPTED.value]),
        )
        .first()
    )
    if dup:
        raise HTTPException(
            status_code=409,
            detail="Une demande active existe déjà pour cet enseignant sur ce projet.",
        )

    # Calculate and store real compatibility score from AI matcher
    compat_score: Optional[float] = None
    try:
        rec_data = recommend_for_project(db, proj, include_ineligible=True)
        for item in rec_data["recommendations"] + rec_data["filtered_out"]:
            if item["professor_id"] == prof.id:
                compat_score = float(item["overall_score"])
                break
    except Exception:
        compat_score = None

    req = SupervisionRequest(
        project_id=proj.id,
        professor_id=prof.id,
        status=RequestStatus.PENDING.value,
        message=message.strip(),
        compatibility_score=compat_score,
    )
    db.add(req)
    db.flush()

    db.add(
        Notification(
            user_id=prof.user_id,
            title="Nouvelle demande d'encadrement",
            message=f"{student_user.full_name} sollicite votre encadrement pour « {proj.title} ».",
        )
    )
    db.add(
        AuditLog(
            user_id=student_user.id,
            action="SUPERVISION_REQUEST_CREATED",
            entity_type="SupervisionRequest",
            entity_id=req.id,
            details={"project_id": proj.id, "professor_id": prof.id},
        )
    )
    db.commit()
    db.refresh(req)
    return req


def accept_supervision_request(
    db: Session,
    professor_user: User,
    request_id: int,
    note: Optional[str] = None,
) -> SupervisionRequest:
    """Atomically accept a supervision request with concurrency-safe capacity enforcement.

    Uses an atomic conditional SQL UPDATE on `professors` AND `projects` inside a single
    database transaction so simultaneous acceptances cannot exceed supervision capacity
    or double-assign a project.
    """
    prof = db.query(Professor).filter(Professor.user_id == professor_user.id).first()
    if not prof:
        raise HTTPException(status_code=404, detail="Profil enseignant introuvable.")

    req = (
        db.query(SupervisionRequest)
        .options(
            joinedload(SupervisionRequest.project).joinedload(Project.student).joinedload(Student.user),
            joinedload(SupervisionRequest.professor).joinedload(Professor.user),
        )
        .filter(SupervisionRequest.id == request_id, SupervisionRequest.professor_id == prof.id)
        .first()
    )
    if not req:
        raise HTTPException(status_code=404, detail="Demande d'encadrement introuvable.")
    if req.status not in (RequestStatus.PENDING.value, RequestStatus.REVISION_REQUESTED.value):
        raise HTTPException(status_code=400, detail=f"Cette demande n'est plus en attente (statut actuel : {req.status}).")

    # 1. Atomically claim the request (prevents double-accept race on the same request)
    now = datetime.now(timezone.utc)
    req_upd = db.execute(
        update(SupervisionRequest)
        .where(
            SupervisionRequest.id == req.id,
            SupervisionRequest.status.in_([RequestStatus.PENDING.value, RequestStatus.REVISION_REQUESTED.value]),
        )
        .values(
            status=RequestStatus.ACCEPTED.value,
            professor_response_note=note,
            response_at=now,
        )
    )
    if req_upd.rowcount != 1:
        db.rollback()
        raise HTTPException(status_code=409, detail="Cette demande a déjà été traitée.")

    # 2. Atomically bind supervisor to project only if supervisor_id IS NULL
    proj_upd = db.execute(
        update(Project)
        .where(
            Project.id == req.project_id,
            Project.supervisor_id.is_(None),
        )
        .values(
            supervisor_id=prof.id,
            status=ProjectStatus.SUPERVISED.value,
        )
    )
    if proj_upd.rowcount != 1:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Ce projet a déjà été accepté par un autre encadrant.",
        )

    # 3. Atomically increment professor capacity ONLY if current_supervision_count < maximum_supervision_capacity
    cap_upd = db.execute(
        update(Professor)
        .where(
            Professor.id == prof.id,
            Professor.current_supervision_count < Professor.maximum_supervision_capacity,
        )
        .values(current_supervision_count=Professor.current_supervision_count + 1)
    )
    if cap_upd.rowcount != 1:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Capacité maximale d'encadrement atteinte. Impossible d'accepter cette demande.",
        )

    # 4. Auto-cancel any other PENDING or REVISION_REQUESTED requests on the same project
    db.execute(
        update(SupervisionRequest)
        .where(
            SupervisionRequest.project_id == req.project_id,
            SupervisionRequest.id != req.id,
            SupervisionRequest.status.in_(
                [RequestStatus.PENDING.value, RequestStatus.REVISION_REQUESTED.value]
            ),
        )
        .values(
            status=RequestStatus.CANCELLED.value,
            professor_response_note="Annulée automatiquement suite à l'acceptation d'un encadrant.",
            response_at=now,
        )
    )

    # 5. Seed department-configured project stages / milestones for newly supervised project if none exist
    existing_milestones = db.query(ProjectMilestone).filter_by(project_id=req.project_id).count()
    if existing_milestones == 0:
        dept_id = req.project.department_id or (req.project.student.department_id if req.project.student else None)
        level_id = req.project.level_id or (req.project.student.level_id if req.project.student else None)
        stage_templates = get_department_stage_templates(db, dept_id, level_id=level_id)
        base_date = date.today()
        if stage_templates:
            for tpl in stage_templates:
                if tpl.order_index == 1:
                    m_status, pct = MilestoneStatus.APPROVED.value, 100
                elif tpl.order_index == 2:
                    m_status, pct = MilestoneStatus.IN_PROGRESS.value, 30
                else:
                    m_status, pct = MilestoneStatus.NOT_STARTED.value, 0
                db.add(
                    ProjectMilestone(
                        project_id=req.project_id,
                        title=tpl.title,
                        description=tpl.description,
                        order_index=tpl.order_index,
                        due_date=base_date + timedelta(days=tpl.default_offset_days),
                        status=m_status,
                        progress_pct=pct,
                    )
                )
        else:
            initial_milestones = [
                ("1. Proposal (Proposition)", "Document de cadrage validé avec l'encadrant", 1, date(2027, 1, 20), MilestoneStatus.APPROVED.value, 100),
                ("2. Requirements (Analyse des besoins)", "Spécifications fonctionnelles et non fonctionnelles", 2, date(2027, 2, 15), MilestoneStatus.IN_PROGRESS.value, 30),
                ("3. Design (Conception & UML)", "Architecture logicielle, diagrammes UML et modèle de données", 3, date(2027, 3, 15), MilestoneStatus.NOT_STARTED.value, 0),
                ("4. Implementation (Implémentation)", "Développement du code source et versions pilotes", 4, date(2027, 4, 25), MilestoneStatus.NOT_STARTED.value, 0),
                ("5. Testing (Tests & Validation)", "Tests unitaires, validation expérimentale et benchmarks", 5, date(2027, 5, 15), MilestoneStatus.NOT_STARTED.value, 0),
                ("6. Documentation (Mémoire PFE)", "Rédaction complète du mémoire et synthèse bibliographique", 6, date(2027, 5, 30), MilestoneStatus.NOT_STARTED.value, 0),
                ("7. Final Review (Validation Soutenance)", "Revue finale et autorisation de soutenance par l'encadrant", 7, date(2027, 6, 8), MilestoneStatus.NOT_STARTED.value, 0),
            ]
            for m_title, m_desc, idx, due, m_status, pct in initial_milestones:
                db.add(
                    ProjectMilestone(
                        project_id=req.project_id,
                        title=m_title,
                        description=m_desc,
                        order_index=idx,
                        due_date=due,
                        status=m_status,
                        progress_pct=pct,
                    )
                )

    # 6. Notify student (and all teammates if team project) and record audit log
    for uid in _project_student_user_ids(db, req.project):
        db.add(
            Notification(
                user_id=uid,
                title="Demande d'encadrement acceptée",
                message=f"{professor_user.full_name} a accepté d'encadrer votre projet « {req.project.title} ».",
            )
        )
    db.add(
        AuditLog(
            user_id=professor_user.id,
            action="SUPERVISION_REQUEST_ACCEPTED",
            entity_type="SupervisionRequest",
            entity_id=req.id,
            details={"project_id": req.project_id, "professor_id": prof.id},
        )
    )

    db.commit()
    db.expire_all()
    return (
        db.query(SupervisionRequest)
        .options(
            joinedload(SupervisionRequest.project).joinedload(Project.student).joinedload(Student.user),
            joinedload(SupervisionRequest.professor).joinedload(Professor.user),
        )
        .filter(SupervisionRequest.id == request_id)
        .first()
    )


def reject_supervision_request(
    db: Session,
    professor_user: User,
    request_id: int,
    note: Optional[str] = None,
) -> SupervisionRequest:
    prof = db.query(Professor).filter(Professor.user_id == professor_user.id).first()
    req = (
        db.query(SupervisionRequest)
        .options(
            joinedload(SupervisionRequest.project).joinedload(Project.student).joinedload(Student.user),
            joinedload(SupervisionRequest.professor).joinedload(Professor.user),
        )
        .filter(SupervisionRequest.id == request_id, SupervisionRequest.professor_id == prof.id)
        .first()
    )
    if not req:
        raise HTTPException(status_code=404, detail="Demande d'encadrement introuvable.")
    if req.status not in (RequestStatus.PENDING.value, RequestStatus.REVISION_REQUESTED.value):
        raise HTTPException(status_code=400, detail="Seule une demande en attente ou en révision peut être refusée.")

    req.status = RequestStatus.REJECTED.value
    req.professor_response_note = note
    req.response_at = datetime.now(timezone.utc)

    for uid in _project_student_user_ids(db, req.project):
        db.add(
            Notification(
                user_id=uid,
                title="Réponse à votre demande d'encadrement",
                message=f"{professor_user.full_name} n'a pas pu retenir votre demande pour « {req.project.title} ».",
            )
        )
    db.add(
        AuditLog(
            user_id=professor_user.id,
            action="SUPERVISION_REQUEST_REJECTED",
            entity_type="SupervisionRequest",
            entity_id=req.id,
            details={"project_id": req.project_id, "professor_id": prof.id},
        )
    )
    db.commit()
    db.refresh(req)
    return req


def cancel_supervision_request(
    db: Session,
    student_user: User,
    request_id: int,
) -> SupervisionRequest:
    st = db.query(Student).filter(Student.user_id == student_user.id).first()
    req = (
        db.query(SupervisionRequest)
        .options(
            joinedload(SupervisionRequest.project).joinedload(Project.student).joinedload(Student.user),
            joinedload(SupervisionRequest.professor).joinedload(Professor.user),
        )
        .filter(SupervisionRequest.id == request_id)
        .first()
    )
    if not req or not st or not student_can_access_project(db, st.id, req.project):
        raise HTTPException(status_code=404, detail="Demande d'encadrement introuvable.")
    if req.status not in (RequestStatus.PENDING.value, RequestStatus.REVISION_REQUESTED.value):
        raise HTTPException(status_code=400, detail="Seule une demande en attente ou en révision peut être annulée.")

    req.status = RequestStatus.CANCELLED.value
    req.response_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(req)
    return req


def request_revision_on_supervision_request(
    db: Session,
    professor_user: User,
    request_id: int,
    note: str,
) -> SupervisionRequest:
    """Allow a professor to request modifications to a student's project idea before accepting."""
    prof = db.query(Professor).filter(Professor.user_id == professor_user.id).first()
    if not prof:
        raise HTTPException(status_code=404, detail="Profil enseignant introuvable.")
    req = (
        db.query(SupervisionRequest)
        .options(
            joinedload(SupervisionRequest.project).joinedload(Project.student).joinedload(Student.user),
            joinedload(SupervisionRequest.professor).joinedload(Professor.user),
        )
        .filter(SupervisionRequest.id == request_id, SupervisionRequest.professor_id == prof.id)
        .first()
    )
    if not req:
        raise HTTPException(status_code=404, detail="Demande d'encadrement introuvable.")
    if req.status != RequestStatus.PENDING.value:
        raise HTTPException(status_code=400, detail="Seule une demande en attente peut faire l'objet d'une demande de modification.")
    clean_note = (note or "").strip()
    if len(clean_note) < 5:
        raise HTTPException(status_code=400, detail="Veuillez préciser les modifications demandées (au moins 5 caractères).")

    req.status = RequestStatus.REVISION_REQUESTED.value
    req.professor_response_note = clean_note
    req.response_at = datetime.now(timezone.utc)

    for uid in _project_student_user_ids(db, req.project):
        db.add(
            Notification(
                user_id=uid,
                title="Modification d'idée demandée par l'enseignant",
                message=f"{professor_user.full_name} demande des ajustements sur « {req.project.title} » avant validation : {clean_note[:180]}",
            )
        )
    db.add(
        AuditLog(
            user_id=professor_user.id,
            action="SUPERVISION_REQUEST_REVISION_ASKED",
            entity_type="SupervisionRequest",
            entity_id=req.id,
            details={"project_id": req.project_id, "professor_id": prof.id},
        )
    )
    db.commit()
    db.refresh(req)
    return req


def resubmit_supervision_request(
    db: Session,
    student_user: User,
    request_id: int,
    updated_title: Optional[str] = None,
    updated_description: Optional[str] = None,
    student_message: Optional[str] = None,
) -> SupervisionRequest:
    """Allow a student to refine their project idea and resubmit a REVISION_REQUESTED supervision request."""
    st = db.query(Student).filter(Student.user_id == student_user.id).first()
    req = (
        db.query(SupervisionRequest)
        .options(
            joinedload(SupervisionRequest.project).joinedload(Project.student).joinedload(Student.user),
            joinedload(SupervisionRequest.professor).joinedload(Professor.user),
        )
        .filter(SupervisionRequest.id == request_id)
        .first()
    )
    if not req or not st or not student_can_access_project(db, st.id, req.project):
        raise HTTPException(status_code=404, detail="Demande d'encadrement introuvable.")
    if req.project and req.project.supervisor_id is not None:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Votre projet « {req.project.title} » dispose déjà d'un encadrant. "
                "Vous ne pouvez plus resoumettre de demande d'encadrement."
            ),
        )
    if req.status != RequestStatus.REVISION_REQUESTED.value:
        raise HTTPException(status_code=400, detail="Cette demande n'attend pas de modification.")

    if updated_title and len(updated_title.strip()) >= 5:
        req.project.title = updated_title.strip()
    if updated_description and len(updated_description.strip()) >= 15:
        req.project.description = updated_description.strip()
    if student_message and student_message.strip():
        req.message = student_message.strip()

    req.status = RequestStatus.PENDING.value
    req.response_at = None

    db.add(
        Notification(
            user_id=req.professor.user_id,
            title="Idée PFE révisée et resoumise",
            message=f"{student_user.full_name} a mis à jour le projet « {req.project.title} » suite à vos remarques.",
        )
    )
    db.add(
        AuditLog(
            user_id=student_user.id,
            action="SUPERVISION_REQUEST_RESUBMITTED",
            entity_type="SupervisionRequest",
            entity_id=req.id,
            details={"project_id": req.project_id},
        )
    )
    db.commit()
    db.refresh(req)
    return req
