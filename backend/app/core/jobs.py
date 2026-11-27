"""Background job abstraction supporting FastAPI BackgroundTasks now and Celery/Redis later."""
from __future__ import annotations

import logging
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from typing import Any, Callable, Dict, Optional

from fastapi import BackgroundTasks
from sqlalchemy.orm import Session, sessionmaker

from app.domain.enums import JobStatus
from app.models.entities import OptimizationJob

logger = logging.getLogger("pfe_connect.jobs")


class JobRunner(ABC):
    """Abstract background job runner interface (extensible to Celery + Redis)."""

    @abstractmethod
    def submit(
        self,
        job_id: int,
        task_fn: Callable[[Session, int, Dict[str, Any]], Dict[str, Any]],
        payload: Dict[str, Any],
        background_tasks: Optional[BackgroundTasks] = None,
    ) -> None:
        raise NotImplementedError


class FastAPIJobRunner(JobRunner):
    """MVP implementation using FastAPI BackgroundTasks with persistent OptimizationJob tracking."""

    def __init__(self, session_factory: sessionmaker) -> None:
        self._session_factory = session_factory

    def _execute(
        self,
        job_id: int,
        task_fn: Callable[[Session, int, Dict[str, Any]], Dict[str, Any]],
        payload: Dict[str, Any],
    ) -> None:
        db = self._session_factory()
        start_time = datetime.now(timezone.utc)
        try:
            job = db.query(OptimizationJob).filter(OptimizationJob.id == job_id).first()
            if not job:
                return
            job.status = JobStatus.RUNNING.value
            db.commit()

            result = task_fn(db, job_id, payload)
            elapsed = (datetime.now(timezone.utc) - start_time).total_seconds()

            job = db.query(OptimizationJob).filter(OptimizationJob.id == job_id).first()
            if job:
                job.status = JobStatus.COMPLETED.value
                job.output_reference = result
                job.execution_time = round(elapsed, 4)
                job.completed_at = datetime.now(timezone.utc)
                db.commit()
        except Exception as exc:
            logger.exception("Background optimization job %s failed", job_id)
            elapsed = (datetime.now(timezone.utc) - start_time).total_seconds()
            db.rollback()
            job = db.query(OptimizationJob).filter(OptimizationJob.id == job_id).first()
            if job:
                job.status = JobStatus.FAILED.value
                job.error_message = str(exc)
                job.execution_time = round(elapsed, 4)
                job.completed_at = datetime.now(timezone.utc)
                db.commit()
        finally:
            db.close()

    def submit(
        self,
        job_id: int,
        task_fn: Callable[[Session, int, Dict[str, Any]], Dict[str, Any]],
        payload: Dict[str, Any],
        background_tasks: Optional[BackgroundTasks] = None,
    ) -> None:
        if background_tasks is not None:
            background_tasks.add_task(self._execute, job_id, task_fn, payload)
        else:
            self._execute(job_id, task_fn, payload)
