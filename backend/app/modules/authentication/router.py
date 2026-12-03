"""Authentication module: JWT login, current user, and DEMO_MODE quick-switch accounts."""
from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import (
    auth_rate_limit,
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.domain.enums import UserRole
from app.models.entities import AuditLog, Department, Professor, Student, User
from app.modules.academic_config.service import (
    bootstrap_department_defaults,
    ensure_default_university_and_faculty,
    resolve_student_program_and_level,
    sync_professor_taxonomies,
    sync_student_taxonomies,
)

router = APIRouter(prefix="/auth", tags=["Authentification"])


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=4)


class DemoLoginRequest(BaseModel):
    email: EmailStr


class RegisterStudentRequest(BaseModel):
    full_name: str = Field(min_length=3, max_length=160)
    email: EmailStr
    password: str = Field(min_length=6)
    student_number: str = Field(min_length=4, max_length=40)
    department_id: Optional[int] = None
    program_id: Optional[int] = None
    academic_year: str = Field(default="Master 2 - 2026/2027", max_length=40)
    specialization: str = Field(default="Master 2 — Intelligence Artificielle (IA)", max_length=120)
    technical_skills: List[str] = Field(default_factory=list)
    research_interests: List[str] = Field(default_factory=list)


class RegisterProfessorRequest(BaseModel):
    full_name: str = Field(min_length=3, max_length=160)
    email: EmailStr
    password: str = Field(min_length=6)
    department_id: Optional[int] = None
    academic_grade: str = Field(default="Maître de Conférences A", max_length=80)
    academic_specialization: str = Field(min_length=3, max_length=160)
    domains: List[str] = Field(default_factory=list)
    technical_skills: List[str] = Field(default_factory=list)
    programming_languages: List[str] = Field(default_factory=list)
    frameworks: List[str] = Field(default_factory=list)
    research_interests: List[str] = Field(default_factory=list)
    maximum_supervision_capacity: int = Field(default=4, ge=1, le=20)
    maximum_jury_capacity: int = Field(default=5, ge=1, le=20)


class UserProfileResponse(BaseModel):
    id: int
    full_name: str
    email: str
    role: str
    student_id: Optional[int] = None
    professor_id: Optional[int] = None
    department_id: Optional[int] = None
    department_name: Optional[str] = None
    demo_mode: bool


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserProfileResponse


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=4, max_length=128)
    new_password: str = Field(min_length=6, max_length=128)


def _serialize_user(user: User) -> UserProfileResponse:
    settings = get_settings()
    student_id = user.student_profile.id if user.student_profile else None
    professor_id = user.professor_profile.id if user.professor_profile else None
    dept_id = user.department_id
    dept_name = user.department.name if user.department else None
    if user.student_profile and user.student_profile.department:
        dept_id = user.student_profile.department_id
        dept_name = user.student_profile.department.name
    elif user.professor_profile and user.professor_profile.department:
        dept_id = user.professor_profile.department_id
        dept_name = user.professor_profile.department.name
    return UserProfileResponse(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        role=user.role,
        student_id=student_id,
        professor_id=professor_id,
        department_id=dept_id,
        department_name=dept_name,
        demo_mode=settings.demo_mode,
    )


@router.post("/login", response_model=TokenResponse, dependencies=[Depends(auth_rate_limit)])
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if not user or not user.is_active or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Adresse e-mail ou mot de passe incorrect.",
        )
    token = create_access_token(subject=str(user.id), role=user.role)
    return TokenResponse(access_token=token, user=_serialize_user(user))


@router.get("/demo-accounts")
def list_demo_accounts(db: Session = Depends(get_db)) -> dict:
    """Return curated seeded accounts ONLY when DEMO_MODE is explicitly enabled."""
    settings = get_settings()
    if not settings.demo_mode:
        return {"demo_mode": False, "accounts": []}

    featured_emails = [
        ("yasmine.amrani@univ-pfe.dz", "Étudiante — Scénario A (soumission projet IA Médicale)"),
        ("chaima.hamdi@univ-pfe.dz", "Étudiante — Projet Génie Logiciel en attente"),
        ("amina.mansouri@univ-pfe.dz", "Enseignante — Vision par Ordinateur & IA Médicale (Scénario B)"),
        ("samira.ouali@univ-pfe.dz", "Enseignante — Génie Logiciel (demande en attente)"),
        ("nabil.khelifi@univ-pfe.dz", "Enseignant — Cybersécurité & Réseaux"),
        ("admin@univ-pfe.dz", "Administrateur — Département Informatique (Scénario C)"),
    ]
    accounts = []
    seen_emails: set[str] = set()
    for email, label in featured_emails:
        u = db.query(User).filter(User.email == email, User.is_active.is_(True)).first()
        if u and u.email not in seen_emails:
            seen_emails.add(u.email)
            accounts.append(
                {
                    "email": u.email,
                    "full_name": u.full_name,
                    "role": u.role,
                    "scenario_label": label,
                }
            )

    # When demo accounts have been purged in favor of real department catalogs, surface real accounts cleanly
    if not any(a["role"] == UserRole.PROFESSOR.value for a in accounts):
        real_profs = (
            db.query(User)
            .filter(User.role == UserRole.PROFESSOR.value, User.is_active.is_(True))
            .order_by(User.id.asc())
            .limit(3)
            .all()
        )
        for u in real_profs:
            if u.email not in seen_emails:
                seen_emails.add(u.email)
                prof = db.query(Professor).filter(Professor.user_id == u.id).first()
                spec = prof.academic_specialization if prof and prof.academic_specialization else "Département d'Informatique"
                accounts.append(
                    {
                        "email": u.email,
                        "full_name": u.full_name,
                        "role": u.role,
                        "scenario_label": f"Enseignant — {spec}",
                    }
                )

    if not any(a["role"] == UserRole.STUDENT.value for a in accounts):
        real_students = (
            db.query(User)
            .filter(User.role == UserRole.STUDENT.value, User.is_active.is_(True))
            .order_by(User.id.asc())
            .limit(2)
            .all()
        )
        for u in real_students:
            if u.email not in seen_emails:
                seen_emails.add(u.email)
                st = db.query(Student).filter(Student.user_id == u.id).first()
                spec = st.specialization if st and st.specialization else "Étudiant"
                accounts.append(
                    {
                        "email": u.email,
                        "full_name": u.full_name,
                        "role": u.role,
                        "scenario_label": f"Étudiant — {spec}",
                    }
                )

    return {"demo_mode": True, "accounts": accounts}


@router.post("/demo-login", response_model=TokenResponse, dependencies=[Depends(auth_rate_limit)])
def demo_login(payload: DemoLoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    """Instant demo role switch — strictly disabled when DEMO_MODE=false."""
    settings = get_settings()
    if not settings.demo_mode:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="La connexion rapide de démonstration est désactivée en production.",
        )
    user = db.query(User).filter(User.email == payload.email.lower().strip(), User.is_active.is_(True)).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Compte de démonstration introuvable.")
    token = create_access_token(subject=str(user.id), role=user.role)
    return TokenResponse(access_token=token, user=_serialize_user(user))


def _resolve_registration_department(db: Session, department_id: Optional[int]) -> Department:
    if department_id is not None:
        dept = db.query(Department).filter(Department.id == department_id).first()
        if not dept:
            raise HTTPException(status_code=404, detail="Département sélectionné introuvable.")
        return dept
    dept = db.query(Department).order_by(Department.id).first()
    if dept:
        return dept
    _, fac = ensure_default_university_and_faculty(db)
    dept = Department(
        name="Département d'Informatique",
        code="INFO",
        faculty_id=fac.id,
        faculty_name=fac.name,
    )
    db.add(dept)
    db.flush()
    bootstrap_department_defaults(db, dept, is_cs_reference=True)
    return dept


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_student(payload: RegisterStudentRequest, db: Session = Depends(get_db)) -> TokenResponse:
    email_norm = payload.email.lower().strip()
    if db.query(User).filter(User.email == email_norm).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Cet e-mail est déjà enregistré.")
    student_number_norm = payload.student_number.strip()
    if db.query(Student).filter(Student.student_number == student_number_norm).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Ce matricule étudiant existe déjà.")

    dept = _resolve_registration_department(db, payload.department_id)
    prog_id = payload.program_id
    lvl_id = None
    if prog_id is None:
        prog_id, lvl_id = resolve_student_program_and_level(
            db, dept.id, payload.specialization, payload.academic_year
        )

    user = User(
        full_name=payload.full_name.strip(),
        email=email_norm,
        password_hash=hash_password(payload.password),
        role=UserRole.STUDENT.value,
        department_id=dept.id,
    )
    db.add(user)
    db.flush()

    student = Student(
        user_id=user.id,
        student_number=student_number_norm,
        department_id=dept.id,
        level_id=lvl_id,
        program_id=prog_id,
        academic_year=payload.academic_year.strip(),
        specialization=payload.specialization.strip(),
        technical_skills=payload.technical_skills,
        research_interests=payload.research_interests,
    )
    db.add(student)
    db.flush()
    sync_student_taxonomies(db, student)
    db.add(
        AuditLog(
            user_id=user.id,
            action="STUDENT_REGISTERED",
            entity_type="Student",
            entity_id=student.id,
        )
    )
    db.commit()
    db.refresh(user)
    token = create_access_token(subject=str(user.id), role=user.role)
    return TokenResponse(access_token=token, user=_serialize_user(user))


@router.post("/register-professor", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_professor(payload: RegisterProfessorRequest, db: Session = Depends(get_db)) -> TokenResponse:
    email_norm = payload.email.lower().strip()
    if db.query(User).filter(User.email == email_norm).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Cet e-mail est déjà enregistré.")

    dept = _resolve_registration_department(db, payload.department_id)

    user = User(
        full_name=payload.full_name.strip(),
        email=email_norm,
        password_hash=hash_password(payload.password),
        role=UserRole.PROFESSOR.value,
        department_id=dept.id,
    )
    db.add(user)
    db.flush()

    prof = Professor(
        user_id=user.id,
        department_id=dept.id,
        academic_grade=payload.academic_grade.strip(),
        academic_specialization=payload.academic_specialization.strip(),
        domains=payload.domains or [dept.name],
        technical_skills=payload.technical_skills,
        programming_languages=payload.programming_languages,
        frameworks=payload.frameworks,
        research_interests=payload.research_interests,
        maximum_supervision_capacity=payload.maximum_supervision_capacity,
        maximum_jury_capacity=payload.maximum_jury_capacity,
        current_supervision_count=0,
        availability=True,
        is_jury_eligible=True,
    )
    db.add(prof)
    db.flush()
    sync_professor_taxonomies(db, prof)
    db.add(
        AuditLog(
            user_id=user.id,
            action="PROFESSOR_REGISTERED",
            entity_type="Professor",
            entity_id=prof.id,
        )
    )
    db.commit()
    db.refresh(user)
    token = create_access_token(subject=str(user.id), role=user.role)
    return TokenResponse(access_token=token, user=_serialize_user(user))


@router.get("/me", response_model=UserProfileResponse)
def get_me(current_user: User = Depends(get_current_user)) -> UserProfileResponse:
    return _serialize_user(current_user)


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    """Allow any authenticated user (Admin, Professor, Student) to change their own password."""
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Mot de passe actuel incorrect.")
    if payload.current_password == payload.new_password:
        raise HTTPException(status_code=400, detail="Le nouveau mot de passe doit être différent de l'ancien.")
    current_user.password_hash = hash_password(payload.new_password)
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="PASSWORD_CHANGED",
            entity_type="User",
            entity_id=current_user.id,
        )
    )
    db.commit()
    return {"status": "updated"}
