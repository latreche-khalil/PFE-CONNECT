"""Users & Department administrative oversight module."""
from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import get_current_user, hash_password, require_roles
from app.domain.enums import ProjectVisibility, UserRole
from app.models.entities import AuditLog, Department, Faculty, Professor, Student, User
from app.modules.academic_config.service import (
    bootstrap_department_defaults,
    ensure_default_university_and_faculty,
    resolve_student_program_and_level,
    sync_professor_taxonomies,
    sync_student_taxonomies,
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


class AdminProfessorCreate(BaseModel):
    full_name: str = Field(min_length=3, max_length=160)
    email: EmailStr
    academic_grade: str = Field(default="MCA", max_length=80)
    academic_specialization: str = Field(min_length=2, max_length=160)
    domains: List[str] = Field(default_factory=list)
    technical_skills: List[str] = Field(default_factory=list)
    maximum_supervision_capacity: int = Field(default=4, ge=0, le=20)
    maximum_jury_capacity: int = Field(default=6, ge=0, le=30)
    availability: bool = True
    is_jury_eligible: bool = True
    is_active: bool = True
    password: Optional[str] = Field(default=None, min_length=6, max_length=128)


class AdminProfessorUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=3, max_length=160)
    email: Optional[EmailStr] = None
    academic_grade: Optional[str] = Field(default=None, max_length=80)
    academic_specialization: Optional[str] = Field(default=None, min_length=2, max_length=160)
    domains: Optional[List[str]] = None
    technical_skills: Optional[List[str]] = None
    maximum_supervision_capacity: Optional[int] = Field(default=None, ge=0, le=20)
    maximum_jury_capacity: Optional[int] = Field(default=None, ge=0, le=30)
    availability: Optional[bool] = None
    is_jury_eligible: Optional[bool] = None
    is_active: Optional[bool] = None
    new_password: Optional[str] = Field(default=None, min_length=6, max_length=128)


class AdminUserCreate(BaseModel):
    full_name: str = Field(min_length=3, max_length=120)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class AdminStudentCreate(BaseModel):
    full_name: str = Field(min_length=3, max_length=160)
    email: EmailStr
    student_number: str = Field(min_length=3, max_length=40)
    specialization: str = Field(min_length=2, max_length=120)
    academic_year: str = Field(default="2026/2027", min_length=2, max_length=40)
    password: Optional[str] = Field(default=None, min_length=6, max_length=128)
    technical_skills: List[str] = Field(default_factory=list)
    research_interests: List[str] = Field(default_factory=list)
    is_active: bool = True


class AdminStudentUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=3, max_length=160)
    email: Optional[EmailStr] = None
    student_number: Optional[str] = Field(default=None, min_length=3, max_length=40)
    specialization: Optional[str] = Field(default=None, min_length=2, max_length=120)
    academic_year: Optional[str] = Field(default=None, min_length=2, max_length=40)
    technical_skills: Optional[List[str]] = None
    research_interests: Optional[List[str]] = None
    is_active: Optional[bool] = None
    new_password: Optional[str] = Field(default=None, min_length=6, max_length=128)


def _serialize_student_admin(s: Student) -> dict:
    return {
        "id": s.id,
        "user_id": s.user_id,
        "full_name": s.user.full_name,
        "email": s.user.email,
        "is_active": s.user.is_active,
        "student_number": s.student_number,
        "department_name": s.department.name if s.department else "",
        "academic_year": s.academic_year,
        "specialization": s.specialization,
        "technical_skills": s.technical_skills,
        "research_interests": s.research_interests,
        "projects_count": len(s.projects),
        "has_supervisor": any(p.supervisor_id is not None for p in s.projects),
    }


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
            | (Student.specialization.ilike(like))
        )
    total = q.count()
    items = q.order_by(User.full_name).offset(offset).limit(limit).all()
    return {
        "total": total,
        "items": [_serialize_student_admin(s) for s in items],
    }


@router.post("/students", status_code=201)
def create_student_admin(
    payload: AdminStudentCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Create a student account & profile manually from the Admin dashboard."""
    email_norm = payload.email.lower().strip()
    if db.query(User).filter(User.email == email_norm).first():
        raise HTTPException(status_code=409, detail="Un compte avec cette adresse e-mail existe déjà.")

    dept = (
        db.query(Department).filter(Department.id == admin.department_id).first()
        if admin.department_id is not None
        else None
    )
    if not dept:
        dept = db.query(Department).order_by(Department.id.asc()).first()
    if not dept:
        raise HTTPException(status_code=400, detail="Aucun département configuré.")

    snum = payload.student_number.strip()
    if (
        db.query(Student)
        .filter(Student.student_number == snum, Student.department_id == dept.id)
        .first()
    ):
        raise HTTPException(
            status_code=409,
            detail=f"Le matricule « {snum} » est déjà enregistré dans ce département.",
        )

    raw_password = (payload.password or "Student123!").strip()
    spec = payload.specialization.strip()
    acad_year = payload.academic_year.strip()
    skills = list(dict.fromkeys(sk.strip() for sk in payload.technical_skills if sk and sk.strip()))
    interests = list(dict.fromkeys(ri.strip() for ri in payload.research_interests if ri and ri.strip()))

    u = User(
        full_name=payload.full_name.strip(),
        email=email_norm,
        password_hash=hash_password(raw_password),
        role=UserRole.STUDENT.value,
        department_id=dept.id,
        is_active=payload.is_active,
    )
    db.add(u)
    db.flush()

    prog_id, lvl_id = resolve_student_program_and_level(db, dept.id, spec, acad_year)
    st = Student(
        user_id=u.id,
        student_number=snum,
        department_id=dept.id,
        program_id=prog_id,
        level_id=lvl_id,
        academic_year=acad_year,
        specialization=spec,
        technical_skills=skills,
        research_interests=interests,
        profile_visibility=ProjectVisibility.PUBLIC.value,
    )
    db.add(st)
    db.flush()
    sync_student_taxonomies(db, st)

    db.add(
        AuditLog(
            user_id=admin.id,
            action="STUDENT_CREATED",
            entity_type="Student",
            entity_id=st.id,
            details={
                "full_name": u.full_name,
                "email": u.email,
                "student_number": st.student_number,
                "specialization": st.specialization,
            },
        )
    )
    db.commit()
    st_loaded = (
        db.query(Student)
        .options(joinedload(Student.user), joinedload(Student.department), joinedload(Student.projects))
        .filter(Student.id == st.id)
        .first()
    )
    return _serialize_student_admin(st_loaded)


@router.patch("/students/{student_id}")
def update_student_admin(
    student_id: int,
    payload: AdminStudentUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Update a student's identity, matricule, specialization, skills, status, or password."""
    st = (
        db.query(Student)
        .options(joinedload(Student.user), joinedload(Student.department), joinedload(Student.projects))
        .filter(Student.id == student_id)
        .first()
    )
    if not st or not st.user:
        raise HTTPException(status_code=404, detail="Étudiant introuvable.")

    changes: dict = {}

    if payload.full_name is not None:
        cleaned_name = payload.full_name.strip()
        if cleaned_name and cleaned_name != st.user.full_name:
            st.user.full_name = cleaned_name
            changes["full_name"] = cleaned_name

    if payload.email is not None:
        email_norm = payload.email.lower().strip()
        if email_norm != st.user.email:
            if db.query(User).filter(User.email == email_norm, User.id != st.user_id).first():
                raise HTTPException(
                    status_code=409, detail="Un autre compte utilise déjà cette adresse e-mail."
                )
            st.user.email = email_norm
            changes["email"] = email_norm

    if payload.student_number is not None:
        snum = payload.student_number.strip()
        if snum and snum != st.student_number:
            if (
                db.query(Student)
                .filter(
                    Student.student_number == snum,
                    Student.department_id == st.department_id,
                    Student.id != st.id,
                )
                .first()
            ):
                raise HTTPException(
                    status_code=409,
                    detail=f"Le matricule « {snum} » est déjà attribué à un autre étudiant.",
                )
            st.student_number = snum
            changes["student_number"] = snum

    spec_or_year_changed = False
    if payload.specialization is not None:
        spec = payload.specialization.strip()
        if spec and spec != st.specialization:
            st.specialization = spec
            changes["specialization"] = spec
            spec_or_year_changed = True

    if payload.academic_year is not None:
        acad_year = payload.academic_year.strip()
        if acad_year and acad_year != st.academic_year:
            st.academic_year = acad_year
            changes["academic_year"] = acad_year
            spec_or_year_changed = True

    if spec_or_year_changed:
        prog_id, lvl_id = resolve_student_program_and_level(
            db, st.department_id, st.specialization, st.academic_year
        )
        st.program_id = prog_id
        st.level_id = lvl_id

    if payload.technical_skills is not None:
        skills = list(dict.fromkeys(sk.strip() for sk in payload.technical_skills if sk and sk.strip()))
        st.technical_skills = skills
        changes["technical_skills"] = skills

    if payload.research_interests is not None:
        interests = list(dict.fromkeys(ri.strip() for ri in payload.research_interests if ri and ri.strip()))
        st.research_interests = interests
        changes["research_interests"] = interests

    if payload.is_active is not None and payload.is_active != st.user.is_active:
        st.user.is_active = payload.is_active
        changes["is_active"] = payload.is_active

    if payload.new_password is not None and payload.new_password.strip():
        st.user.password_hash = hash_password(payload.new_password.strip())
        changes["password_reset"] = True

    db.flush()
    sync_student_taxonomies(db, st)

    db.add(
        AuditLog(
            user_id=admin.id,
            action="STUDENT_UPDATED",
            entity_type="Student",
            entity_id=st.id,
            details=changes or {"no_op": True},
        )
    )
    db.commit()
    db.refresh(st)
    return _serialize_student_admin(st)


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
                "is_active": p.user.is_active,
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


@router.post("/professors", status_code=201)
def create_professor_admin(
    payload: AdminProfessorCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Create a professor account & profile manually from the Admin dashboard."""
    email_norm = payload.email.lower().strip()
    if db.query(User).filter(User.email == email_norm).first():
        raise HTTPException(status_code=409, detail="Un compte avec cette adresse e-mail existe déjà.")

    dept = (
        db.query(Department).filter(Department.id == admin.department_id).first()
        if admin.department_id is not None
        else db.query(Department).order_by(Department.id.asc()).first()
    )
    if not dept:
        raise HTTPException(status_code=400, detail="Aucun département configuré.")

    u = User(
        full_name=payload.full_name.strip(),
        email=email_norm,
        password_hash=hash_password((payload.password or "Prof123!").strip()),
        role=UserRole.PROFESSOR.value,
        department_id=dept.id,
        is_active=payload.is_active,
    )
    db.add(u)
    db.flush()

    spec = payload.academic_specialization.strip()
    domains = list(dict.fromkeys(d.strip() for d in payload.domains if d and d.strip())) or [spec]
    skills = list(dict.fromkeys(s.strip() for s in payload.technical_skills if s and s.strip()))

    prof = Professor(
        user_id=u.id,
        department_id=dept.id,
        academic_grade=(payload.academic_grade or "MCA").strip(),
        academic_specialization=spec,
        domains=domains,
        technical_skills=skills,
        programming_languages=[],
        frameworks=[],
        research_interests=[],
        maximum_supervision_capacity=payload.maximum_supervision_capacity,
        maximum_jury_capacity=payload.maximum_jury_capacity,
        availability=payload.availability,
        is_jury_eligible=payload.is_jury_eligible,
    )
    db.add(prof)
    db.flush()
    sync_professor_taxonomies(db, prof)
    db.add(
        AuditLog(
            user_id=admin.id,
            action="PROFESSOR_CREATED",
            entity_type="Professor",
            entity_id=prof.id,
            details={"full_name": u.full_name, "email": u.email, "academic_grade": prof.academic_grade},
        )
    )
    db.commit()
    return {"id": prof.id, "full_name": u.full_name, "email": u.email}


@router.patch("/professors/{professor_id}")
def update_professor_admin(
    professor_id: int,
    payload: AdminProfessorUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Update a professor's identity, grade, specialization, capacities, status, or password."""
    prof = (
        db.query(Professor)
        .options(joinedload(Professor.user))
        .filter(Professor.id == professor_id)
        .first()
    )
    if not prof or not prof.user:
        raise HTTPException(status_code=404, detail="Enseignant introuvable.")

    changes: dict = {}
    if payload.full_name is not None:
        cleaned = payload.full_name.strip()
        if cleaned and cleaned != prof.user.full_name:
            prof.user.full_name = cleaned
            changes["full_name"] = cleaned
    if payload.email is not None:
        email_norm = payload.email.lower().strip()
        if email_norm != prof.user.email:
            if db.query(User).filter(User.email == email_norm, User.id != prof.user_id).first():
                raise HTTPException(status_code=409, detail="Un autre compte utilise déjà cette adresse e-mail.")
            prof.user.email = email_norm
            changes["email"] = email_norm
    if payload.academic_grade is not None:
        prof.academic_grade = payload.academic_grade.strip()
        changes["academic_grade"] = prof.academic_grade
    if payload.academic_specialization is not None:
        prof.academic_specialization = payload.academic_specialization.strip()
        changes["academic_specialization"] = prof.academic_specialization
    if payload.domains is not None:
        prof.domains = list(dict.fromkeys(d.strip() for d in payload.domains if d and d.strip()))
        changes["domains"] = prof.domains
    if payload.technical_skills is not None:
        prof.technical_skills = list(dict.fromkeys(s.strip() for s in payload.technical_skills if s and s.strip()))
        changes["technical_skills"] = prof.technical_skills
    if payload.maximum_supervision_capacity is not None:
        if payload.maximum_supervision_capacity < prof.current_supervision_count:
            raise HTTPException(
                status_code=400,
                detail=f"La capacité maximale ({payload.maximum_supervision_capacity}) ne peut pas être inférieure aux encadrements en cours ({prof.current_supervision_count}).",
            )
        prof.maximum_supervision_capacity = payload.maximum_supervision_capacity
        changes["maximum_supervision_capacity"] = prof.maximum_supervision_capacity
    if payload.maximum_jury_capacity is not None:
        prof.maximum_jury_capacity = payload.maximum_jury_capacity
        changes["maximum_jury_capacity"] = prof.maximum_jury_capacity
    if payload.availability is not None:
        prof.availability = payload.availability
        changes["availability"] = prof.availability
    if payload.is_jury_eligible is not None:
        prof.is_jury_eligible = payload.is_jury_eligible
        changes["is_jury_eligible"] = prof.is_jury_eligible
    if payload.is_active is not None:
        prof.user.is_active = payload.is_active
        changes["is_active"] = prof.user.is_active
    if payload.new_password is not None and payload.new_password.strip():
        prof.user.password_hash = hash_password(payload.new_password.strip())
        changes["password_reset"] = True

    db.flush()
    sync_professor_taxonomies(db, prof)
    db.add(
        AuditLog(
            user_id=admin.id,
            action="PROFESSOR_UPDATED",
            entity_type="Professor",
            entity_id=prof.id,
            details=changes or {"no_op": True},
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
