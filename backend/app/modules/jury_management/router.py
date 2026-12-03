"""Jury Management API router: configurable jury rules, OR-Tools optimization trigger, jobs & schedule."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.calendar_rules import assert_phase_open
from app.core.database import SessionLocal, get_db
from app.core.jobs import FastAPIJobRunner
from app.core.security import get_current_user, require_roles
from app.domain.enums import JobStatus, UserRole
from app.models.entities import AuditLog, OptimizationJob, SystemConfiguration, User
from app.modules.jury_management.service import (
    execute_jury_optimization_task,
    get_persisted_schedule,
    load_jury_config,
)

router = APIRouter(prefix="/jury", tags=["Jurys & Soutenances (OR-Tools)"])
job_runner = FastAPIJobRunner(SessionLocal)


class JuryConfigUpdate(BaseModel):
    required_roles: List[str] = Field(default_factory=lambda: ["PRESIDENT", "EXAMINER"], min_length=1)
    licence_evaluators_count: int = Field(default=1, ge=1, le=4)
    master_evaluators_count: int = Field(default=2, ge=1, le=4)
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
    exclude_supervisor: Optional[bool] = None
    time_limit_seconds: Optional[int] = Field(default=None, ge=1, le=120)
    persist: bool = True
    run_async: bool = False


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
    _user: User = Depends(get_current_user),
) -> dict:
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
        db.rollback()
        job = db.query(OptimizationJob).filter(OptimizationJob.id == job.id).first()
        if job:
            job.status = JobStatus.FAILED.value
            job.error_message = str(exc)
            job.completed_at = datetime.now(timezone.utc)
            db.commit()
        raise HTTPException(status_code=500, detail=f"Erreur lors de l'optimisation : {exc}")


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
