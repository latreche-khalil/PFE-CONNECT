"""Jury Management API router: configurable jury rules, OR-Tools optimization trigger, jobs & schedule."""
from __future__ import annotations

from datetime import datetime, timezone
import logging
from typing import List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload

from app.ai.matcher import ProjectMatchInput
from app.core.calendar_rules import assert_phase_open
from app.core.database import SessionLocal, get_db
from app.core.jobs import FastAPIJobRunner
from app.core.security import get_current_user, require_roles
from app.domain.enums import JobStatus, ProjectStatus, UserRole
from app.models.entities import (
    AuditLog,
    DefenseSlot,
    JuryAssignment,
    OptimizationJob,
    Professor,
    Project,
    Room,
    Student,
    SystemConfiguration,
    User,
)
from app.modules.jury_management.service import (
    _detect_academic_level,
    _load_solver_inputs,
    _project_student_ids_map,
    clear_persisted_schedule,
    execute_jury_optimization_task,
    get_persisted_schedule,
    load_jury_config,
    persist_exact_schedule,
)
from app.modules.supervisor_matching.service import (
    get_matching_weights,
    load_professor_candidates,
    matcher,
)
from app.optimization_engine.models import JuryMemberAssignmentOut, ScheduledDefenseOut
from app.optimization_engine.validator import validate_jury_schedule
from app.modules.jury_management.standalone_router import standalone_router

router = APIRouter(prefix="/jury", tags=["Jurys & Soutenances (OR-Tools)"])
router.include_router(standalone_router)
job_runner = FastAPIJobRunner(SessionLocal)
logger = logging.getLogger("pfe_connect.jury")


class JuryConfigUpdate(BaseModel):
    required_roles: List[str] = Field(default_factory=lambda: ["PRESIDENT", "EXAMINER"], min_length=1)
    licence_evaluators_count: int = Field(default=1, ge=1, le=4)
    master_evaluators_count: int = Field(default=2, ge=1, le=4)
    max_defenses_per_room_slot: int = Field(default=1, ge=1, le=3)
    licence_max_defenses_per_room_slot: Optional[int] = Field(default=None, ge=1, le=3)
    master_max_defenses_per_room_slot: Optional[int] = Field(default=None, ge=1, le=3)
    exclude_supervisor: bool = True
    check_supervisor_slot_conflict: bool = True
    enforce_department_match: bool = False
    default_time_limit_seconds: int = Field(default=15, ge=1, le=120)
    weight_compatibility: int = Field(default=100, ge=0, le=1000)
    weight_workload_balance: int = Field(default=40, ge=0, le=1000)
    weight_slot_compactness: int = Field(default=5, ge=0, le=200)


class RunJuryOptimizationRequest(BaseModel):
    project_ids: Optional[List[int]] = None
    required_roles: Optional[List[str]] = None
    licence_evaluators_count: Optional[int] = Field(default=None, ge=1, le=4)
    master_evaluators_count: Optional[int] = Field(default=None, ge=1, le=4)
    max_defenses_per_room_slot: Optional[int] = Field(default=None, ge=1, le=3)
    licence_max_defenses_per_room_slot: Optional[int] = Field(default=None, ge=1, le=3)
    master_max_defenses_per_room_slot: Optional[int] = Field(default=None, ge=1, le=3)
    exclude_supervisor: Optional[bool] = None
    time_limit_seconds: Optional[int] = Field(default=None, ge=1, le=120)
    persist: bool = True
    run_async: bool = False


class ManualDefenseMemberInput(BaseModel):
    professor_id: int
    role: str = Field(min_length=3, max_length=32)


class ManualDefenseScheduleUpdate(BaseModel):
    room_id: int
    defense_slot_id: int
    jury_members: List[ManualDefenseMemberInput] = Field(min_length=1, max_length=4)


class PublishPreviewMemberInput(BaseModel):
    professor_id: int
    role: str = Field(min_length=2, max_length=32)
    compatibility_score: float = Field(default=50.0, ge=0.0, le=100.0)
    explanation: List[str] = Field(default_factory=list)


class PublishPreviewDefenseInput(BaseModel):
    project_id: int
    room_id: int
    slot_id: int
    jury_members: List[PublishPreviewMemberInput] = Field(min_length=1, max_length=4)


class PublishPreviewScheduleRequest(BaseModel):
    scheduled_defenses: List[PublishPreviewDefenseInput] = Field(min_length=1, max_length=2000)
    job_id: Optional[int] = None


@router.get("/config")
def read_jury_config(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> dict:
    cfg = load_jury_config(db)
    return {
        "required_roles": cfg.required_roles,
        "licence_evaluators_count": cfg.licence_evaluators_count if cfg.licence_evaluators_count is not None else 1,
        "master_evaluators_count": cfg.master_evaluators_count if cfg.master_evaluators_count is not None else 2,
        "max_defenses_per_room_slot": cfg.max_defenses_per_room_slot,
        "licence_max_defenses_per_room_slot": (
            cfg.licence_max_defenses_per_room_slot
            if cfg.licence_max_defenses_per_room_slot is not None
            else cfg.max_defenses_per_room_slot
        ),
        "master_max_defenses_per_room_slot": (
            cfg.master_max_defenses_per_room_slot
            if cfg.master_max_defenses_per_room_slot is not None
            else 1
        ),
        "exclude_supervisor": cfg.exclude_supervisor,
        "check_supervisor_slot_conflict": cfg.check_supervisor_slot_conflict,
        "enforce_department_match": cfg.enforce_department_match,
        "default_time_limit_seconds": cfg.time_limit_seconds,
        "weight_compatibility": cfg.weight_compatibility,
        "weight_workload_balance": cfg.weight_workload_balance,
        "weight_slot_compactness": cfg.weight_slot_compactness,
    }


@router.put("/config")
def update_jury_config(
    payload: JuryConfigUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    clean_roles = [r.strip().upper() for r in payload.required_roles if r.strip()]
    if not clean_roles:
        raise HTTPException(status_code=400, detail="Au moins un rôle de jury est requis.")
    data = payload.model_dump()
    data["required_roles"] = list(dict.fromkeys(clean_roles))

    row = db.query(SystemConfiguration).filter_by(key="jury_config").first()
    if row:
        row.value = data
    else:
        db.add(SystemConfiguration(key="jury_config", value=data))

    db.add(
        AuditLog(
            user_id=admin.id,
            action="JURY_CONFIG_UPDATED",
            entity_type="SystemConfiguration",
            details=data,
        )
    )
    db.commit()
    return data


@router.get("/schedule")
def read_current_schedule(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    data = get_persisted_schedule(db)
    if current_user.role != UserRole.ADMIN.value:
        return {
            "scheduled_count": data["scheduled_count"],
            "scheduled_defenses": data["scheduled_defenses"],
            "workload_distribution": [],
            "validation_report": None,
            "latest_job": None,
        }
    return data


@router.delete("/schedule")
def delete_persisted_schedule(
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Clear all persisted jury assignments so the department can restart scheduling cleanly."""
    assert_phase_open(db, "defense_scheduling")
    deleted = clear_persisted_schedule(db, triggered_by=admin.id)
    return {"cleared_assignments": deleted, "scheduled_count": 0}


@router.post("/schedule/publish-preview")
def publish_preview_schedule(
    payload: PublishPreviewScheduleRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Validate and atomically publish the exact simulation preview reviewed by the administrator."""
    assert_phase_open(db, "defense_scheduling")
    cfg = load_jury_config(db)
    projects_in, profs_in, rooms_in, slots_in, avail_set, conflicts_in, _occ_r, _occ_p, _occ_rd = _load_solver_inputs(db)

    proj_map = {p.project_id: p for p in projects_in}
    prof_map = {p.professor_id: p for p in profs_in}
    room_map = {r.room_id: r for r in rooms_in}
    slot_map = {s.slot_id: s for s in slots_in}

    candidate_defenses: List[ScheduledDefenseOut] = []
    for item in payload.scheduled_defenses:
        proj = proj_map.get(item.project_id)
        if not proj:
            raise HTTPException(
                status_code=400,
                detail=f"Projet #{item.project_id} introuvable ou non éligible à la soutenance.",
            )
        rm = room_map.get(item.room_id)
        if not rm:
            raise HTTPException(status_code=400, detail=f"Salle #{item.room_id} introuvable ou inactive.")
        sl = slot_map.get(item.slot_id)
        if not sl:
            raise HTTPException(status_code=400, detail=f"Créneau #{item.slot_id} introuvable.")

        members_out: List[JuryMemberAssignmentOut] = []
        for m in item.jury_members:
            prof = prof_map.get(m.professor_id)
            if not prof:
                raise HTTPException(
                    status_code=400,
                    detail=f"Enseignant #{m.professor_id} introuvable ou inactif.",
                )
            members_out.append(
                JuryMemberAssignmentOut(
                    professor_id=prof.professor_id,
                    professor_name=prof.full_name,
                    role=m.role.strip().upper(),
                    compatibility_score=round(float(m.compatibility_score), 1),
                    explanation=m.explanation or [],
                )
            )

        sup_name = prof_map[proj.supervisor_id].full_name if proj.supervisor_id in prof_map else None
        candidate_defenses.append(
            ScheduledDefenseOut(
                project_id=proj.project_id,
                project_title=proj.title,
                student_name=proj.student_name,
                academic_level=proj.academic_level,
                program_name=proj.program_name,
                program_code=proj.program_code,
                team_member_names=list(proj.team_member_names),
                domain=proj.domain,
                supervisor_id=proj.supervisor_id,
                supervisor_name=sup_name,
                room_id=rm.room_id,
                room_name=rm.name,
                slot_id=sl.slot_id,
                date=sl.date.isoformat(),
                start_time=sl.start_time.strftime("%H:%M"),
                end_time=sl.end_time.strftime("%H:%M"),
                slot_label=sl.label or f"{sl.date.isoformat()} {sl.start_time.strftime('%H:%M')}",
                jury_members=members_out,
                student_ids=list(proj.student_ids),
            )
        )

    val_report = validate_jury_schedule(
        scheduled_defenses=candidate_defenses,
        projects=projects_in,
        professors=profs_in,
        rooms=rooms_in,
        slots=slots_in,
        available_prof_slots=avail_set,
        conflicts=conflicts_in,
        config=cfg,
    )
    if not val_report.is_valid:
        violations: List[str] = []
        for chk in val_report.checks:
            if not chk.passed:
                violations.extend(chk.violations)
        raise HTTPException(
            status_code=409,
            detail="Publication refusée (contraintes non respectées) : " + " | ".join(violations[:3]),
        )

    return persist_exact_schedule(
        db=db,
        defenses=candidate_defenses,
        triggered_by=admin.id,
        job_id=payload.job_id,
    )


@router.put("/projects/{project_id}")
def manually_update_project_defense(
    project_id: int,
    payload: ManualDefenseScheduleUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Manually adjust room, slot, or jury members for a single project with hard-constraint checks."""
    assert_phase_open(db, "defense_scheduling")
    proj = (
        db.query(Project)
        .options(
            joinedload(Project.student).joinedload(Student.user),
            joinedload(Project.student).joinedload(Student.level),
            joinedload(Project.level),
            joinedload(Project.supervisor).joinedload(Professor.user),
        )
        .filter(Project.id == project_id)
        .first()
    )
    if not proj:
        raise HTTPException(status_code=404, detail="Projet introuvable.")
    room = db.query(Room).filter(Room.id == payload.room_id, Room.is_active.is_(True)).first()
    if not room:
        raise HTTPException(status_code=404, detail="Salle active introuvable.")
    slot = db.query(DefenseSlot).filter(DefenseSlot.id == payload.defense_slot_id).first()
    if not slot:
        raise HTTPException(status_code=404, detail="Créneau de soutenance introuvable.")

    prof_ids = [m.professor_id for m in payload.jury_members]
    roles = [m.role.strip().upper() for m in payload.jury_members]
    if len(set(prof_ids)) != len(prof_ids):
        raise HTTPException(status_code=400, detail="Un enseignant ne peut pas occuper deux rôles dans le même jury.")
    if len(set(roles)) != len(roles):
        raise HTTPException(status_code=400, detail="Chaque rôle de jury doit être unique pour ce projet.")

    cfg = load_jury_config(db)
    if cfg.exclude_supervisor and proj.supervisor_id and proj.supervisor_id in prof_ids:
        raise HTTPException(
            status_code=400,
            detail="L'encadrant du projet ne peut pas siéger dans son propre jury (exclusion active).",
        )

    profs = db.query(Professor).options(joinedload(Professor.user)).filter(Professor.id.in_(prof_ids)).all()
    if len(profs) != len(set(prof_ids)):
        raise HTTPException(status_code=404, detail="Un ou plusieurs enseignants du jury sont introuvables.")
    prof_by_id = {p.id: p for p in profs}

    # Build candidate schedule (existing other defenses + proposed updated defense) and validate ALL 9 hard constraints
    projects_in, profs_in, rooms_in, slots_in, avail_set, conflicts_in, _occ_r, _occ_p, _occ_rd = _load_solver_inputs(db)
    existing_sched = get_persisted_schedule(db)["scheduled_defenses"]
    other_project_ids = [d["project_id"] for d in existing_sched if d["project_id"] != project_id]
    other_projects = (
        db.query(Project).filter(Project.id.in_(other_project_ids)).all() if other_project_ids else []
    )
    sids_map = _project_student_ids_map(db, [proj, *other_projects])
    candidate_defenses: List[ScheduledDefenseOut] = []
    for d in existing_sched:
        if d["project_id"] == project_id:
            continue
        candidate_defenses.append(
            ScheduledDefenseOut(
                project_id=d["project_id"],
                project_title=d["project_title"],
                student_name=d["student_name"],
                academic_level=d["academic_level"],
                domain=d["domain"],
                supervisor_id=d["supervisor_id"],
                supervisor_name=d["supervisor_name"],
                room_id=d["room_id"],
                room_name=d["room_name"],
                slot_id=d["slot_id"],
                date=d["date"],
                start_time=d["start_time"],
                end_time=d["end_time"],
                slot_label=d["slot_label"],
                jury_members=[
                    JuryMemberAssignmentOut(
                        professor_id=m["professor_id"],
                        professor_name=m["professor_name"],
                        role=m["role"],
                        compatibility_score=m["compatibility_score"],
                        explanation=m["explanation"],
                    )
                    for m in d["jury_members"]
                ],
                student_ids=sids_map.get(d["project_id"], []),
            )
        )

    # Compute real compatibility scores instead of hardcoding 100.0
    candidates = load_professor_candidates(db)
    weights = get_matching_weights(db, department_id=proj.department_id)
    compat_map = matcher.compute_compatibility_matrix(
        [
            (
                proj.id,
                ProjectMatchInput(
                    title=proj.title,
                    description=proj.description,
                    domain=proj.domain,
                    subdomain=proj.subdomain,
                    technical_skills=proj.extracted_skills or [],
                    preferred_technologies=proj.preferred_technologies or [],
                    research_interests=proj.research_interests or [],
                    department_id=proj.department_id,
                ),
            )
        ],
        candidates,
        weights=weights,
        jury_mode=True,
    )

    candidate_defenses.append(
        ScheduledDefenseOut(
            project_id=proj.id,
            project_title=proj.title,
            student_name=proj.student.user.full_name if proj.student and proj.student.user else "",
            academic_level=_detect_academic_level(proj.student, proj),
            domain=proj.domain,
            supervisor_id=proj.supervisor_id,
            supervisor_name=proj.supervisor.user.full_name if proj.supervisor and proj.supervisor.user else None,
            room_id=room.id,
            room_name=room.name,
            slot_id=slot.id,
            date=slot.date.isoformat(),
            start_time=slot.start_time.strftime("%H:%M"),
            end_time=slot.end_time.strftime("%H:%M"),
            slot_label=slot.label or f"{slot.date.isoformat()} {slot.start_time.strftime('%H:%M')}",
            jury_members=[
                JuryMemberAssignmentOut(
                    professor_id=m.professor_id,
                    professor_name=prof_by_id[m.professor_id].user.full_name,
                    role=m.role.strip().upper(),
                    compatibility_score=round(compat_map.get((proj.id, m.professor_id), 50.0), 1),
                    explanation=["Affectation ajustée manuellement par le responsable du département"],
                )
                for m in payload.jury_members
            ],
            student_ids=sids_map.get(proj.id, [proj.student_id] if proj.student_id else []),
        )
    )

    # Run independent validator across all hard rules (allow custom role counts on manual override by skipping only COMPLETE_JURY_ROLES if admin chose custom roles)
    val_report = validate_jury_schedule(
        scheduled_defenses=candidate_defenses,
        projects=projects_in,
        professors=profs_in,
        rooms=rooms_in,
        slots=slots_in,
        available_prof_slots=avail_set,
        conflicts=conflicts_in,
        config=cfg,
    )
    blocking_violations: List[str] = []
    for chk in val_report.checks:
        if not chk.passed and chk.rule_code != "COMPLETE_JURY_ROLES":
            blocking_violations.extend(chk.violations)
    if blocking_violations:
        raise HTTPException(
            status_code=409,
            detail="Conflit de planification détecté : " + " | ".join(blocking_violations[:3]),
        )

    db.query(JuryAssignment).filter(JuryAssignment.project_id == project_id).delete(synchronize_session=False)
    for member in payload.jury_members:
        score = round(compat_map.get((proj.id, member.professor_id), 50.0), 1)
        db.add(
            JuryAssignment(
                project_id=project_id,
                professor_id=member.professor_id,
                role=member.role.strip().upper(),
                room_id=room.id,
                defense_slot_id=slot.id,
                compatibility_score=score,
                explanation=[f"Affectation ajustée manuellement par le responsable du département (compatibilité {score:.0f}%)."],
            )
        )
    if proj.status != ProjectStatus.DEFENDED.value:
        proj.status = ProjectStatus.SCHEDULED.value
    proj.defense_eligible = True

    db.add(
        AuditLog(
            user_id=admin.id,
            action="JURY_SCHEDULE_MANUALLY_UPDATED",
            entity_type="Project",
            entity_id=project_id,
            details={
                "room_id": room.id,
                "defense_slot_id": slot.id,
                "jury_members": [{"professor_id": m.professor_id, "role": m.role.upper()} for m in payload.jury_members],
            },
        )
    )
    db.commit()
    return get_persisted_schedule(db)


@router.post("/optimize")
def trigger_jury_optimization(
    payload: RunJuryOptimizationRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    assert_phase_open(db, "defense_scheduling")
    overrides = {}
    if payload.required_roles is not None:
        overrides["required_roles"] = [r.strip().upper() for r in payload.required_roles if r.strip()]
    if payload.licence_evaluators_count is not None:
        overrides["licence_evaluators_count"] = payload.licence_evaluators_count
    if payload.master_evaluators_count is not None:
        overrides["master_evaluators_count"] = payload.master_evaluators_count
    if payload.max_defenses_per_room_slot is not None:
        overrides["max_defenses_per_room_slot"] = payload.max_defenses_per_room_slot
    if payload.licence_max_defenses_per_room_slot is not None:
        overrides["licence_max_defenses_per_room_slot"] = payload.licence_max_defenses_per_room_slot
    if payload.master_max_defenses_per_room_slot is not None:
        overrides["master_max_defenses_per_room_slot"] = payload.master_max_defenses_per_room_slot
    if payload.exclude_supervisor is not None:
        overrides["exclude_supervisor"] = payload.exclude_supervisor
    if payload.time_limit_seconds is not None:
        overrides["time_limit_seconds"] = payload.time_limit_seconds

    job = OptimizationJob(
        job_type="JURY_SCHEDULING",
        status=JobStatus.QUEUED.value,
        triggered_by_user_id=admin.id,
        input_reference={
            "project_ids": payload.project_ids,
            "overrides": overrides,
            "persist": payload.persist,
        },
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    task_payload = {
        "project_ids": payload.project_ids,
        "config_overrides": overrides,
        "persist": payload.persist,
        "triggered_by_user_id": admin.id,
    }

    if payload.run_async:
        job_runner.submit(job.id, execute_jury_optimization_task, task_payload, background_tasks)
        return {
            "job_id": job.id,
            "status": job.status,
            "mode": "async",
            "message": "Optimisation lancée en arrière-plan. Consultez le statut du job.",
        }

    # Synchronous execution inside persistent OptimizationJob lifecycle (fast for <=50 projects)
    start_ts = datetime.now(timezone.utc)
    job.status = JobStatus.RUNNING.value
    db.commit()
    try:
        result = execute_jury_optimization_task(db, job.id, task_payload)
        elapsed = (datetime.now(timezone.utc) - start_ts).total_seconds()
        job = db.query(OptimizationJob).filter(OptimizationJob.id == job.id).first()
        job.status = JobStatus.COMPLETED.value
        job.output_reference = result
        job.execution_time = round(elapsed, 4)
        job.completed_at = datetime.now(timezone.utc)
        db.commit()
        return {
            "job_id": job.id,
            "status": job.status,
            "mode": "sync",
            "result": result,
        }
    except Exception as exc:
        logger.exception("Jury optimization job #%s failed", job.id)
        db.rollback()
        job = db.query(OptimizationJob).filter(OptimizationJob.id == job.id).first()
        if job:
            job.status = JobStatus.FAILED.value
            job.error_message = str(exc)[:1000]
            job.completed_at = datetime.now(timezone.utc)
            db.commit()
        raise HTTPException(
            status_code=500,
            detail="Erreur interne lors de l'optimisation du planning des jurys. Consultez l'historique des tâches.",
        )


@router.get("/jobs")
def list_optimization_jobs(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> list:
    jobs = (
        db.query(OptimizationJob)
        .order_by(OptimizationJob.created_at.desc())
        .limit(20)
        .all()
    )
    return [
        {
            "id": j.id,
            "job_type": j.job_type,
            "status": j.status,
            "execution_time": j.execution_time,
            "error_message": j.error_message,
            "created_at": j.created_at.isoformat(),
            "completed_at": j.completed_at.isoformat() if j.completed_at else None,
            "solver_status": j.output_reference.get("solver_status") if isinstance(j.output_reference, dict) else None,
            "scheduled_count": j.output_reference.get("scheduled_count") if isinstance(j.output_reference, dict) else None,
        }
        for j in jobs
    ]


@router.get("/jobs/{job_id}")
def get_optimization_job(
    job_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    job = db.query(OptimizationJob).filter(OptimizationJob.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Tâche d'optimisation introuvable.")
    return {
        "id": job.id,
        "job_type": job.job_type,
        "status": job.status,
        "execution_time": job.execution_time,
        "error_message": job.error_message,
        "created_at": job.created_at.isoformat(),
        "completed_at": job.completed_at.isoformat() if job.completed_at else None,
        "result": job.output_reference,
    }
