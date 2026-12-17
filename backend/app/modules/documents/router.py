"""Institutional Department Document Library & Academic Archive router.

Supports PDF, DOCX, XLSX, CSV, PPTX, TXT uploads with versioning, strict role-based
access control (ALL_USERS, PROFESSORS_ONLY, ADMIN_ONLY), and full AuditLog tracking.
"""
from __future__ import annotations

import os
import re
import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.domain.enums import UserRole
from app.models.entities import AuditLog, DepartmentDocument, User

router = APIRouter(prefix="/documents", tags=["Documents Officiels & Archives"])

UPLOAD_ROOT = Path(__file__).resolve().parents[3] / "uploads" / "department_docs"
UPLOAD_ROOT.mkdir(parents=True, exist_ok=True)

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".doc", ".xlsx", ".xls", ".csv", ".pptx", ".txt"}
MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024  # 20 MB

VALID_CATEGORIES = {
    "ACADEMIC_GUIDE": "Guide PFE",
    "REGULATION": "Règlement",
    "TEMPLATE": "Modèle officiel",
    "DEFENSE_DOC": "Soutenance",
    "EVALUATION_FORM": "Grille / PV",
    "ARCHIVE": "Archive académique",
}

VALID_VISIBILITIES = {
    "ALL_USERS": "Étudiants & Enseignants",
    "PROFESSORS_ONLY": "Enseignants & Admin",
    "ADMIN_ONLY": "Administration uniquement",
}


class VisibilityUpdatePayload(BaseModel):
    visibility: str = Field(pattern="^(ALL_USERS|PROFESSORS_ONLY|ADMIN_ONLY)$")


def _can_access(doc: DepartmentDocument, user: User) -> bool:
    if user.role == UserRole.ADMIN.value:
        return True
    if user.role == UserRole.PROFESSOR.value:
        return doc.visibility in ("ALL_USERS", "PROFESSORS_ONLY")
    if user.role == UserRole.STUDENT.value:
        return doc.visibility == "ALL_USERS"
    return False


def _serialize_doc(doc: DepartmentDocument) -> dict:
    return {
        "id": doc.id,
        "title": doc.title,
        "category": doc.category,
        "category_label": VALID_CATEGORIES.get(doc.category, doc.category),
        "academic_year": doc.academic_year,
        "visibility": doc.visibility,
        "visibility_label": VALID_VISIBILITIES.get(doc.visibility, doc.visibility),
        "version_number": doc.version_number,
        "file_name": doc.file_name,
        "file_size_bytes": doc.file_size_bytes,
        "notes": doc.notes,
        "uploaded_by_name": doc.uploaded_by_name.replace(" [Fictif]", ""),
        "created_at": doc.created_at.isoformat(),
    }


@router.get("")
def list_department_documents(
    category: Optional[str] = Query(default=None),
    academic_year: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list:
    q = db.query(DepartmentDocument)
    if current_user.role == UserRole.STUDENT.value:
        q = q.filter(DepartmentDocument.visibility == "ALL_USERS")
    elif current_user.role == UserRole.PROFESSOR.value:
        q = q.filter(DepartmentDocument.visibility.in_(["ALL_USERS", "PROFESSORS_ONLY"]))

    if category and category != "ALL":
        q = q.filter(DepartmentDocument.category == category)
    if academic_year and academic_year != "ALL":
        q = q.filter(DepartmentDocument.academic_year == academic_year)

    docs = q.order_by(DepartmentDocument.created_at.desc(), DepartmentDocument.id.desc()).all()
    return [_serialize_doc(d) for d in docs]


@router.post("/upload", status_code=201)
async def upload_department_document(
    title: str = Form(..., min_length=3, max_length=220),
    category: str = Form("ACADEMIC_GUIDE"),
    academic_year: str = Form("2026/2027"),
    visibility: str = Form("ALL_USERS"),
    notes: str = Form(""),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    if category not in VALID_CATEGORIES:
        raise HTTPException(status_code=400, detail="Catégorie de document invalide.")
    if visibility not in VALID_VISIBILITIES:
        raise HTTPException(status_code=400, detail="Visibilité invalide.")

    orig_name = Path(file.filename or "document.pdf").name
    ext = Path(orig_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Format non autorisé ({ext}). Formats acceptés : PDF, DOCX, XLSX, CSV, PPTX, TXT.",
        )

    chunks = []
    total_bytes = 0
    while True:
        chunk = await file.read(65536)
        if not chunk:
            break
        total_bytes += len(chunk)
        if total_bytes > MAX_FILE_SIZE_BYTES:
            raise HTTPException(status_code=413, detail="Le fichier dépasse la taille maximale autorisée (20 Mo).")
        chunks.append(chunk)
    content = b"".join(chunks)
    if not content:
        raise HTTPException(status_code=400, detail="Le fichier téléversé est vide.")

    clean_title = title.strip()
    clean_year = academic_year.strip()[:24] or "2026/2027"

    # Auto-increment version if same title + category + academic_year already exists
    prev = (
        db.query(DepartmentDocument)
        .filter(
            DepartmentDocument.title == clean_title,
            DepartmentDocument.category == category,
            DepartmentDocument.academic_year == clean_year,
        )
        .order_by(DepartmentDocument.version_number.desc())
        .first()
    )
    next_version = (prev.version_number + 1) if prev else 1

    safe_stem = re.sub(r"[^a-zA-Z0-9._-]+", "_", Path(orig_name).stem)[:60] or "doc"
    stored_filename = f"{uuid.uuid4().hex[:10]}_{safe_stem}_v{next_version}{ext}"
    target_path = UPLOAD_ROOT / stored_filename
    target_path.write_bytes(content)

    doc = DepartmentDocument(
        department_id=admin.department_id,
        title=clean_title,
        category=category,
        academic_year=clean_year,
        visibility=visibility,
        version_number=next_version,
        file_name=orig_name[:240],
        stored_path=str(target_path),
        file_size_bytes=len(content),
        mime_type=(file.content_type or "application/octet-stream")[:120],
        notes=notes.strip(),
        uploaded_by_user_id=admin.id,
        uploaded_by_name=admin.full_name.replace(" [Fictif]", ""),
    )
    db.add(doc)
    db.flush()
    db.add(
        AuditLog(
            user_id=admin.id,
            action="DEPARTMENT_DOC_UPLOADED",
            entity_type="DepartmentDocument",
            entity_id=doc.id,
            details={
                "title": doc.title,
                "category": doc.category,
                "visibility": doc.visibility,
                "version": doc.version_number,
                "file_name": doc.file_name,
            },
        )
    )
    db.commit()
    db.refresh(doc)
    return _serialize_doc(doc)


@router.patch("/{doc_id}/visibility")
def update_document_visibility(
    doc_id: int,
    payload: VisibilityUpdatePayload,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    doc = db.query(DepartmentDocument).filter(DepartmentDocument.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document introuvable.")
    old_vis = doc.visibility
    doc.visibility = payload.visibility
    db.add(
        AuditLog(
            user_id=admin.id,
            action="DEPARTMENT_DOC_VISIBILITY_UPDATED",
            entity_type="DepartmentDocument",
            entity_id=doc.id,
            details={"title": doc.title, "old_visibility": old_vis, "new_visibility": doc.visibility},
        )
    )
    db.commit()
    db.refresh(doc)
    return _serialize_doc(doc)


@router.get("/{doc_id}/download")
def download_department_document(
    doc_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = db.query(DepartmentDocument).filter(DepartmentDocument.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document introuvable.")
    if not _can_access(doc, current_user):
        raise HTTPException(status_code=403, detail="Accès refusé à ce document selon votre rôle.")
    file_path = Path(doc.stored_path).resolve()
    if not file_path.is_relative_to(UPLOAD_ROOT.resolve()) or not file_path.exists():
        raise HTTPException(status_code=404, detail="Fichier physique introuvable sur le serveur.")
    return FileResponse(
        path=str(file_path),
        filename=doc.file_name,
        media_type=doc.mime_type or "application/octet-stream",
        headers={"X-Content-Type-Options": "nosniff"},
    )


@router.delete("/{doc_id}")
def delete_department_document(
    doc_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    doc = db.query(DepartmentDocument).filter(DepartmentDocument.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document introuvable.")
    title = doc.title
    stored = Path(doc.stored_path)
    db.delete(doc)
    db.add(
        AuditLog(
            user_id=admin.id,
            action="DEPARTMENT_DOC_DELETED",
            entity_type="DepartmentDocument",
            entity_id=doc_id,
            details={"title": title},
        )
    )
    db.commit()
    try:
        if stored.exists():
            os.remove(stored)
    except OSError:
        pass
    return {"deleted": True, "id": doc_id}
