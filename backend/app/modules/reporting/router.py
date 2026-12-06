"""Academic Reporting Router — aggregates CSV/Excel exports, templates, and bulk imports."""
from __future__ import annotations

from fastapi import APIRouter

from app.modules.reporting.exports_router import router as exports_router
from app.modules.reporting.imports_router import CsvImportPayload, router as imports_router
from app.modules.reporting.templates_router import router as templates_router

router = APIRouter(prefix="/reporting", tags=["Rapports, Exports & Intégration CSV"])
router.include_router(exports_router)
router.include_router(templates_router)
router.include_router(imports_router)

__all__ = ["router", "CsvImportPayload"]
