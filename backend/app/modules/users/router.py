"""Users & Department administrative oversight module."""
from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import get_current_user, hash_password, require_roles
from app.domain.enums import UserRole
from app.models.entities import AuditLog, Department, Faculty, Professor, Student, User
from app.modules.academic_config.service import (
    bootstrap_department_defaults,
    ensure_default_university_and_faculty,
)

router = APIRouter(prefix="/users", tags=["Utilisateurs & Départements"])


class DepartmentCreate(BaseModel):
    name: str = Field(min_length=3, max_length=160)
    code: str = Field(min_length=2, max_length=24)
    faculty_id: Optional[int] = None
    faculty_name: str = Field(default="Faculté Générale", min_length=2, max_length=180)


class AdminCapacityUpdate(BaseModel):
    maximum_supervision_capacity: int = Field(ge=0, le=20)
    maximum_jury_capacity: int = Field(ge=0, le=30)
    availability: bool = True
    is_jury_eligible: bool = True


class AdminUserCreate(BaseModel):
    full_name: str = Field(min_length=3, max_length=120)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class AdminResetPasswordPayload(BaseModel):
    new_password: str = Field(min_length=6, max_length=128)


@router.get("/departments")
def list_departments(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> list:
    depts = db.query(Department).order_by(Department.name).all()
    return [
        {
            "id": d.id,
            "name": d.name,
            "code": d.code,
            "faculty_id": d.faculty_id,
            "faculty_name": d.faculty_name,
            "students_count": len(d.students),
            "professors_count": len(d.professors),
        }
        for d in depts
    ]


@router.post("/departments", status_code=201)
def create_department(
    payload: DepartmentCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    if db.query(Department).filter((Department.name == payload.name) | (Department.code == payload.code)).first():
        raise HTTPException(status_code=409, detail="Un département avec ce nom ou code existe déjà.")
    fac = None
    if payload.faculty_id is not None:
        fac = db.query(Faculty).filter(Faculty.id == payload.faculty_id).first()
    if not fac:
        _, fac = ensure_default_university_and_faculty(db, faculty_name=payload.faculty_name)
    dept = Department(
        name=payload.name.strip(),
        code=payload.code.strip().upper(),
        faculty_id=fac.id,
        faculty_name=fac.name,
    )
    db.add(dept)
    db.flush()
    bootstrap_department_defaults(db, dept, is_cs_reference=(dept.code == "INFO"))
    db.add(
        AuditLog(
            user_id=admin.id,
            action="DEPARTMENT_CREATED",
            entity_type="Department",
            entity_id=dept.id,
            details={"name": dept.name, "code": dept.code, "faculty_id": fac.id},
        )
    )
    db.commit()
    return {"id": dept.id, "name": dept.name, "code": dept.code, "faculty_id": fac.id, "faculty_name": fac.name}


@router.get("/students")
def list_students(
    search: Optional[str] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    q = (
        db.query(Student)
        .options(joinedload(Student.user), joinedload(Student.department), joinedload(Student.projects))
        .join(User)
    )
    if search:
        like = f"%{search.strip()}%"
        q = q.filter(
            (User.full_name.ilike(like))
            | (User.email.ilike(like))
            | (Student.student_number.ilike(like))
        )
    total = q.count()
    items = q.order_by(User.full_name).offset(offset).limit(limit).all()
    return {
        "total": total,
        "items": [
            {
                "id": s.id,
                "user_id": s.user_id,
                "full_name": s.user.full_name,
                "email": s.user.email,
                "student_number": s.student_number,
                "department_name": s.department.name if s.department else "",
                "academic_year": s.academic_year,
                "specialization": s.specialization,
                "technical_skills": s.technical_skills,
                "research_interests": s.research_interests,
                "projects_count": len(s.projects),
                "has_supervisor": any(p.supervisor_id is not None for p in s.projects),
            }
            for s in items
        ],
    }


@router.get("/professors")
def list_professors_admin(
    search: Optional[str] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    q = (
        db.query(Professor)
        .options(
            joinedload(Professor.user),
            joinedload(Professor.department),
            joinedload(Professor.jury_assignments),
        )
        .join(User)
    )
    if search:
        like = f"%{search.strip()}%"
        q = q.filter(
            (User.full_name.ilike(like))
            | (User.email.ilike(like))
            | (Professor.academic_specialization.ilike(like))
        )
    total = q.count()
    items = q.order_by(User.full_name).offset(offset).limit(limit).all()
    return {
        "total": total,
        "items": [
            {
                "id": p.id,
                "user_id": p.user_id,
                "full_name": p.user.full_name,
                "email": p.user.email,
                "department_name": p.department.name if p.department else "",
                "academic_grade": p.academic_grade,
                "academic_specialization": p.academic_specialization,
                "domains": p.domains,
                "technical_skills": p.technical_skills,
                "programming_languages": p.programming_languages,
                "frameworks": p.frameworks,
                "research_interests": p.research_interests,
                "maximum_supervision_capacity": p.maximum_supervision_capacity,
                "current_supervision_count": p.current_supervision_count,
                "remaining_supervision_capacity": max(0, p.maximum_supervision_capacity - p.current_supervision_count),
                "maximum_jury_capacity": p.maximum_jury_capacity,
                "current_jury_count": len(p.jury_assignments),
                "availability": p.availability,
                "is_jury_eligible": p.is_jury_eligible,
            }
            for p in items
        ],
    }


@router.patch("/professors/{professor_id}/capacity")
def update_professor_capacity_admin(
    professor_id: int,
    payload: AdminCapacityUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    prof = db.query(Professor).filter(Professor.id == professor_id).first()
    if not prof:
        raise HTTPException(status_code=404, detail="Enseignant introuvable.")
    if payload.maximum_supervision_capacity < prof.current_supervision_count:
        raise HTTPException(
            status_code=400,
            detail=f"La capacité maximale ({payload.maximum_supervision_capacity}) ne peut pas être inférieure au nombre d'encadrements en cours ({prof.current_supervision_count}).",
        )
    prof.maximum_supervision_capacity = payload.maximum_supervision_capacity
    prof.maximum_jury_capacity = payload.maximum_jury_capacity
    prof.availability = payload.availability
    prof.is_jury_eligible = payload.is_jury_eligible
    db.add(
        AuditLog(
            user_id=admin.id,
            action="PROFESSOR_CAPACITY_UPDATED",
            entity_type="Professor",
            entity_id=prof.id,
            details=payload.model_dump(),
        )
    )
    db.commit()
    return {"id": prof.id, "updated": True}


@router.get("/admins")
def list_admin_users(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> list:
    """List all Admin / Head-of-Department accounts."""
    admins = (
        db.query(User)
        .filter(User.role == UserRole.ADMIN.value)
        .order_by(User.created_at.asc(), User.id.asc())
        .all()
    )
    return [
        {
            "id": u.id,
            "full_name": u.full_name,
            "email": u.email,
            "is_active": u.is_active,
            "created_at": u.created_at.isoformat(),
        }
        for u in admins
    ]


@router.post("/admins", status_code=201)
def create_admin_user(
    payload: AdminUserCreate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Create a new Admin / Department Coordinator account."""
    email_norm = payload.email.lower().strip()
    if db.query(User).filter(User.email == email_norm).first():
        raise HTTPException(status_code=409, detail="Un compte avec cette adresse e-mail existe déjà.")

    new_admin = User(
        full_name=payload.full_name.strip(),
        email=email_norm,
        password_hash=hash_password(payload.password),
        role=UserRole.ADMIN.value,
        is_active=True,
    )
    db.add(new_admin)
    db.flush()
    db.add(
        AuditLog(
            user_id=current_admin.id,
            action="ADMIN_ACCOUNT_CREATED",
            entity_type="User",
            entity_id=new_admin.id,
            details={"email": new_admin.email, "full_name": new_admin.full_name},
        )
    )
    db.commit()
    return {
        "id": new_admin.id,
        "full_name": new_admin.full_name,
        "email": new_admin.email,
        "is_active": new_admin.is_active,
        "created_at": new_admin.created_at.isoformat(),
    }


@router.patch("/admins/{admin_user_id}/toggle-active")
def toggle_admin_user_active(
    admin_user_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Activate or deactivate another Admin account without breaking audit trail integrity."""
    if admin_user_id == current_admin.id:
        raise HTTPException(status_code=400, detail="Vous ne pouvez pas désactiver votre propre compte administrateur.")
    target = db.query(User).filter(User.id == admin_user_id, User.role == UserRole.ADMIN.value).first()
    if not target:
        raise HTTPException(status_code=404, detail="Compte administrateur introuvable.")
    if target.is_active:
        active_admins = db.query(User).filter(User.role == UserRole.ADMIN.value, User.is_active.is_(True)).count()
        if active_admins <= 1:
            raise HTTPException(status_code=400, detail="Au moins un compte administrateur actif doit être conservé.")
    target.is_active = not target.is_active
    db.add(
        AuditLog(
            user_id=current_admin.id,
            action="ADMIN_ACCOUNT_STATUS_CHANGED",
            entity_type="User",
            entity_id=target.id,
            details={"email": target.email, "is_active": target.is_active},
        )
    )
    db.commit()
    return {"id": target.id, "is_active": target.is_active}


@router.post("/{user_id}/reset-password")
def admin_reset_user_password(
    user_id: int,
    payload: AdminResetPasswordPayload,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Admin resets a Student, Professor, or Admin password when locked out or newly imported."""
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable.")
    target.password_hash = hash_password(payload.new_password)
    db.add(
        AuditLog(
            user_id=current_admin.id,
            action="ADMIN_PASSWORD_RESET",
            entity_type="User",
            entity_id=target.id,
            details={"email": target.email, "role": target.role},
        )
    )
    db.commit()
    return {"user_id": target.id, "email": target.email, "status": "password_reset"}
