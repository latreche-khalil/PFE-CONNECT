"""PFE CONNECT FastAPI Modular Monolith Application Entry Point."""
from __future__ import annotations

from contextlib import asynccontextmanager
import logging
import os
import threading
import time

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.ai.embeddings import semantic_provider
from app.core.audit_integrity import (
    ensure_audit_log_schema_and_triggers,
    register_audit_log_hooks,
)
from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine
from app.core.logging_middleware import request_timing_middleware, setup_logging
from app.models import entities  # noqa: F401
from app.modules.academic_config.router import router as academic_config_router
from app.modules.analytics.router import router as analytics_router
from app.modules.authentication.router import router as auth_router
from app.modules.defense_scheduling.router import router as scheduling_router
from app.modules.documents.router import router as documents_router
from app.modules.evaluations.router import router as evaluations_router
from app.modules.jury_management.router import router as jury_router
from app.modules.notifications.router import router as notifications_router
from app.modules.optimization.router import router as optimization_router
from app.modules.professors.router import router as professors_router
from app.modules.project_catalog.router import router as topics_router
from app.modules.project_catalog.service import warmup_open_topics_embedding_cache
from app.modules.projects.router import router as projects_router
from app.modules.public_matching.router import router as public_matching_router
from app.modules.reporting.router import router as reporting_router
from app.modules.students.router import router as students_router
from app.modules.supervision_requests.router import router as requests_router
from app.modules.supervisor_matching.router import router as matching_router
from app.modules.teams.router import router as teams_router
from app.modules.users.router import router as users_router
from app.modules.workspace.router import router as workspace_router

setup_logging()
register_audit_log_hooks()
settings = get_settings()


logger = logging.getLogger("pfe_connect.startup")


def _background_warmup_embeddings() -> None:
    """Non-blocking startup warmup thread for neural topic embeddings."""
    t0 = time.perf_counter()
    db = SessionLocal()
    try:
        warmed = warmup_open_topics_embedding_cache(db)
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 1)
        logger.info("Embedding warmup completed: %d open topics cached in %.1f ms", warmed, elapsed_ms)
    except Exception as exc:
        logger.warning("Embedding warmup skipped due to error: %s", exc)
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if settings.app_env.lower() == "production":
        if settings.demo_mode:
            raise RuntimeError("Configuration refusée en production : DEMO_MODE doit être désactivé (false).")
        if "change-in-production" in settings.secret_key or len(settings.secret_key) < 24:
            raise RuntimeError("Configuration refusée en production : SECRET_KEY doit être défini et sécurisé.")
    # Ensure schema exists in local dev environments (Alembic migrations are preferred in prod)
    if settings.app_env.lower() != "production":
        Base.metadata.create_all(bind=engine)
        ensure_audit_log_schema_and_triggers(engine)
    if settings.neural_embeddings_enabled and not os.environ.get("PYTEST_CURRENT_TEST"):
        threading.Thread(
            target=_background_warmup_embeddings,
            daemon=True,
            name="pfe-embedding-warmup",
        ).start()
    yield


app = FastAPI(
    title="PFE CONNECT API",
    description=(
        "Plateforme universitaire de gestion du cycle de vie des Projets de Fin d'Études (PFE) — "
        "Matching IA encadrant-étudiant et affectation automatique des jurys par Google OR-Tools CP-SAT."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)
app.middleware("http")(request_timing_middleware)

API_PREFIX = "/api/v1"
app.include_router(auth_router, prefix=API_PREFIX)
app.include_router(users_router, prefix=API_PREFIX)
app.include_router(students_router, prefix=API_PREFIX)
app.include_router(teams_router, prefix=API_PREFIX)
app.include_router(professors_router, prefix=API_PREFIX)
app.include_router(projects_router, prefix=API_PREFIX)
app.include_router(workspace_router, prefix=API_PREFIX)
app.include_router(topics_router, prefix=API_PREFIX)
app.include_router(matching_router, prefix=API_PREFIX)
app.include_router(public_matching_router, prefix=API_PREFIX)
app.include_router(requests_router, prefix=API_PREFIX)
app.include_router(scheduling_router, prefix=API_PREFIX)
app.include_router(jury_router, prefix=API_PREFIX)
app.include_router(evaluations_router, prefix=API_PREFIX)
app.include_router(optimization_router, prefix=API_PREFIX)
app.include_router(notifications_router, prefix=API_PREFIX)
app.include_router(analytics_router, prefix=API_PREFIX)
app.include_router(reporting_router, prefix=API_PREFIX)
app.include_router(documents_router, prefix=API_PREFIX)
app.include_router(academic_config_router, prefix=API_PREFIX)


@app.get("/health", tags=["Santé Système"])
def health_check() -> dict:
    db_ok = False
    db = SessionLocal()
    try:
        db.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False
    finally:
        db.close()

    return {
        "status": "ok" if db_ok else "degraded",
        "app": settings.app_name,
        "environment": settings.app_env,
        "demo_mode": settings.demo_mode,
        "database_connected": db_ok,
        "database_dialect": "sqlite" if settings.is_sqlite else "postgresql",
        "semantic_backend": semantic_provider.active_backend,
        "embedding_cache_size": semantic_provider.cache_size,
        "embedding_warmup_ready": semantic_provider.warmup_completed,
    }
