"""Projects module: CRUD, AI requirement analysis, milestones, and defense eligibility."""
from __future__ import annotations

from datetime import date, datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import update
from sqlalchemy.orm import Session, joinedload

from app.ai.analyzer import ProjectAnalyzer
from app.core.calendar_rules import assert_phase_open
from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.domain.enums import (
    MilestoneStatus,
    ProjectStatus,
    ProjectType,
    ProjectVisibility,
    UserRole,
)
from app.models.entities import (
    AuditLog,
    DepartmentMatchingConfig,
    JuryAssignment,
    Notification,
    Professor,
    Project,
    ProjectMilestone,
    ProjectTeam,
    Student,
    TeamMember,
    User,
)
from app.modules.academic_config.service import load_department_taxonomy, sync_project_taxonomies
from app.modules.teams.router import get_student_active_project, student_can_access_project

router = APIRouter(prefix="/projects", tags=["Projets PFE"])
analyzer = ProjectAnalyzer()


class AnalyzeProjectRequest(BaseModel):
    title: str = Field(default="", max_length=220)
    description: str = Field(min_length=10)
    domain: Optional[str] = None


class ProjectCreateRequest(BaseModel):
    title: str = Field(min_length=5, max_length=220)
    description: str = Field(min_length=15)
    domain: Optional[str] = None
    subdomain: Optional[str] = None
    extracted_skills: Optional[List[str]] = None
    preferred_technologies: List[str] = Field(default_factory=list)
    research_interests: List[str] = Field(default_factory=list)
    project_type: ProjectType = ProjectType.INDIVIDUAL
    team_member_names: List[str] = Field(default_factory=list)
    visibility: ProjectVisibility = ProjectVisibility.PRIVATE


class ProjectUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=5, max_length=220)
    description: Optional[str] = Field(default=None, min_length=15)
    domain: Optional[str] = None
    subdomain: Optional[str] = None
    extracted_skills: Optional[List[str]] = None
    preferred_technologies: Optional[List[str]] = None
    research_interests: Optional[List[str]] = None
    visibility: Optional[ProjectVisibility] = None
    project_type: Optional[ProjectType] = None


class ProjectStatusAdminUpdate(BaseModel):
    status: ProjectStatus
    defense_eligible: bool


class AdminProjectCreateRequest(BaseModel):
    student_ids: List[int] = Field(min_length=1, max_length=4)
    title: str = Field(min_length=5, max_length=220)
    description: str = Field(min_length=10)
    domain: Optional[str] = None
    extracted_skills: Optional[List[str]] = None
    supervisor_id: Optional[int] = None


class MilestoneUpdateRequest(BaseModel):
    status: MilestoneStatus
    progress_pct: Optional[int] = Field(default=None, ge=0, le=100)
    deliverable_link: Optional[str] = Field(default=None, max_length=300)
    student_note: Optional[str] = None
    professor_feedback: Optional[str] = None


def _serialize_project(p: Project) -> dict:
    today = date.today()
    sorted_ms = sorted(p.milestones, key=lambda x: x.order_index)
    ms_list = []
    delayed_count = 0
    for m in sorted_ms:
        is_delayed = bool(
            m.due_date is not None and m.due_date < today and m.status != MilestoneStatus.APPROVED.value
        )
        if is_delayed:
            delayed_count += 1
        ms_list.append(
            {
                "id": m.id,
                "title": m.title,
                "description": m.description,
                "order_index": m.order_index,
                "due_date": m.due_date.isoformat() if m.due_date else None,
                "status": m.status,
                "progress_pct": m.progress_pct,
                "deliverable_link": m.deliverable_link,
                "is_delayed": is_delayed,
                "student_note": m.student_note,
                "professor_feedback": m.professor_feedback,
                "submitted_at": m.submitted_at.isoformat() if m.submitted_at else None,
                "reviewed_at": m.reviewed_at.isoformat() if m.reviewed_at else None,
            }
        )

    overall_progress = round(sum(m["progress_pct"] for m in ms_list) / len(ms_list)) if ms_list else 0

    # Mathematical Expected Progress based strictly on real milestone due dates (never AI-fabricated)
    expected_vals: List[float] = []
    prev_due: Optional[date] = p.created_at.date() if p.created_at else None
    for m in sorted_ms:
        if m.due_date is None:
            expected_vals.append(0.0)
            continue
        if today >= m.due_date:
            expected_vals.append(100.0)
        elif prev_due is not None and today > prev_due and m.due_date > prev_due:
            span = (m.due_date - prev_due).days
            elapsed = (today - prev_due).days
            expected_vals.append(max(0.0, min(100.0, (elapsed / span) * 100.0)))
        else:
            expected_vals.append(0.0)
        prev_due = m.due_date
    expected_progress = round(sum(expected_vals) / len(expected_vals)) if expected_vals else 0
    progress_delta = overall_progress - expected_progress
    if delayed_count > 0 or progress_delta <= -10:
        schedule_pace = "BEHIND"
    elif progress_delta >= 10:
        schedule_pace = "AHEAD"
    else:
        schedule_pace = "ON_SCHEDULE"

    revision_count = sum(1 for m in ms_list if m["status"] == MilestoneStatus.REVISION_REQUESTED.value)
    if delayed_count > 0:
        health_status = "DELAYED"
    elif revision_count > 0 or schedule_pace == "BEHIND":
        health_status = "AT_RISK"
    else:
        health_status = "ON_TRACK"

    return {
        "id": p.id,
        "student_id": p.student_id,
        "team_id": p.team_id,
        "student_name": p.student.user.full_name if p.student and p.student.user else "",
        "student_number": p.student.student_number if p.student else "",
        "title": p.title,
        "description": p.description,
        "domain": p.domain,
        "subdomain": p.subdomain,
        "extracted_skills": p.extracted_skills,
        "preferred_technologies": p.preferred_technologies,
        "research_interests": p.research_interests,
        "project_type": p.project_type,
        "team_member_names": p.team_member_names,
        "status": p.status,
        "visibility": p.visibility,
        "supervisor_id": p.supervisor_id,
        "supervisor_name": p.supervisor.user.full_name if p.supervisor and p.supervisor.user else None,
        "supervisor_email": p.supervisor.user.email if p.supervisor and p.supervisor.user else None,
        "supervisor_specialization": p.supervisor.academic_specialization if p.supervisor else None,
        "defense_eligible": p.defense_eligible,
        "overall_progress_pct": overall_progress,
        "expected_progress_pct": expected_progress,
        "progress_delta_pct": progress_delta,
        "schedule_pace": schedule_pace,
        "delayed_milestones_count": delayed_count,
        "health_status": health_status,
        "milestones": ms_list,
        "created_at": p.created_at.isoformat(),
    }


@router.post("/analyze")
def analyze_project_description(
    payload: AnalyzeProjectRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    """Analyze a project title/description (FR or EN) using DB department taxonomy when available."""
    dept_id = current_user.department_id
    if dept_id is None and current_user.student_profile:
        dept_id = current_user.student_profile.department_id
    elif dept_id is None and current_user.professor_profile:
        dept_id = current_user.professor_profile.department_id
    db_taxonomy = load_department_taxonomy(db, dept_id)
    result = analyzer.analyze(
        payload.title,
        payload.description,
        user_domain=payload.domain,
        db_taxonomy=db_taxonomy,
    )
    return result.to_dict()


@router.post("", status_code=201)
def create_project(
    payload: ProjectCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
) -> dict:
    assert_phase_open(db, "project_selection")
    st = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not st:
        raise HTTPException(status_code=404, detail="Profil étudiant introuvable.")

    # Strict single-project integrity: a student (individually or via their team) can only have ONE active PFE project
    existing_active = get_student_active_project(db, st.id)
    if existing_active:
        raise HTTPException(
            status_code=409,
            detail=f"Vous disposez déjà d'un projet PFE actif (« {existing_active.title} »). Un étudiant ou un groupe ne peut pas créer un second projet.",
        )

    membership = db.query(TeamMember).filter(TeamMember.student_id == st.id).first()
    team_id = membership.team_id if membership else None
    resolved_project_type = ProjectType.TEAM.value if team_id else payload.project_type.value
    resolved_member_names = payload.team_member_names
    if team_id:
        all_members = (
            db.query(TeamMember)
            .options(joinedload(TeamMember.student).joinedload(Student.user))
            .filter(TeamMember.team_id == team_id)
            .order_by(TeamMember.joined_at)
            .all()
        )
        resolved_member_names = [m.student.user.full_name for m in all_members]

    # Run AI analysis to populate any unspecified domain/skills while honoring student edits
    db_taxonomy = load_department_taxonomy(db, st.department_id)
    analysis = analyzer.analyze(
        payload.title,
        payload.description,
        user_domain=payload.domain,
        db_taxonomy=db_taxonomy,
    )
    domain = payload.domain.strip() if payload.domain and payload.domain.strip() else analysis.main_domain
    subdomain = payload.subdomain if payload.subdomain is not None else analysis.subdomain
    skills = (
        [s.strip() for s in payload.extracted_skills if s.strip()]
        if payload.extracted_skills is not None
        else analysis.technical_skills
    )
    tech = (
        [t.strip() for t in payload.preferred_technologies if t.strip()]
        if payload.preferred_technologies
        else (analysis.programming_languages + analysis.frameworks)
    )
    research = (
        [r.strip() for r in payload.research_interests if r.strip()]
        if payload.research_interests
        else analysis.research_areas
    )

    proj = Project(
        student_id=st.id,
        department_id=st.department_id,
        level_id=st.level_id,
        program_id=st.program_id,
        team_id=team_id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        domain=domain,
        subdomain=subdomain,
        extracted_skills=list(dict.fromkeys(skills)),
        preferred_technologies=list(dict.fromkeys(tech)),
        research_interests=list(dict.fromkeys(research)),
        project_type=resolved_project_type,
        team_member_names=resolved_member_names,
        status=ProjectStatus.SUBMITTED.value,
        visibility=payload.visibility.value,
        defense_eligible=False,
    )
    db.add(proj)
    db.flush()
    sync_project_taxonomies(db, proj)
    db.commit()
    proj = (
        db.query(Project)
        .options(
            joinedload(Project.student).joinedload(Student.user),
            joinedload(Project.supervisor).joinedload(Professor.user),
            joinedload(Project.milestones),
        )
        .filter(Project.id == proj.id)
        .first()
    )
    return _serialize_project(proj)


@router.post("/admin", status_code=201)
def admin_create_preassigned_project(
    payload: AdminProjectCreateRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Admin creates a pre-formed group + approved project directly (even when student team/topic phases are closed)."""
    students = (
        db.query(Student)
        .options(joinedload(Student.user))
        .filter(Student.id.in_(payload.student_ids))
        .all()
    )
    if len(students) != len(set(payload.student_ids)):
        raise HTTPException(status_code=404, detail="Un ou plusieurs étudiants introuvables.")

    by_id = {s.id: s for s in students}
    ordered_students = [by_id[sid] for sid in payload.student_ids]
    for st in ordered_students:
        if get_student_active_project(db, st.id):
            raise HTTPException(
                status_code=409,
                detail=f"{st.user.full_name} possède déjà un projet PFE actif.",
            )

    leader = ordered_students[0]

    # Validate supervisor eligibility, department rules, and remaining capacity BEFORE mutating DB
    sup = None
    if payload.supervisor_id is not None:
        sup = (
            db.query(Professor)
            .options(joinedload(Professor.user))
            .filter(Professor.id == payload.supervisor_id)
            .first()
        )
        if not sup:
            raise HTTPException(status_code=404, detail="Encadrant introuvable.")
        if not sup.user or not sup.user.is_active:
            raise HTTPException(status_code=400, detail="Le compte de cet enseignant est désactivé.")
        if not sup.availability:
            raise HTTPException(
                status_code=409,
                detail=f"{sup.user.full_name} n'est actuellement pas disponible pour de nouveaux encadrements.",
            )
        if leader.department_id is not None and sup.department_id is not None and sup.department_id != leader.department_id:
            dmc = db.query(DepartmentMatchingConfig).filter_by(department_id=leader.department_id).first()
            if dmc and not dmc.allow_cross_department_supervisors:
                raise HTTPException(
                    status_code=400,
                    detail="L'encadrement inter-département est désactivé pour ce département.",
                )
        if sup.current_supervision_count >= sup.maximum_supervision_capacity:
            raise HTTPException(
                status_code=409,
                detail=(
                    f"Capacité maximale d'encadrement atteinte pour {sup.user.full_name} "
                    f"({sup.current_supervision_count}/{sup.maximum_supervision_capacity})."
                ),
            )

    team_id = None
    proj_type = ProjectType.INDIVIDUAL.value
    try:
        if len(ordered_students) > 1:
            team = ProjectTeam(
                name=f"Groupe {' & '.join(s.user.full_name.split()[0] for s in ordered_students[:2])}"[:120],
                leader_student_id=leader.id,
                max_size=len(ordered_students),
            )
            db.add(team)
            db.flush()
            for idx, st in enumerate(ordered_students):
                db.add(TeamMember(team_id=team.id, student_id=st.id, role="LEADER" if idx == 0 else "MEMBER"))
            team_id = team.id
            proj_type = ProjectType.TEAM.value

        if sup is not None:
            # Atomic conditional increment protects against concurrent capacity overbooking
            cap_upd = db.execute(
                update(Professor)
                .where(
                    Professor.id == sup.id,
                    Professor.availability.is_(True),
                    Professor.current_supervision_count < Professor.maximum_supervision_capacity,
                )
                .values(current_supervision_count=Professor.current_supervision_count + 1)
            )
            if cap_upd.rowcount != 1:
                db.rollback()
                raise HTTPException(
                    status_code=409,
                    detail=f"Capacité maximale d'encadrement atteinte ou indisponibilité pour {sup.user.full_name}.",
                )

        db_taxonomy = load_department_taxonomy(db, leader.department_id)
        analysis = analyzer.analyze(
            payload.title,
            payload.description,
            user_domain=payload.domain,
            db_taxonomy=db_taxonomy,
        )
        proj = Project(
            student_id=leader.id,
            department_id=leader.department_id,
            level_id=leader.level_id,
            program_id=leader.program_id,
            team_id=team_id,
            supervisor_id=sup.id if sup else None,
            title=payload.title.strip(),
            description=payload.description.strip(),
            domain=(payload.domain.strip() if payload.domain and payload.domain.strip() else analysis.main_domain),
            subdomain=analysis.subdomain,
            extracted_skills=list(dict.fromkeys(payload.extracted_skills or analysis.technical_skills)),
            preferred_technologies=list(dict.fromkeys(analysis.programming_languages + analysis.frameworks)),
            research_interests=list(dict.fromkeys(analysis.research_areas)),
            project_type=proj_type,
            team_member_names=[s.user.full_name for s in ordered_students],
            status=ProjectStatus.SUPERVISED.value if sup else ProjectStatus.SUBMITTED.value,
            visibility=ProjectVisibility.PUBLIC.value,
            defense_eligible=bool(sup),
        )
        db.add(proj)
        db.flush()
        sync_project_taxonomies(db, proj)
        db.add(
            AuditLog(
                user_id=admin.id,
                action="ADMIN_PREASSIGNED_PROJECT_CREATED",
                entity_type="Project",
                entity_id=proj.id,
                details={"student_ids": payload.student_ids, "supervisor_id": payload.supervisor_id},
            )
        )
        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise
    proj = (
        db.query(Project)
        .options(
            joinedload(Project.student).joinedload(Student.user),
            joinedload(Project.supervisor).joinedload(Professor.user),
            joinedload(Project.milestones),
        )
        .filter(Project.id == proj.id)
        .first()
    )
    return _serialize_project(proj)


@router.post("/admin/mark-supervised-defense-eligible")
def mark_all_supervised_projects_defense_eligible(
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Enable defense_eligible=True in bulk for all supervised projects ready for jury scheduling."""
    updated = 0
    rows = (
        db.query(Project)
        .filter(
            Project.supervisor_id.is_not(None),
            Project.defense_eligible.is_(False),
            Project.status != ProjectStatus.ARCHIVED.value,
        )
        .all()
    )
    for proj in rows:
        proj.defense_eligible = True
        updated += 1
    db.add(
        AuditLog(
            user_id=admin.id,
            action="BULK_DEFENSE_ELIGIBILITY_ENABLED",
            entity_type="Project",
            details={"updated_count": updated},
        )
    )
    db.commit()
    return {"updated_count": updated}


@router.get("")
def list_projects(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    domain: Optional[str] = Query(default=None),
    defense_eligible: Optional[bool] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list:
    q = db.query(Project).options(
        joinedload(Project.student).joinedload(Student.user),
        joinedload(Project.supervisor).joinedload(Professor.user),
        joinedload(Project.milestones),
    )

    if current_user.role == UserRole.STUDENT.value:
        st = db.query(Student).filter(Student.user_id == current_user.id).first()
        if not st:
            return []
        membership = db.query(TeamMember).filter(TeamMember.student_id == st.id).first()
        if membership:
            q = q.filter((Project.student_id == st.id) | (Project.team_id == membership.team_id))
        else:
            q = q.filter(Project.student_id == st.id)
    elif current_user.role == UserRole.PROFESSOR.value:
        prof = db.query(Professor).filter(Professor.user_id == current_user.id).first()
        prof_id = prof.id if prof else -1
        jury_proj_ids = [
            row[0]
            for row in db.query(JuryAssignment.project_id).filter(JuryAssignment.professor_id == prof_id).all()
        ]
        # Professors see projects they supervise, projects where they are assigned jury, OR opt-in public projects
        cond = (Project.supervisor_id == prof_id) | (Project.visibility == ProjectVisibility.PUBLIC.value)
        if jury_proj_ids:
            cond = cond | Project.id.in_(jury_proj_ids)
        q = q.filter(cond)
    elif current_user.role != UserRole.ADMIN.value:
        return []

    if status_filter:
        q = q.filter(Project.status == status_filter)
    if domain:
        q = q.filter(Project.domain.ilike(f"%{domain.strip()}%"))
    if defense_eligible is not None:
        q = q.filter(Project.defense_eligible.is_(defense_eligible))

    projects = q.order_by(Project.created_at.desc()).all()
    return [_serialize_project(p) for p in projects]


@router.get("/{project_id}")
def get_project_detail(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    proj = (
        db.query(Project)
        .options(
            joinedload(Project.student).joinedload(Student.user),
            joinedload(Project.supervisor).joinedload(Professor.user),
            joinedload(Project.milestones),
        )
        .filter(Project.id == project_id)
        .first()
    )
    if not proj:
        raise HTTPException(status_code=404, detail="Projet introuvable.")

    if current_user.role == UserRole.STUDENT.value:
        student = db.query(Student).filter(Student.user_id == current_user.id).first()
        if not student or not student_can_access_project(db, student.id, proj):
            raise HTTPException(status_code=403, detail="Accès refusé à ce projet.")
    elif current_user.role == UserRole.PROFESSOR.value:
        prof = db.query(Professor).filter(Professor.user_id == current_user.id).first()
        prof_id = prof.id if prof else -1
        has_req = any(r.professor_id == prof_id for r in proj.supervision_requests)
        is_jury = (
            db.query(JuryAssignment).filter_by(project_id=proj.id, professor_id=prof_id).first() is not None
        )
        if (
            proj.supervisor_id != prof_id
            and not is_jury
            and proj.visibility != ProjectVisibility.PUBLIC.value
            and not has_req
        ):
            raise HTTPException(status_code=403, detail="Accès refusé à ce projet privé.")
    elif current_user.role != UserRole.ADMIN.value:
        raise HTTPException(status_code=403, detail="Accès refusé à ce projet.")

    return _serialize_project(proj)


@router.put("/{project_id}")
def update_project(
    project_id: int,
    payload: ProjectUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.STUDENT, UserRole.ADMIN)),
) -> dict:
    proj = db.query(Project).filter(Project.id == project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Projet introuvable.")
    if current_user.role == UserRole.STUDENT.value:
        student = db.query(Student).filter(Student.user_id == current_user.id).first()
        if not student or not student_can_access_project(db, student.id, proj):
            raise HTTPException(status_code=403, detail="Vous ne pouvez modifier que vos propres projets ou celui de votre groupe.")

    for field_name in [
        "title",
        "description",
        "domain",
        "subdomain",
        "extracted_skills",
        "preferred_technologies",
        "research_interests",
    ]:
        val = getattr(payload, field_name)
        if val is not None:
            setattr(proj, field_name, val)
    if payload.visibility is not None:
        proj.visibility = payload.visibility.value
    if payload.project_type is not None:
        proj.project_type = payload.project_type.value

    db.commit()
    return get_project_detail(project_id=project_id, db=db, current_user=current_user)


@router.patch("/{project_id}/status")
def update_project_status_admin_or_prof(
    project_id: int,
    payload: ProjectStatusAdminUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.PROFESSOR)),
) -> dict:
    proj = db.query(Project).filter(Project.id == project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Projet introuvable.")
    if current_user.role == UserRole.PROFESSOR.value:
        prof = db.query(Professor).filter(Professor.user_id == current_user.id).first()
        if not prof or proj.supervisor_id != prof.id:
            raise HTTPException(status_code=403, detail="Seul l'encadrant ou l'administrateur peut modifier ce statut.")
    if payload.defense_eligible and proj.supervisor_id is None:
        raise HTTPException(status_code=400, detail="Un projet doit avoir un encadrant confirmé pour être éligible à la soutenance.")

    proj.status = payload.status.value
    proj.defense_eligible = payload.defense_eligible
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="PROJECT_STATUS_UPDATED",
            entity_type="Project",
            entity_id=proj.id,
            details={"status": proj.status, "defense_eligible": proj.defense_eligible},
        )
    )
    db.commit()
    return {"id": proj.id, "status": proj.status, "defense_eligible": proj.defense_eligible}


@router.patch("/{project_id}/milestones/{milestone_id}")
def update_milestone(
    project_id: int,
    milestone_id: int,
    payload: MilestoneUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    milestone = (
        db.query(ProjectMilestone)
        .join(Project)
        .filter(ProjectMilestone.id == milestone_id, ProjectMilestone.project_id == project_id)
        .first()
    )
    if not milestone:
        raise HTTPException(status_code=404, detail="Jalon introuvable.")

    proj = milestone.project
    if current_user.role == UserRole.STUDENT.value:
        student = db.query(Student).filter(Student.user_id == current_user.id).first()
        if not student or not student_can_access_project(db, student.id, proj):
            raise HTTPException(status_code=403, detail="Accès refusé.")
        if payload.status not in (MilestoneStatus.NOT_STARTED, MilestoneStatus.IN_PROGRESS, MilestoneStatus.SUBMITTED):
            raise HTTPException(status_code=400, detail="Un étudiant peut uniquement passer un jalon en cours ou soumis.")
        if payload.progress_pct is not None:
            raise HTTPException(
                status_code=403,
                detail="Seul l'encadrant est autorisé à définir le pourcentage d'avancement d'une étape du mémoire.",
            )
        milestone.status = payload.status.value
        if payload.deliverable_link is not None:
            milestone.deliverable_link = payload.deliverable_link.strip() or None
        if payload.student_note is not None:
            milestone.student_note = payload.student_note
        if payload.status == MilestoneStatus.SUBMITTED:
            milestone.submitted_at = datetime.now(timezone.utc)
    elif current_user.role == UserRole.PROFESSOR.value:
        prof = db.query(Professor).filter(Professor.user_id == current_user.id).first()
        if not prof or proj.supervisor_id != prof.id:
            raise HTTPException(status_code=403, detail="Seul l'encadrant peut évaluer ce jalon.")
        milestone.status = payload.status.value
        if payload.progress_pct is not None:
            milestone.progress_pct = payload.progress_pct
        elif payload.status == MilestoneStatus.APPROVED:
            milestone.progress_pct = 100
        elif payload.status == MilestoneStatus.REVISION_REQUESTED and milestone.progress_pct >= 100:
            milestone.progress_pct = 75
        if payload.professor_feedback is not None:
            milestone.professor_feedback = payload.professor_feedback
        milestone.reviewed_at = datetime.now(timezone.utc)

        # Notify the student owner AND every accepted member of the team/group
        notify_uids = [proj.student.user_id] if proj.student else []
        if proj.team_id is not None:
            t_members = (
                db.query(TeamMember)
                .options(joinedload(TeamMember.student))
                .filter(TeamMember.team_id == proj.team_id)
                .all()
            )
            for tm in t_members:
                if tm.student and tm.student.user_id not in notify_uids:
                    notify_uids.append(tm.student.user_id)
        fb_note = f" — Remarque : {milestone.professor_feedback}" if milestone.professor_feedback else ""
        for uid in notify_uids:
            db.add(
                Notification(
                    user_id=uid,
                    title=f"Avancement mis à jour ({milestone.progress_pct}%)",
                    message=(
                        f"{current_user.full_name} a mis à jour « {milestone.title} » : "
                        f"{milestone.progress_pct}% ({milestone.status}){fb_note}"
                    ),
                )
            )
    else:
        raise HTTPException(
            status_code=403,
            detail="L'administration consulte l'avancement en lecture seule ; seul l'encadrant évalue les étapes du mémoire.",
        )

    db.commit()
    return {
        "id": milestone.id,
        "status": milestone.status,
        "progress_pct": milestone.progress_pct,
        "deliverable_link": milestone.deliverable_link,
    }
