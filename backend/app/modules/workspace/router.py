"""Unified Role-Aware Project Workspace API (Single Source of Truth).

Serves one centralized workspace per project whose permissions and actions dynamically adapt
based on the viewer's exact role in that project:
- STUDENT_MEMBER (project owner or accepted teammate)
- SUPERVISOR (assigned encadrant)
- JURY_MEMBER (assigned president/examiner via OR-Tools)
- ADMIN (department administration / head of department)
"""
from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
import re
from typing import Dict, List, Optional, Tuple
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.domain.enums import ProjectStatus, UserRole
from app.models.entities import (
    AuditLog,
    DefenseResult,
    JuryAssignment,
    Notification,
    Professor,
    Project,
    ProjectDocument,
    ProjectTeam,
    Student,
    TeamMember,
    User,
)
from app.modules.projects.router import _serialize_project
from app.modules.teams.router import student_can_access_project

router = APIRouter(prefix="/projects", tags=["Espace Projet Unifié (Workspace)"])

UPLOAD_ROOT = Path(__file__).resolve().parents[3] / "uploads"
ALLOWED_EXTENSIONS = {".pdf", ".docx", ".doc", ".pptx", ".zip", ".txt", ".md"}
VALID_DOC_TYPES = {"PROPOSAL", "REQUIREMENTS", "DESIGN", "INTERIM_REPORT", "FINAL_REPORT", "CODE_REPO"}
MAX_UPLOAD_BYTES = 15 * 1024 * 1024


class CreateDocumentRequest(BaseModel):
    doc_type: str = Field(
        default="PROPOSAL",
        pattern="^(PROPOSAL|REQUIREMENTS|DESIGN|INTERIM_REPORT|FINAL_REPORT|CODE_REPO)$",
    )
    title: str = Field(min_length=3, max_length=200)
    file_url: str = Field(min_length=4, max_length=400)
    notes: str = Field(default="", max_length=1500)

    @field_validator("file_url")
    @classmethod
    def validate_safe_file_url(cls, v: str) -> str:
        clean = (v or "").strip()
        lower = clean.lower()
        if not (lower.startswith("https://") or lower.startswith("http://") or lower.startswith("/api/v1/")):
            raise ValueError("L'URL du document doit commencer par https:// ou http://.")
        return clean


class ReviewDocumentRequest(BaseModel):
    status: str = Field(pattern="^(APPROVED|REVISION_REQUESTED|FINAL_APPROVED)$")
    supervisor_feedback: str = Field(default="", max_length=1500)


def _resolve_project_access(
    db: Session, user: User, project_id: int
) -> Tuple[Project, str, Dict[str, bool]]:
    proj = (
        db.query(Project)
        .options(
            joinedload(Project.student).joinedload(Student.user),
            joinedload(Project.supervisor).joinedload(Professor.user),
            joinedload(Project.milestones),
        )
        .filter(Project.id == project_id)
        .first()
    )
    if not proj:
        raise HTTPException(status_code=404, detail="Projet introuvable.")

    if user.role == UserRole.ADMIN.value:
        # Strict academic separation: Administration monitors progress & manages defense eligibility
        # in read-only mode — NEVER interferes in student-supervisor deliverables or milestones.
        return (
            proj,
            "ADMIN",
            {
                "can_update_milestones": False,
                "can_review_milestones": False,
                "can_upload_documents": False,
                "can_review_documents": False,
                "can_toggle_defense_eligible": True,
                "can_archive": True,
            },
        )

    if user.role == UserRole.STUDENT.value:
        st = db.query(Student).filter(Student.user_id == user.id).first()
        if not st or not student_can_access_project(db, st.id, proj):
            raise HTTPException(status_code=403, detail="Accès refusé à cet espace projet.")
        return (
            proj,
            "STUDENT_MEMBER",
            {
                "can_update_milestones": True,
                "can_review_milestones": False,
                "can_upload_documents": True,
                "can_review_documents": False,
                "can_toggle_defense_eligible": False,
            },
        )

    if user.role == UserRole.PROFESSOR.value:
        prof = db.query(Professor).filter(Professor.user_id == user.id).first()
        if not prof:
            raise HTTPException(status_code=403, detail="Profil enseignant introuvable.")
        if proj.supervisor_id == prof.id:
            return (
                proj,
                "SUPERVISOR",
                {
                    "can_update_milestones": False,
                    "can_review_milestones": True,
                    "can_upload_documents": False,
                    "can_review_documents": True,
                    "can_toggle_defense_eligible": True,
                },
            )
        is_jury = (
            db.query(JuryAssignment)
            .filter_by(project_id=proj.id, professor_id=prof.id)
            .first()
            is not None
        )
        if is_jury:
            return (
                proj,
                "JURY_MEMBER",
                {
                    "can_update_milestones": False,
                    "can_review_milestones": False,
                    "can_upload_documents": False,
                    "can_review_documents": False,
                    "can_toggle_defense_eligible": False,
                },
            )
        raise HTTPException(
            status_code=403,
            detail="Seuls les membres du projet, l'encadrant, le jury affecté ou l'administration peuvent ouvrir ce Workspace.",
        )

    raise HTTPException(status_code=403, detail="Accès refusé.")


def _compute_lifecycle(
    proj: Project,
    has_defense_schedule: bool,
    defense_result: Optional[DefenseResult],
) -> dict:
    steps = [
        {"key": "SUBMITTED", "label": "Sujet soumis"},
        {"key": "SUPERVISED", "label": "Encadrant affecté"},
        {"key": "IN_PROGRESS", "label": "Réalisation (7 étapes)"},
        {"key": "READY_FOR_DEFENSE", "label": "Autorisé soutenance"},
        {"key": "DEFENSE_SCHEDULED", "label": "Soutenance planifiée"},
        {"key": "DEFENDED", "label": "Soutenu & Évalué"},
        {"key": "COMPLETED", "label": "Archivé" if proj.status == ProjectStatus.ARCHIVED.value else "Note validée"},
    ]

    if proj.status == ProjectStatus.ARCHIVED.value or (defense_result and defense_result.status == "APPROVED"):
        active_idx = 6
    elif proj.status == ProjectStatus.DEFENDED.value or defense_result is not None:
        active_idx = 5
    elif has_defense_schedule:
        active_idx = 4
    elif proj.defense_eligible:
        active_idx = 3
    elif proj.supervisor_id is not None:
        any_progress = any(
            (m.progress_pct or 0) > 0 and m.order_index >= 2 for m in (proj.milestones or [])
        )
        active_idx = 2 if any_progress else 1
    else:
        active_idx = 0

    return {
        "active_index": active_idx,
        "current_key": steps[active_idx]["key"],
        "current_label": steps[active_idx]["label"],
        "steps": [
            {
                "key": s["key"],
                "label": s["label"],
                "state": "completed" if i < active_idx else "current" if i == active_idx else "upcoming",
            }
            for i, s in enumerate(steps)
        ],
    }


def _serialize_defense_schedule(db: Session, proj: Project) -> Optional[dict]:
    assignments = (
        db.query(JuryAssignment)
        .options(
            joinedload(JuryAssignment.professor).joinedload(Professor.user),
            joinedload(JuryAssignment.room),
            joinedload(JuryAssignment.defense_slot),
        )
        .filter(JuryAssignment.project_id == proj.id)
        .all()
    )
    if not assignments:
        return None
    first = assignments[0]
    members = [
        {
            "professor_id": a.professor_id,
            "professor_name": a.professor.user.full_name,
            "academic_grade": a.professor.academic_grade,
            "role": a.role,
        }
        for a in sorted(assignments, key=lambda x: x.role)
    ]
    if proj.supervisor and not any(m["professor_id"] == proj.supervisor_id for m in members):
        members.append(
            {
                "professor_id": proj.supervisor.id,
                "professor_name": proj.supervisor.user.full_name,
                "academic_grade": proj.supervisor.academic_grade,
                "role": "SUPERVISOR",
            }
        )
    return {
        "date": first.defense_slot.date.isoformat(),
        "start_time": first.defense_slot.start_time.strftime("%H:%M"),
        "end_time": first.defense_slot.end_time.strftime("%H:%M"),
        "slot_label": first.defense_slot.label,
        "room_name": first.room.name,
        "room_building": first.room.location,
        "jury_members": members,
    }


def _participant_user_ids(db: Session, proj: Project, exclude_user_id: int) -> List[int]:
    uids: List[int] = []
    if proj.student and proj.student.user_id != exclude_user_id:
        uids.append(proj.student.user_id)
    if proj.team_id is not None:
        for tm in (
            db.query(TeamMember)
            .options(joinedload(TeamMember.student))
            .filter(TeamMember.team_id == proj.team_id)
            .all()
        ):
            if tm.student and tm.student.user_id != exclude_user_id and tm.student.user_id not in uids:
                uids.append(tm.student.user_id)
    if proj.supervisor and proj.supervisor.user_id != exclude_user_id and proj.supervisor.user_id not in uids:
        uids.append(proj.supervisor.user_id)
    return uids


@router.get("/{project_id}/workspace")
def get_project_workspace(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    proj, viewer_role, permissions = _resolve_project_access(db, current_user, project_id)

    # Team members (if linked to a formal group)
    team_info = None
    if proj.team_id is not None:
        team = db.query(ProjectTeam).filter(ProjectTeam.id == proj.team_id).first()
        if team:
            t_members = (
                db.query(TeamMember)
                .options(joinedload(TeamMember.student).joinedload(Student.user))
                .filter(TeamMember.team_id == team.id)
                .order_by(TeamMember.joined_at)
                .all()
            )
            team_info = {
                "id": team.id,
                "name": team.name,
                "max_size": team.max_size,
                "members": [
                    {
                        "student_id": m.student_id,
                        "full_name": m.student.user.full_name,
                        "student_number": m.student.student_number,
                        "specialization": m.student.specialization,
                        "role": m.role,
                    }
                    for m in t_members
                ],
            }

    docs = (
        db.query(ProjectDocument)
        .options(joinedload(ProjectDocument.uploaded_by))
        .filter(ProjectDocument.project_id == proj.id)
        .order_by(ProjectDocument.created_at.desc())
        .all()
    )

    defense_schedule = _serialize_defense_schedule(db, proj)
    defense_result = db.query(DefenseResult).filter_by(project_id=proj.id).first()
    lifecycle = _compute_lifecycle(proj, defense_schedule is not None, defense_result)

    # Evaluation summary respecting governance (students and non-jury supervisors see grade ONLY after APPROVED)
    eval_summary = None
    if defense_result:
        if viewer_role in ("STUDENT_MEMBER", "SUPERVISOR") and defense_result.status != "APPROVED":
            eval_summary = {
                "is_published": False,
                "status_message": "La note finale sera publiée dès validation officielle par le département.",
                "final_score": None,
                "mention": None,
                "organized_feedback": [],
            }
        else:
            eval_summary = {
                "is_published": defense_result.status == "APPROVED",
                "status": defense_result.status,
                "final_score": defense_result.final_score,
                "mention": defense_result.mention,
                "approved_at": defense_result.approved_at.isoformat() if defense_result.approved_at else None,
                "organized_feedback": defense_result.organized_feedback or [],
            }

    serialized_proj = _serialize_project(proj)

    ms_audit_logs = (
        db.query(AuditLog)
        .filter(
            AuditLog.entity_type == "Project",
            AuditLog.entity_id == proj.id,
            AuditLog.action.in_(
                ["MILESTONE_ADDED", "MILESTONE_CUSTOMIZED", "MILESTONE_REORDERED", "MILESTONE_DELETED"]
            ),
        )
        .order_by(AuditLog.created_at.desc())
        .limit(30)
        .all()
    )
    actor_ids = {lg.user_id for lg in ms_audit_logs if lg.user_id is not None}
    actor_names = (
        {u.id: u.full_name for u in db.query(User.id, User.full_name).filter(User.id.in_(actor_ids)).all()}
        if actor_ids
        else {}
    )

    return {
        "viewer_role_in_project": viewer_role,
        "permissions": permissions,
        "lifecycle": lifecycle,
        "progress_metrics": {
            "actual_progress_pct": serialized_proj.get("overall_progress_pct", 0),
            "expected_progress_pct": serialized_proj.get("expected_progress_pct", 0),
            "progress_delta_pct": serialized_proj.get("progress_delta_pct", 0),
            "schedule_pace": serialized_proj.get("schedule_pace", "ON_SCHEDULE"),
        },
        "project": serialized_proj,
        "milestone_modifications": [
            {
                "id": lg.id,
                "action": lg.action,
                "actor_name": actor_names.get(lg.user_id, "Encadrant"),
                "details": lg.details or {},
                "created_at": lg.created_at.isoformat(),
            }
            for lg in ms_audit_logs
        ],
        "team": team_info,
        "documents": [
            {
                "id": d.id,
                "doc_type": d.doc_type,
                "title": d.title,
                "version_number": d.version_number,
                "file_url": d.file_url,
                "is_local_file": bool(d.file_url.startswith("/api/v1/projects/")),
                "notes": d.notes,
                "status": d.status,
                "is_final_approved": d.status == "FINAL_APPROVED",
                "supervisor_feedback": d.supervisor_feedback,
                "uploaded_by_name": d.uploaded_by.full_name,
                "created_at": d.created_at.isoformat(),
                "reviewed_at": d.reviewed_at.isoformat() if d.reviewed_at else None,
            }
            for d in docs
        ],
        "defense_schedule": defense_schedule,
        "evaluation_summary": eval_summary,
    }


@router.post("/{project_id}/documents", status_code=201)
def upload_project_document(
    project_id: int,
    payload: CreateDocumentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    proj, _role, perms = _resolve_project_access(db, current_user, project_id)
    if not perms["can_upload_documents"]:
        raise HTTPException(status_code=403, detail="Seuls les membres étudiants du projet peuvent déposer un livrable.")

    max_v = (
        db.query(func.max(ProjectDocument.version_number))
        .filter(ProjectDocument.project_id == proj.id, ProjectDocument.doc_type == payload.doc_type)
        .scalar()
        or 0
    )
    doc = ProjectDocument(
        project_id=proj.id,
        uploaded_by_user_id=current_user.id,
        doc_type=payload.doc_type,
        title=payload.title.strip(),
        version_number=max_v + 1,
        file_url=payload.file_url.strip(),
        notes=payload.notes.strip(),
        status="SUBMITTED",
    )
    db.add(doc)
    db.flush()

    if proj.supervisor:
        db.add(
            Notification(
                user_id=proj.supervisor.user_id,
                title=f"Nouveau livrable déposé (v{doc.version_number})",
                message=f"{current_user.full_name} a déposé « {doc.title} » (v{doc.version_number}) sur le projet « {proj.title} ».",
            )
        )
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="PROJECT_DOCUMENT_UPLOADED",
            entity_type="ProjectDocument",
            entity_id=doc.id,
            details={"project_id": proj.id, "doc_type": doc.doc_type, "version": doc.version_number},
        )
    )
    db.commit()
    return {"id": doc.id, "version_number": doc.version_number, "status": doc.status}


@router.post("/{project_id}/documents/upload", status_code=201)
def upload_project_document_file(
    project_id: int,
    doc_type: str = Form(default="PROPOSAL"),
    title: str = Form(...),
    notes: str = Form(default=""),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    """Offline local deliverable upload (PDF, DOCX, ZIP...) stored cleanly inside backend/uploads/."""
    proj, _role, perms = _resolve_project_access(db, current_user, project_id)
    if not perms["can_upload_documents"]:
        raise HTTPException(
            status_code=403,
            detail="Seuls les membres étudiants du projet peuvent déposer un fichier.",
        )

    clean_type = doc_type.strip().upper()
    if clean_type not in VALID_DOC_TYPES:
        raise HTTPException(status_code=400, detail="Type de document invalide.")
    if len(title.strip()) < 3:
        raise HTTPException(status_code=400, detail="Le titre du document doit contenir au moins 3 caractères.")

    orig_name = Path(file.filename or "document.pdf").name
    ext = Path(orig_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Format non autorisé ({ext or 'inconnu'}). Formats acceptés : {', '.join(sorted(ALLOWED_EXTENSIONS))}",
        )

    chunks: List[bytes] = []
    total_bytes = 0
    while True:
        chunk = file.file.read(65536)
        if not chunk:
            break
        total_bytes += len(chunk)
        if total_bytes > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="Fichier trop volumineux (maximum 15 Mo).")
        chunks.append(chunk)
    content = b"".join(chunks)
    if not content:
        raise HTTPException(status_code=400, detail="Le fichier téléversé est vide.")

    max_v = (
        db.query(func.max(ProjectDocument.version_number))
        .filter(ProjectDocument.project_id == proj.id, ProjectDocument.doc_type == clean_type)
        .scalar()
        or 0
    )
    next_v = max_v + 1

    doc = ProjectDocument(
        project_id=proj.id,
        uploaded_by_user_id=current_user.id,
        doc_type=clean_type,
        title=title.strip()[:200],
        version_number=next_v,
        file_url="pending-local",
        notes=notes.strip()[:1500],
        status="SUBMITTED",
    )
    db.add(doc)
    db.flush()

    safe_stem = re.sub(r"[^A-Za-z0-9._-]+", "_", Path(orig_name).stem).strip("._") or "livrable"
    proj_dir = UPLOAD_ROOT / f"project_{proj.id}"
    proj_dir.mkdir(parents=True, exist_ok=True)
    disk_name = f"doc_{doc.id}_v{next_v}_{uuid.uuid4().hex[:6]}_{safe_stem[:60]}{ext}"
    target_path = proj_dir / disk_name
    target_path.write_bytes(content)

    doc.file_url = f"/api/v1/projects/{proj.id}/documents/{doc.id}/download"
    if proj.supervisor:
        db.add(
            Notification(
                user_id=proj.supervisor.user_id,
                title=f"Nouveau fichier PFE déposé (v{doc.version_number})",
                message=f"{current_user.full_name} a téléversé « {doc.title} » (v{doc.version_number}, {orig_name}) sur « {proj.title} ».",
            )
        )
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="PROJECT_DOCUMENT_FILE_UPLOADED",
            entity_type="ProjectDocument",
            entity_id=doc.id,
            details={"project_id": proj.id, "doc_type": clean_type, "version": next_v, "filename": orig_name},
        )
    )
    db.commit()
    return {
        "id": doc.id,
        "version_number": doc.version_number,
        "status": doc.status,
        "file_url": doc.file_url,
        "filename": orig_name,
    }


@router.get("/{project_id}/documents/{doc_id}/download")
def download_project_document_file(
    project_id: int,
    doc_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> FileResponse:
    """Authorized download of a locally uploaded deliverable for teammates, supervisor, jury, or admin."""
    proj, _role, _perms = _resolve_project_access(db, current_user, project_id)
    doc = (
        db.query(ProjectDocument)
        .filter(ProjectDocument.id == doc_id, ProjectDocument.project_id == proj.id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Document introuvable.")

    proj_dir = UPLOAD_ROOT / f"project_{proj.id}"
    matches = sorted(proj_dir.glob(f"doc_{doc.id}_*")) if proj_dir.exists() else []
    if not matches:
        raise HTTPException(status_code=404, detail="Fichier local introuvable sur le serveur.")

    file_path = matches[0]
    clean_dl_name = re.sub(r"^doc_\d+_v\d+_[a-f0-9]+_", f"v{doc.version_number}_", file_path.name)
    return FileResponse(path=str(file_path), filename=clean_dl_name)


@router.patch("/{project_id}/documents/{doc_id}/review")
def review_project_document(
    project_id: int,
    doc_id: int,
    payload: ReviewDocumentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    proj, _role, perms = _resolve_project_access(db, current_user, project_id)
    if not perms["can_review_documents"]:
        raise HTTPException(status_code=403, detail="Seul l'encadrant ou l'administration peut évaluer ce livrable.")

    doc = (
        db.query(ProjectDocument)
        .filter(ProjectDocument.id == doc_id, ProjectDocument.project_id == proj.id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Document introuvable.")

    if payload.status == "FINAL_APPROVED":
        # Demote any previously marked final version of the same document type back to APPROVED
        prev_finals = (
            db.query(ProjectDocument)
            .filter(
                ProjectDocument.project_id == proj.id,
                ProjectDocument.doc_type == doc.doc_type,
                ProjectDocument.status == "FINAL_APPROVED",
                ProjectDocument.id != doc.id,
            )
            .all()
        )
        for pf in prev_finals:
            pf.status = "APPROVED"

    doc.status = payload.status
    doc.supervisor_feedback = payload.supervisor_feedback.strip() or None
    doc.reviewed_at = datetime.now(timezone.utc)

    status_human = (
        "Version Finale Officiellement Validée"
        if doc.status == "FINAL_APPROVED"
        else "Approuvé"
        if doc.status == "APPROVED"
        else "Révision demandée"
    )
    for uid in _participant_user_ids(db, proj, exclude_user_id=current_user.id):
        db.add(
            Notification(
                user_id=uid,
                title="Version finale validée" if doc.status == "FINAL_APPROVED" else "Revue d'un livrable PFE",
                message=f"{current_user.full_name} a marqué « {doc.title} » (v{doc.version_number}) comme : {status_human}.",
            )
        )
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="DOCUMENT_MARKED_FINAL" if doc.status == "FINAL_APPROVED" else "DOCUMENT_REVIEWED",
            entity_type="ProjectDocument",
            entity_id=doc.id,
            details={"project_id": proj.id, "doc_type": doc.doc_type, "version": doc.version_number, "status": doc.status},
        )
    )
    db.commit()
    return {
        "id": doc.id,
        "status": doc.status,
        "is_final_approved": doc.status == "FINAL_APPROVED",
        "supervisor_feedback": doc.supervisor_feedback,
    }


@router.post("/{project_id}/archive")
def archive_project(
    project_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Officially archive a defended PFE project & preserve its final documents for departmental records."""
    proj = (
        db.query(Project)
        .options(
            joinedload(Project.student).joinedload(Student.user),
            joinedload(Project.supervisor).joinedload(Professor.user),
        )
        .filter(Project.id == project_id)
        .first()
    )
    if not proj:
        raise HTTPException(status_code=404, detail="Projet introuvable.")
    if proj.status == ProjectStatus.ARCHIVED.value:
        return {"id": proj.id, "status": proj.status, "message": "Projet déjà archivé."}

    proj.status = ProjectStatus.ARCHIVED.value
    for uid in _participant_user_ids(db, proj, exclude_user_id=admin.id):
        db.add(
            Notification(
                user_id=uid,
                title="Projet PFE archivé officiellement",
                message=f"Le projet « {proj.title} » et ses livrables finaux ont été archivés par le département.",
            )
        )
    db.add(
        AuditLog(
            user_id=admin.id,
            action="PROJECT_ARCHIVED",
            entity_type="Project",
            entity_id=proj.id,
            details={"title": proj.title},
        )
    )
    db.commit()
    return {"id": proj.id, "status": proj.status}
