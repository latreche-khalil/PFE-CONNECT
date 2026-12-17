"""Global Student-Supervisor Allocation module (OR-Tools CP-SAT preview + explicit admin confirmation)."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import update
from sqlalchemy.orm import Session, joinedload

from app.ai.matcher import ProjectMatchInput
from app.core.database import get_db
from app.core.security import require_roles
from app.domain.enums import JobStatus, ProjectStatus, RequestStatus, UserRole
from app.models.entities import (
    AuditLog,
    DepartmentMatchingConfig,
    Notification,
    OptimizationJob,
    Professor,
    Project,
    Student,
    SupervisionRequest,
    User,
)
from app.modules.supervisor_matching.service import (
    get_matching_weights,
    load_professor_candidates,
    matcher,
    recommend_for_project,
)
from app.optimization_engine.allocation_solver import GlobalSupervisorAllocator
from app.optimization_engine.models import AllocationProfessorInput, AllocationProjectInput

router = APIRouter(prefix="/optimization", tags=["Optimisation Allocation Globale"])
allocator = GlobalSupervisorAllocator()


class AllocationDecisionItem(BaseModel):
    project_id: int
    professor_id: int


class ConfirmAllocationRequest(BaseModel):
    assignments: List[AllocationDecisionItem]


@router.post("/global-allocation/preview")
def preview_global_allocation(
    time_limit_seconds: int = 10,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Compute a department-wide student-supervisor allocation preview WITHOUT modifying confirmed supervisions."""
    db_projects = (
        db.query(Project)
        .options(
            joinedload(Project.student).joinedload(Student.user),
            joinedload(Project.supervision_requests),
            joinedload(Project.skills_rel),
            joinedload(Project.research_interests_rel),
            joinedload(Project.domain_rel),
        )
        .filter(~Project.status.in_([ProjectStatus.ARCHIVED.value, ProjectStatus.DEFENDED.value]))
        .all()
    )
    db_profs = (
        db.query(Professor)
        .join(User, Professor.user_id == User.id)
        .options(joinedload(Professor.user))
        .filter(User.is_active.is_(True))
        .all()
    )

    prof_interests_map = {p.id: [] for p in db_profs}

    alloc_projects = [
        AllocationProjectInput(
            project_id=p.id,
            title=p.title,
            student_name=p.student.user.full_name if p.student and p.student.user else "",
            domain=p.domain,
            confirmed_supervisor_id=p.supervisor_id,
            preferred_professor_ids=[
                r.professor_id
                for r in p.supervision_requests
                if r.status == RequestStatus.PENDING.value
            ],
        )
        for p in db_projects
    ]

    alloc_profs = [
        AllocationProfessorInput(
            professor_id=p.id,
            full_name=p.user.full_name,
            maximum_supervision_capacity=p.maximum_supervision_capacity,
            current_confirmed_count=p.current_supervision_count,
            availability=p.availability,
            preferred_project_ids=prof_interests_map.get(p.id, []),
        )
        for p in db_profs
    ]

    # Compute compatibility AND department-respecting allowed pairs via recommend_for_project()
    # so cross-department policies, cross_department_penalty, M:N taxonomies, and DB concept bridges are honored!
    compat_matrix = {}
    allowed_pairs = set()
    for p in db_projects:
        if p.supervisor_id is not None:
            continue
        rec = recommend_for_project(db, p, include_ineligible=False)
        for item in rec["recommendations"]:
            pair = (p.id, item["professor_id"])
            compat_matrix[pair] = float(item["overall_score"])
            allowed_pairs.add(pair)

    result = allocator.solve(
        projects=alloc_projects,
        professors=alloc_profs,
        compatibility_scores=compat_matrix,
        time_limit_seconds=time_limit_seconds,
        allowed_pairs=allowed_pairs,
    )

    job = OptimizationJob(
        job_type="GLOBAL_SUPERVISOR_ALLOCATION",
        status=JobStatus.COMPLETED.value,
        triggered_by_user_id=admin.id,
        output_reference=result,
        execution_time=result.get("execution_time_seconds"),
        completed_at=datetime.now(timezone.utc),
    )
    db.add(job)
    db.commit()
    result["job_id"] = job.id
    return result


@router.post("/global-allocation/confirm")
def confirm_global_allocation(
    payload: ConfirmAllocationRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Confirm admin-approved allocation suggestions without ever overriding existing confirmed supervisions."""
    confirmed = []
    skipped = []
    now = datetime.now(timezone.utc)

    for item in payload.assignments:
        proj = (
            db.query(Project)
            .options(joinedload(Project.student).joinedload(Student.user))
            .filter(Project.id == item.project_id)
            .first()
        )
        prof = (
            db.query(Professor)
            .options(joinedload(Professor.user))
            .filter(Professor.id == item.professor_id)
            .first()
        )
        if not proj or not prof:
            skipped.append({"project_id": item.project_id, "reason": "Projet ou enseignant introuvable."})
            continue
        if not prof.user or not prof.user.is_active:
            skipped.append({"project_id": item.project_id, "reason": "Compte enseignant désactivé."})
            continue
        if not prof.availability:
            skipped.append({"project_id": item.project_id, "reason": f"{prof.user.full_name} est actuellement indisponible."})
            continue
        if proj.supervisor_id is not None:
            skipped.append({"project_id": item.project_id, "reason": "Encadrement déjà confirmé (préservé)."})
            continue

        proj_dept_id = proj.department_id or (proj.student.department_id if proj.student else None)
        if proj_dept_id is not None and prof.department_id != proj_dept_id:
            dmc = db.query(DepartmentMatchingConfig).filter_by(department_id=proj_dept_id).first()
            if dmc and not dmc.allow_cross_department_supervisors:
                skipped.append({"project_id": item.project_id, "reason": "Encadrement inter-département désactivé pour ce département."})
                continue

        # Atomically claim supervisor_id ONLY if still NULL (prevents race with concurrent acceptance)
        proj_upd = db.execute(
            update(Project)
            .where(
                Project.id == proj.id,
                Project.supervisor_id.is_(None),
            )
            .values(
                supervisor_id=prof.id,
                status=ProjectStatus.SUPERVISED.value,
            )
        )
        if proj_upd.rowcount != 1:
            skipped.append({"project_id": item.project_id, "reason": "Encadrement déjà confirmé (préservé)."})
            continue

        cap_upd = db.execute(
            update(Professor)
            .where(
                Professor.id == prof.id,
                Professor.availability.is_(True),
                Professor.current_supervision_count < Professor.maximum_supervision_capacity,
            )
            .values(current_supervision_count=Professor.current_supervision_count + 1)
        )
        if cap_upd.rowcount != 1:
            # Revert project supervisor claim if professor capacity became full concurrently
            db.execute(
                update(Project)
                .where(Project.id == proj.id, Project.supervisor_id == prof.id)
                .values(supervisor_id=None, status=ProjectStatus.SUBMITTED.value)
            )
            skipped.append({"project_id": item.project_id, "reason": f"Capacité maximale atteinte ou indisponibilité pour {prof.user.full_name}."})
            continue

        # Cancel competing pending or revision-requested requests on the same project
        db.execute(
            update(SupervisionRequest)
            .where(
                SupervisionRequest.project_id == proj.id,
                SupervisionRequest.status.in_(
                    [RequestStatus.PENDING.value, RequestStatus.REVISION_REQUESTED.value]
                ),
            )
            .values(
                status=RequestStatus.CANCELLED.value,
                professor_response_note="Annulée automatiquement suite à l'affectation globale validée.",
                response_at=now,
            )
        )
        db.add(
            SupervisionRequest(
                project_id=proj.id,
                professor_id=prof.id,
                status=RequestStatus.ACCEPTED.value,
                message="Affectation globale optimisée validée par l'administration.",
                professor_response_note="Confirmation administrative.",
                response_at=now,
            )
        )
        db.add(
            Notification(
                user_id=proj.student.user_id,
                title="Encadrant affecté à votre projet PFE",
                message=f"{prof.user.full_name} a été affecté comme encadrant de « {proj.title} ».",
            )
        )
        db.add(
            Notification(
                user_id=prof.user_id,
                title="Nouveau projet affecté",
                message=f"Le projet « {proj.title} » ({proj.student.user.full_name}) vous a été affecté.",
            )
        )
        confirmed.append({"project_id": proj.id, "professor_id": prof.id})

    db.add(
        AuditLog(
            user_id=admin.id,
            action="GLOBAL_ALLOCATION_CONFIRMED",
            entity_type="Optimization",
            details={"confirmed_count": len(confirmed), "skipped_count": len(skipped)},
        )
    )
    db.commit()
    return {"confirmed_count": len(confirmed), "confirmed": confirmed, "skipped": skipped}
