"""Student Team Formation & Peer Invitation module (Binôme / Trinôme).

Strict integrity rules:
1. A student can belong to at most ONE team (enforced via UNIQUE constraint on team_members.student_id).
2. A student who already owns a project or belongs to another team cannot be invited to or join another team.
3. Once an invited student accepts, all other pending invitations to them are automatically cancelled,
   and all members of the team share ONE unique PFE project and cannot create a second project.
"""
from __future__ import annotations

from datetime import datetime, timezone
import re
from typing import List, Optional
import unicodedata

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.core.calendar_rules import assert_phase_open
from app.core.database import get_db
from app.core.security import require_roles
from app.domain.enums import ProjectType, UserRole
from app.models.entities import (
    AuditLog,
    Notification,
    Project,
    ProjectTeam,
    Student,
    TeamInvitation,
    TeamMember,
    User,
)

router = APIRouter(prefix="/teams", tags=["Groupes PFE (1 à 4 étudiants)"])


class CreateTeamRequest(BaseModel):
    name: str = Field(min_length=3, max_length=140)
    max_size: int = Field(default=2, ge=1, le=4)


class InviteStudentRequest(BaseModel):
    invited_student_id: int
    message: str = Field(default="", max_length=600)


class RespondInvitationRequest(BaseModel):
    decision: str = Field(pattern="^(ACCEPTED|DECLINED)$")


_APOSTROPHE_RE = re.compile(r"[\u2018\u2019\u201A\u201B\u02BC`´]")
_DASH_RE = re.compile(r"[\u2012\u2013\u2014\u2015\u2212]")
_WHITESPACE_RE = re.compile(r"\s+")


def normalize_cohort_label(value: Optional[str]) -> str:
    """Normalize cohort/specialization labels across apostrophes, dashes, accents, case, and whitespace."""
    if not value:
        return ""
    text = unicodedata.normalize("NFKC", value)
    text = _APOSTROPHE_RE.sub("'", text)
    text = _DASH_RE.sub("-", text)
    text = "".join(ch for ch in unicodedata.normalize("NFKD", text) if not unicodedata.combining(ch))
    text = _WHITESPACE_RE.sub(" ", text).strip().lower()
    return text


def _student_level_group(student: Student) -> str:
    combined = normalize_cohort_label(f"{student.academic_year or ''} {student.specialization or ''}")
    if "master" in combined or "m2" in combined or "m1" in combined:
        return "MASTER"
    if "licence" in combined or "l3" in combined:
        return "LICENCE"
    return normalize_cohort_label(student.academic_year)


def _cohort_mismatch_message(inviter: Student) -> str:
    if _student_level_group(inviter) == "MASTER":
        return (
            f"Règle académique : un étudiant de Master ne peut inviter qu'un étudiant de Master "
            f"de la même spécialité (« {inviter.specialization} »)."
        )
    return (
        f"Règle académique : vous ne pouvez inviter qu'un étudiant du même niveau et de la même spécialité "
        f"(« {inviter.specialization} »)."
    )


def _check_same_cohort(inviter: Student, target: Student) -> Optional[str]:
    """Enforce academic cohort rule, preferring stable program_id when both students have one,
    with normalized level + specialization fallback for legacy records without program_id."""
    if (
        inviter.department_id is not None
        and target.department_id is not None
        and inviter.department_id != target.department_id
    ):
        return _cohort_mismatch_message(inviter)

    if inviter.program_id is not None and target.program_id is not None:
        if inviter.program_id != target.program_id:
            return _cohort_mismatch_message(inviter)
        return None

    if inviter.level_id is not None and target.level_id is not None:
        same_level = inviter.level_id == target.level_id
    else:
        same_level = _student_level_group(inviter) == _student_level_group(target)

    inv_spec = normalize_cohort_label(inviter.specialization)
    tgt_spec = normalize_cohort_label(target.specialization)

    if not same_level or inv_spec != tgt_spec:
        return _cohort_mismatch_message(inviter)
    return None


def get_student_active_project(db: Session, student_id: int) -> Optional[Project]:
    """Return the single active project accessible to a student (either personal or via their team)."""
    direct = db.query(Project).filter(Project.student_id == student_id).first()
    if direct:
        return direct
    membership = db.query(TeamMember).filter(TeamMember.student_id == student_id).first()
    if membership:
        by_team = db.query(Project).filter(Project.team_id == membership.team_id).first()
        if by_team:
            return by_team
        # Also check if team leader created a project before inviting
        team = db.query(ProjectTeam).filter(ProjectTeam.id == membership.team_id).first()
        if team:
            return db.query(Project).filter(Project.student_id == team.leader_student_id).first()
    return None


def student_can_access_project(db: Session, student_id: int, project: Project) -> bool:
    if project.student_id == student_id:
        return True
    if project.team_id is not None:
        return (
            db.query(TeamMember)
            .filter(TeamMember.team_id == project.team_id, TeamMember.student_id == student_id)
            .first()
            is not None
        )
    return False


def _serialize_team(db: Session, team: ProjectTeam) -> dict:
    members = (
        db.query(TeamMember)
        .options(joinedload(TeamMember.student).joinedload(Student.user))
        .filter(TeamMember.team_id == team.id)
        .order_by(TeamMember.joined_at)
        .all()
    )
    invs = (
        db.query(TeamInvitation)
        .options(joinedload(TeamInvitation.invited).joinedload(Student.user))
        .filter(TeamInvitation.team_id == team.id)
        .order_by(TeamInvitation.created_at.desc())
        .all()
    )
    shared_project = db.query(Project).filter(Project.team_id == team.id).first()
    return {
        "id": team.id,
        "name": team.name,
        "leader_student_id": team.leader_student_id,
        "max_size": team.max_size,
        "current_size": len(members),
        "is_full": len(members) >= team.max_size,
        "created_at": team.created_at.isoformat(),
        "shared_project_id": shared_project.id if shared_project else None,
        "shared_project_title": shared_project.title if shared_project else None,
        "members": [
            {
                "student_id": m.student_id,
                "full_name": m.student.user.full_name,
                "email": m.student.user.email,
                "student_number": m.student.student_number,
                "specialization": m.student.specialization,
                "technical_skills": m.student.technical_skills,
                "role": m.role,
                "joined_at": m.joined_at.isoformat(),
            }
            for m in members
        ],
        "sent_invitations": [
            {
                "id": inv.id,
                "invited_student_id": inv.invited_student_id,
                "invited_student_name": inv.invited.user.full_name,
                "invited_student_number": inv.invited.student_number,
                "invited_specialization": inv.invited.specialization,
                "status": inv.status,
                "message": inv.message,
                "created_at": inv.created_at.isoformat(),
            }
            for inv in invs
        ],
    }


@router.get("/me")
def get_my_team_state(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
) -> dict:
    st = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not st:
        raise HTTPException(status_code=404, detail="Profil étudiant introuvable.")

    membership = db.query(TeamMember).filter(TeamMember.student_id == st.id).first()
    team_data = None
    if membership:
        team = db.query(ProjectTeam).filter(ProjectTeam.id == membership.team_id).first()
        if team:
            team_data = _serialize_team(db, team)

    incoming = (
        db.query(TeamInvitation)
        .options(
            joinedload(TeamInvitation.team),
            joinedload(TeamInvitation.inviter).joinedload(Student.user),
        )
        .filter(TeamInvitation.invited_student_id == st.id)
        .order_by(TeamInvitation.created_at.desc())
        .all()
    )

    active_project = get_student_active_project(db, st.id)

    return {
        "my_student_id": st.id,
        "my_academic_year": st.academic_year,
        "my_specialization": st.specialization,
        "in_team": team_data is not None,
        "has_active_project": active_project is not None,
        "active_project_id": active_project.id if active_project else None,
        "active_project_title": active_project.title if active_project else None,
        "can_create_team": team_data is None,
        "can_create_project": active_project is None,
        "team": team_data,
        "incoming_invitations": [
            {
                "id": inv.id,
                "team_id": inv.team_id,
                "team_name": inv.team.name,
                "team_max_size": inv.team.max_size,
                "inviter_name": inv.inviter.user.full_name,
                "inviter_specialization": inv.inviter.specialization,
                "inviter_skills": inv.inviter.technical_skills,
                "message": inv.message,
                "status": inv.status,
                "created_at": inv.created_at.isoformat(),
            }
            for inv in incoming
        ],
    }


@router.get("/available-students")
def list_available_students_for_team(
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
) -> list:
    """List registered students who are NOT in any team and do NOT already have an active project."""
    me = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not me:
        return []

    busy_team_ids = {m.student_id for m in db.query(TeamMember.student_id).all()}
    busy_proj_ids = {p.student_id for p in db.query(Project.student_id).all()}
    excluded_ids = busy_team_ids | busy_proj_ids | {me.id}

    q = (
        db.query(Student)
        .options(joinedload(Student.user))
        .join(User)
        .filter(User.is_active.is_(True))
    )
    if excluded_ids:
        q = q.filter(~Student.id.in_(excluded_ids))

    if search and search.strip():
        like = f"%{search.strip()}%"
        q = q.filter(
            (User.full_name.ilike(like))
            | (Student.student_number.ilike(like))
            | (Student.specialization.ilike(like))
        )

    students = q.order_by(User.full_name).limit(100).all()
    # Enforce same level (Master/Licence) and exact same specialization
    eligible = [s for s in students if _check_same_cohort(me, s) is None][:50]

    # Student-Team Matching: compute complementary skills + shared interests synergy
    my_skills_lower = {sk.strip().lower() for sk in (me.technical_skills or []) if sk.strip()}
    my_interests_lower = {ri.strip().lower() for ri in (me.research_interests or []) if ri.strip()}
    active_proj = get_student_active_project(db, me.id)
    proj_needed_lower = (
        {
            sk.strip().lower()
            for sk in ((active_proj.extracted_skills or []) + (active_proj.preferred_technologies or []))
            if sk.strip()
        }
        if active_proj
        else set()
    )

    out = []
    for s in eligible:
        cand_skills = [sk.strip() for sk in (s.technical_skills or []) if sk.strip()]
        cand_interests = [ri.strip() for ri in (s.research_interests or []) if ri.strip()]
        complementary = [sk for sk in cand_skills if sk.lower() not in my_skills_lower]
        shared_sk = [sk for sk in cand_skills if sk.lower() in my_skills_lower]
        shared_ri = [ri for ri in cand_interests if ri.lower() in my_interests_lower]
        project_fills = [sk for sk in complementary if sk.lower() in proj_needed_lower]

        comp_score = min(1.0, len(complementary) / max(1, min(4, len(cand_skills) or 1)))
        synergy_score = min(1.0, (len(shared_ri) * 0.6 + len(shared_sk) * 0.4) / 2.5)
        proj_bonus = 0.15 if project_fills else 0.0
        raw_score = 0.55 * comp_score + 0.35 * synergy_score + 0.10 + proj_bonus
        match_score = round(min(98.0, max(45.0, raw_score * 100.0)), 1)

        reasons: List[str] = []
        if project_fills:
            reasons.append(f"Couvre des compétences manquantes du projet : {', '.join(project_fills[:3])}")
        elif complementary:
            reasons.append(f"Compétences complémentaires : {', '.join(complementary[:3])}")
        if shared_ri:
            reasons.append(f"Intérêts communs : {', '.join(shared_ri[:2])}")
        elif shared_sk:
            reasons.append(f"Socle technique partagé : {', '.join(shared_sk[:2])}")
        if not reasons:
            reasons.append(f"Même spécialité ({s.specialization})")

        out.append(
            {
                "student_id": s.id,
                "full_name": s.user.full_name,
                "student_number": s.student_number,
                "academic_year": s.academic_year,
                "specialization": s.specialization,
                "technical_skills": cand_skills,
                "research_interests": cand_interests,
                "team_match_score": match_score,
                "complementary_skills": complementary[:5],
                "shared_interests": shared_ri[:3],
                "match_reason": " · ".join(reasons),
            }
        )

    out.sort(key=lambda x: (-x["team_match_score"], x["full_name"]))
    return out


@router.post("", status_code=201)
def create_team(
    payload: CreateTeamRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
) -> dict:
    assert_phase_open(db, "team_formation")
    st = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not st:
        raise HTTPException(status_code=404, detail="Profil étudiant introuvable.")

    if (
        db.query(TeamMember).filter(TeamMember.student_id == st.id).first()
        or db.query(ProjectTeam).filter(ProjectTeam.leader_student_id == st.id).first()
    ):
        raise HTTPException(
            status_code=409,
            detail="Vous avez déjà créé ou rejoint un groupe PFE. Un étudiant ne peut pas créer un second groupe.",
        )

    existing_proj = get_student_active_project(db, st.id)
    if existing_proj:
        raise HTTPException(
            status_code=409,
            detail=(
                f"Vous disposez déjà d'un projet PFE actif (« {existing_proj.title} »). "
                "Vous ne pouvez plus créer un nouveau groupe."
            ),
        )

    team = ProjectTeam(
        name=payload.name.strip(),
        leader_student_id=st.id,
        max_size=payload.max_size,
    )
    try:
        db.add(team)
        db.flush()

        db.add(TeamMember(team_id=team.id, student_id=st.id, role="LEADER"))

        # If the leader already created an individual project before forming the group, attach it to this team!
        existing_proj = db.query(Project).filter(Project.student_id == st.id).first()
        if existing_proj:
            existing_proj.team_id = team.id
            existing_proj.project_type = (
                ProjectType.INDIVIDUAL.value if payload.max_size == 1 else ProjectType.TEAM.value
            )
            existing_proj.team_member_names = [current_user.full_name]

        # Cancel any pending invitations sent to this student since they now lead their own team
        db.execute(
            update(TeamInvitation)
            .where(
                TeamInvitation.invited_student_id == st.id,
                TeamInvitation.status == "PENDING",
            )
            .values(status="CANCELLED", responded_at=datetime.now(timezone.utc))
        )

        db.add(
            AuditLog(
                user_id=current_user.id,
                action="TEAM_CREATED",
                entity_type="ProjectTeam",
                entity_id=team.id,
                details={"name": team.name, "max_size": team.max_size},
            )
        )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Vous avez déjà créé ou rejoint un groupe PFE. Un étudiant ne peut pas créer un second groupe.",
        )
    return _serialize_team(db, team)


@router.post("/{team_id}/invite", status_code=201)
def invite_student_to_team(
    team_id: int,
    payload: InviteStudentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
) -> dict:
    assert_phase_open(db, "team_formation")
    me = db.query(Student).filter(Student.user_id == current_user.id).first()
    team = db.query(ProjectTeam).filter(ProjectTeam.id == team_id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Groupe introuvable.")
    if team.leader_student_id != me.id:
        raise HTTPException(status_code=403, detail="Seul le chef de groupe peut inviter un coéquipier.")

    current_members = db.query(TeamMember).filter(TeamMember.team_id == team.id).count()
    if current_members >= team.max_size:
        raise HTTPException(
            status_code=400,
            detail=f"Le groupe est déjà complet ({current_members}/{team.max_size}).",
        )

    target = (
        db.query(Student)
        .options(joinedload(Student.user))
        .filter(Student.id == payload.invited_student_id)
        .first()
    )
    if not target:
        raise HTTPException(status_code=404, detail="Étudiant introuvable.")
    if target.id == me.id:
        raise HTTPException(status_code=400, detail="Vous êtes déjà membre de ce groupe.")

    if db.query(TeamMember).filter(TeamMember.student_id == target.id).first():
        raise HTTPException(
            status_code=409,
            detail=f"{target.user.full_name} appartient déjà à un autre groupe PFE.",
        )
    if db.query(Project).filter(Project.student_id == target.id).first():
        raise HTTPException(
            status_code=409,
            detail=f"{target.user.full_name} possède déjà son propre projet PFE.",
        )

    cohort_err = _check_same_cohort(me, target)
    if cohort_err:
        raise HTTPException(status_code=400, detail=cohort_err)

    dup = (
        db.query(TeamInvitation)
        .filter_by(team_id=team.id, invited_student_id=target.id, status="PENDING")
        .first()
    )
    if dup:
        raise HTTPException(status_code=409, detail="Une invitation en attente existe déjà pour cet étudiant.")

    inv = TeamInvitation(
        team_id=team.id,
        inviter_student_id=me.id,
        invited_student_id=target.id,
        message=payload.message.strip() or f"Je vous invite à rejoindre mon groupe PFE « {team.name} ».",
        status="PENDING",
    )
    db.add(inv)
    db.flush()

    db.add(
        Notification(
            user_id=target.user_id,
            title="Invitation à rejoindre un groupe PFE",
            message=f"{current_user.full_name} vous invite à rejoindre le groupe « {team.name} ». Acceptez dans l'onglet « Mon Groupe ».",
        )
    )
    db.commit()
    return {"id": inv.id, "status": inv.status}


@router.post("/invitations/{invitation_id}/respond")
def respond_to_team_invitation(
    invitation_id: int,
    payload: RespondInvitationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
) -> dict:
    me = db.query(Student).filter(Student.user_id == current_user.id).first()
    inv = (
        db.query(TeamInvitation)
        .options(
            joinedload(TeamInvitation.team),
            joinedload(TeamInvitation.inviter).joinedload(Student.user),
        )
        .filter(TeamInvitation.id == invitation_id, TeamInvitation.invited_student_id == me.id)
        .first()
    )
    if not inv:
        raise HTTPException(status_code=404, detail="Invitation introuvable.")
    if inv.status != "PENDING":
        raise HTTPException(status_code=400, detail=f"Cette invitation n'est plus en attente ({inv.status}).")

    now = datetime.now(timezone.utc)

    if payload.decision == "DECLINED":
        inv.status = "DECLINED"
        inv.responded_at = now
        db.add(
            Notification(
                user_id=inv.inviter.user_id,
                title="Invitation de groupe déclinée",
                message=f"{current_user.full_name} a décliné l'invitation au groupe « {inv.team.name} ».",
            )
        )
        db.commit()
        return {"id": inv.id, "status": inv.status}

    # ACCEPTING — strict transactional lock: cannot already be in a team or own a project
    assert_phase_open(db, "team_formation")
    if db.query(TeamMember).filter(TeamMember.student_id == me.id).first():
        raise HTTPException(
            status_code=409,
            detail="Vous appartenez déjà à un autre groupe PFE.",
        )
    if db.query(Project).filter(Project.student_id == me.id).first():
        raise HTTPException(
            status_code=409,
            detail="Vous possédez déjà un projet PFE individuel. Impossible de rejoindre un autre groupe.",
        )

    cohort_err = _check_same_cohort(inv.inviter, me)
    if cohort_err:
        raise HTTPException(status_code=400, detail=cohort_err)

    current_count = db.query(TeamMember).filter(TeamMember.team_id == inv.team_id).count()
    if current_count >= inv.team.max_size:
        raise HTTPException(status_code=409, detail="Ce groupe est déjà complet.")

    inv.status = "ACCEPTED"
    inv.responded_at = now
    db.add(TeamMember(team_id=inv.team_id, student_id=me.id, role="MEMBER"))

    # Auto-cancel all other pending invitations to this student
    db.execute(
        update(TeamInvitation)
        .where(
            TeamInvitation.invited_student_id == me.id,
            TeamInvitation.id != inv.id,
            TeamInvitation.status == "PENDING",
        )
        .values(status="CANCELLED", responded_at=now)
    )

    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Vous êtes déjà membre d'un groupe PFE.")

    # Synchronize team_member_names on any existing shared project of this team
    shared_proj = db.query(Project).filter(Project.team_id == inv.team_id).first()
    if shared_proj:
        all_members = (
            db.query(TeamMember)
            .options(joinedload(TeamMember.student).joinedload(Student.user))
            .filter(TeamMember.team_id == inv.team_id)
            .all()
        )
        shared_proj.project_type = ProjectType.TEAM.value
        shared_proj.team_member_names = [m.student.user.full_name for m in all_members]

    db.add(
        Notification(
            user_id=inv.inviter.user_id,
            title="Coéquipier ajouté à votre groupe PFE",
            message=f"{current_user.full_name} a accepté votre invitation et rejoint le groupe « {inv.team.name} ».",
        )
    )
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="TEAM_INVITATION_ACCEPTED",
            entity_type="ProjectTeam",
            entity_id=inv.team_id,
            details={"student_id": me.id},
        )
    )
    db.commit()
    return {"id": inv.id, "status": inv.status, "team_id": inv.team_id}


@router.post("/invitations/{invitation_id}/cancel")
def cancel_team_invitation(
    invitation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
) -> dict:
    me = db.query(Student).filter(Student.user_id == current_user.id).first()
    inv = (
        db.query(TeamInvitation)
        .filter(TeamInvitation.id == invitation_id, TeamInvitation.inviter_student_id == me.id)
        .first()
    )
    if not inv:
        raise HTTPException(status_code=404, detail="Invitation introuvable.")
    if inv.status != "PENDING":
        raise HTTPException(status_code=400, detail="Seule une invitation en attente peut être annulée.")
    inv.status = "CANCELLED"
    inv.responded_at = datetime.now(timezone.utc)
    db.commit()
    return {"id": inv.id, "status": inv.status}


class AdminAddTeamMemberPayload(BaseModel):
    student_id: int
    reason: str = Field(default="Ajustement approuvé par le responsable du département", max_length=400)


@router.get("/admin/all")
def list_all_teams_admin(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> list:
    """List all formal PFE groups for the Responsable du département."""
    teams = db.query(ProjectTeam).order_by(ProjectTeam.created_at.desc()).all()
    return [_serialize_team(db, t) for t in teams]


@router.post("/admin/{team_id}/members")
def admin_add_team_member(
    team_id: int,
    payload: AdminAddTeamMemberPayload,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Responsable du département adds an available student to an existing group (audited)."""
    team = db.query(ProjectTeam).filter(ProjectTeam.id == team_id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Groupe introuvable.")
    target = (
        db.query(Student)
        .options(joinedload(Student.user))
        .filter(Student.id == payload.student_id)
        .first()
    )
    if not target:
        raise HTTPException(status_code=404, detail="Étudiant introuvable.")

    current_members = db.query(TeamMember).filter(TeamMember.team_id == team.id).all()
    if len(current_members) >= team.max_size:
        raise HTTPException(status_code=409, detail=f"Ce groupe est déjà complet ({len(current_members)}/{team.max_size}).")
    if db.query(TeamMember).filter(TeamMember.student_id == target.id).first():
        raise HTTPException(status_code=409, detail="Cet étudiant appartient déjà à un groupe PFE.")
    if db.query(Project).filter(Project.student_id == target.id).first():
        raise HTTPException(status_code=409, detail="Cet étudiant possède déjà un projet PFE actif.")

    db.add(TeamMember(team_id=team.id, student_id=target.id, role="MEMBER"))
    db.flush()

    shared_proj = db.query(Project).filter(Project.team_id == team.id).first()
    if shared_proj:
        all_m = (
            db.query(TeamMember)
            .options(joinedload(TeamMember.student).joinedload(Student.user))
            .filter(TeamMember.team_id == team.id)
            .all()
        )
        shared_proj.project_type = ProjectType.TEAM.value
        shared_proj.team_member_names = [m.student.user.full_name for m in all_m]

    db.add(
        Notification(
            user_id=target.user_id,
            title="Affectation à un groupe PFE (Département)",
            message=f"Le responsable du département vous a ajouté au groupe « {team.name} ». Motif : {payload.reason}",
        )
    )
    db.add(
        AuditLog(
            user_id=admin.id,
            action="ADMIN_TEAM_MEMBER_ADDED",
            entity_type="ProjectTeam",
            entity_id=team.id,
            details={"student_id": target.id, "student_name": target.user.full_name, "reason": payload.reason},
        )
    )
    db.commit()
    return _serialize_team(db, team)


@router.delete("/admin/{team_id}/members/{student_id}")
def admin_remove_team_member(
    team_id: int,
    student_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Responsable du département removes a student from a group (audited, keeps at least 1 member)."""
    team = db.query(ProjectTeam).filter(ProjectTeam.id == team_id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Groupe introuvable.")
    members = (
        db.query(TeamMember)
        .options(joinedload(TeamMember.student).joinedload(Student.user))
        .filter(TeamMember.team_id == team.id)
        .all()
    )
    if len(members) <= 1:
        raise HTTPException(status_code=400, detail="Impossible de retirer le dernier membre d'un groupe.")

    target_m = next((m for m in members if m.student_id == student_id), None)
    if not target_m:
        raise HTTPException(status_code=404, detail="Cet étudiant ne fait pas partie de ce groupe.")

    removed_name = target_m.student.user.full_name
    removed_uid = target_m.student.user_id
    db.delete(target_m)
    db.flush()

    remaining = [m for m in members if m.student_id != student_id]
    if team.leader_student_id == student_id and remaining:
        new_leader = remaining[0]
        team.leader_student_id = new_leader.student_id
        new_leader.role = "LEADER"

    shared_proj = db.query(Project).filter(Project.team_id == team.id).first()
    if shared_proj:
        shared_proj.team_member_names = [m.student.user.full_name for m in remaining]
        if shared_proj.student_id == student_id and team.leader_student_id:
            shared_proj.student_id = team.leader_student_id

    db.add(
        Notification(
            user_id=removed_uid,
            title="Retrait d'un groupe PFE (Département)",
            message=f"Le responsable du département a validé votre retrait du groupe « {team.name} ».",
        )
    )
    db.add(
        AuditLog(
            user_id=admin.id,
            action="ADMIN_TEAM_MEMBER_REMOVED",
            entity_type="ProjectTeam",
            entity_id=team.id,
            details={"student_id": student_id, "student_name": removed_name},
        )
    )
    db.commit()
    return _serialize_team(db, team)
