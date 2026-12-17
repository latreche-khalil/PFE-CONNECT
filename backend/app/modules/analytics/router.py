"""Real-time database-backed Academic Analytics & Audit Logs module."""
from __future__ import annotations

from collections import Counter
from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload

from app.core.audit_integrity import verify_audit_log_chain
from app.core.calendar_rules import (
    PHASE_FLAGS_CONFIG_KEY,
    calendar_config_key,
    detect_student_level,
    get_campaign_phases,
    get_pfe_calendar,
)
from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.domain.enums import RequestStatus, UserRole
from app.models.entities import (
    AuditLog,
    Department,
    JuryAssignment,
    Professor,
    Project,
    Room,
    Student,
    SupervisionRequest,
    SystemConfiguration,
    User,
)

router = APIRouter(prefix="/analytics", tags=["Analytique Académique"])

DEFAULT_ACADEMIC_SETTINGS = {
    "academic_year": "2026/2027",
    "department_name": "Département d'Informatique",
    "specializations": [
        "Licence 3 — SI",
        "Licence 3 — ISIL",
        "Master 2 — Intelligence Artificielle (IA)",
        "Master 2 — Sécurité Informatique",
        "Master 2 — Réseaux & Systèmes Distribués (RSD)",
        "Master 2 — Science des Données (Data Science)",
        "Master 2 — Génie Logiciel (GL)",
        "Master 2 — Systèmes d’Information (SI)",
    ],
    "min_students_per_group": 1,
    "max_students_per_group": 4,
    "max_projects_per_supervisor": 4,
    "jury_composition": ["PRESIDENT", "EXAMINER"],
    "defense_duration_minutes": 45,
    "enforce_same_specialization_team": True,
    "supervisor_only_milestone_progress": True,
    "admin_pedagogical_readonly": True,
    "require_audit_log_for_grades": True,
}


class AcademicSettingsPayload(BaseModel):
    academic_year: str = Field(min_length=4, max_length=32)
    department_name: str = Field(min_length=3, max_length=160)
    specializations: List[str] = Field(min_length=1)
    min_students_per_group: int = Field(ge=1, le=5)
    max_students_per_group: int = Field(ge=1, le=6)
    max_projects_per_supervisor: int = Field(ge=1, le=20)
    jury_composition: List[str] = Field(min_length=1)
    defense_duration_minutes: int = Field(ge=15, le=120)
    enforce_same_specialization_team: bool = True
    supervisor_only_milestone_progress: bool = True
    admin_pedagogical_readonly: bool = True
    require_audit_log_for_grades: bool = True


class CalendarPhasePayload(BaseModel):
    key: str = Field(min_length=2, max_length=60)
    label: str = Field(min_length=3, max_length=160)
    start_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    end_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    description: str = Field(default="", max_length=400)


class PfeCalendarUpdatePayload(BaseModel):
    level: str = Field(default="M2", pattern="^(L3|M2)$")
    enforce_deadlines: bool = False
    phases: List[CalendarPhasePayload] = Field(min_length=1)


class CampaignPhasesUpdatePayload(BaseModel):
    team_formation_open: bool = False
    topic_selection_open: bool = False
    supervisor_selection_open: bool = True
    defense_scheduling_open: bool = True
    grading_open: bool = True


@router.get("/admin-dashboard")
def get_admin_dashboard_analytics(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Compute all KPIs and visualization datasets strictly from persisted database records."""
    students_count = db.query(Student).count()
    profs = (
        db.query(Professor)
        .options(joinedload(Professor.user), joinedload(Professor.jury_assignments))
        .all()
    )
    projects = db.query(Project).all()
    requests = db.query(SupervisionRequest).all()
    jury_assignments = db.query(JuryAssignment).all()
    rooms_active = db.query(Room).filter(Room.is_active.is_(True)).count()

    total_sup_capacity = sum(p.maximum_supervision_capacity for p in profs)
    used_sup_capacity = sum(p.current_supervision_count for p in profs)
    available_sup_capacity = max(0, total_sup_capacity - used_sup_capacity)

    pending_requests = sum(1 for r in requests if r.status == RequestStatus.PENDING.value)
    accepted_requests = sum(1 for r in requests if r.status == RequestStatus.ACCEPTED.value)

    projects_awaiting_supervisor = sum(1 for p in projects if p.supervisor_id is None)
    projects_ready_for_defense = sum(1 for p in projects if p.defense_eligible)

    scheduled_project_ids = {a.project_id for a in jury_assignments}
    scheduled_defenses = len(scheduled_project_ids)
    unscheduled_defenses = sum(
        1 for p in projects if p.defense_eligible and p.id not in scheduled_project_ids
    )

    # 1. Projects by domain
    domain_counter = Counter(p.domain for p in projects)
    projects_by_domain = [
        {"domain": dom, "count": cnt}
        for dom, cnt in domain_counter.most_common()
    ]

    # 2. Supervision workload distribution
    supervision_workload = [
        {
            "professor_id": p.id,
            "name": p.user.full_name.replace(" [Fictif]", ""),
            "current": p.current_supervision_count,
            "capacity": p.maximum_supervision_capacity,
            "remaining": max(0, p.maximum_supervision_capacity - p.current_supervision_count),
        }
        for p in sorted(profs, key=lambda x: (-x.current_supervision_count, x.user.full_name))
    ]

    # 3. Project status distribution
    status_counter = Counter(p.status for p in projects)
    status_labels = {
        "DRAFT": "Brouillon",
        "SUBMITTED": "Soumis",
        "SUPERVISED": "Encadré",
        "IN_PROGRESS": "En cours",
        "READY_FOR_DEFENSE": "Prêt soutenance",
        "SCHEDULED": "Planifié",
        "DEFENDED": "Soutenu",
    }
    projects_by_status = [
        {"status": st, "label": status_labels.get(st, st), "count": cnt}
        for st, cnt in status_counter.items()
    ]

    # 4. Technical skill demand across all projects
    skill_counter: Counter = Counter()
    for p in projects:
        for sk in set((p.extracted_skills or []) + (p.preferred_technologies or [])):
            skill_counter[sk] += 1
    skill_demand = [
        {"skill": sk, "count": cnt}
        for sk, cnt in skill_counter.most_common(12)
    ]

    # 5. Jury workload distribution
    jury_workload = [
        {
            "professor_id": p.id,
            "name": p.user.full_name.replace(" [Fictif]", ""),
            "assigned": len(p.jury_assignments),
            "max_capacity": p.maximum_jury_capacity,
        }
        for p in sorted(profs, key=lambda x: (-len(x.jury_assignments), x.user.full_name))
    ]

    # 6. Compatibility score distribution across supervision requests
    buckets = {"<60%": 0, "60–74%": 0, "75–89%": 0, "90–100%": 0}
    for r in requests:
        if r.compatibility_score is None:
            continue
        if r.compatibility_score < 60:
            buckets["<60%"] += 1
        elif r.compatibility_score < 75:
            buckets["60–74%"] += 1
        elif r.compatibility_score < 90:
            buckets["75–89%"] += 1
        else:
            buckets["90–100%"] += 1
    matching_distribution = [{"range": k, "count": v} for k, v in buckets.items()]

    return {
        "kpis": {
            "total_students": students_count,
            "total_professors": len(profs),
            "registered_projects": len(projects),
            "pending_supervision_requests": pending_requests,
            "accepted_supervision_requests": accepted_requests,
            "total_supervision_capacity": total_sup_capacity,
            "available_supervision_capacity": available_sup_capacity,
            "projects_awaiting_supervisor": projects_awaiting_supervisor,
            "projects_ready_for_defense": projects_ready_for_defense,
            "scheduled_defenses": scheduled_defenses,
            "unscheduled_defenses": unscheduled_defenses,
            "active_rooms": rooms_active,
        },
        "charts": {
            "projects_by_domain": projects_by_domain,
            "supervision_workload": supervision_workload,
            "projects_by_status": projects_by_status,
            "skill_demand": skill_demand,
            "jury_workload": jury_workload,
            "matching_distribution": matching_distribution,
        },
    }


@router.get("/academic-settings")
def get_academic_settings(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    row = db.query(SystemConfiguration).filter_by(key="academic_settings").first()
    settings_data = dict(DEFAULT_ACADEMIC_SETTINGS)
    if row and isinstance(row.value, dict):
        settings_data.update(row.value)
    dept = db.query(Department).first()
    if dept and not (row and isinstance(row.value, dict) and row.value.get("department_name")):
        settings_data["department_name"] = dept.name
    jcfg = db.query(SystemConfiguration).filter_by(key="jury_config").first()
    if (
        jcfg
        and isinstance(jcfg.value, dict)
        and jcfg.value.get("required_roles")
        and not (row and isinstance(row.value, dict) and row.value.get("jury_composition"))
    ):
        settings_data["jury_composition"] = jcfg.value["required_roles"]
    return settings_data


@router.put("/academic-settings")
def update_academic_settings(
    payload: AcademicSettingsPayload,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    clean_specs = [s.strip() for s in payload.specializations if s.strip()]
    clean_roles = [r.strip().upper() for r in payload.jury_composition if r.strip()]
    min_grp = min(payload.min_students_per_group, payload.max_students_per_group)
    max_grp = max(payload.min_students_per_group, payload.max_students_per_group)

    new_val = {
        "academic_year": payload.academic_year.strip(),
        "department_name": payload.department_name.strip(),
        "specializations": clean_specs or DEFAULT_ACADEMIC_SETTINGS["specializations"],
        "min_students_per_group": min_grp,
        "max_students_per_group": max_grp,
        "max_projects_per_supervisor": payload.max_projects_per_supervisor,
        "jury_composition": clean_roles or ["PRESIDENT", "EXAMINER"],
        "defense_duration_minutes": payload.defense_duration_minutes,
        "enforce_same_specialization_team": payload.enforce_same_specialization_team,
        "supervisor_only_milestone_progress": payload.supervisor_only_milestone_progress,
        "admin_pedagogical_readonly": payload.admin_pedagogical_readonly,
        "require_audit_log_for_grades": payload.require_audit_log_for_grades,
    }

    row = db.query(SystemConfiguration).filter_by(key="academic_settings").first()
    if not row:
        row = SystemConfiguration(
            key="academic_settings",
            value=new_val,
        )
        db.add(row)
    else:
        row.value = new_val

    # Sync department name & jury composition cleanly
    dept = db.query(Department).first()
    if dept:
        dept.name = new_val["department_name"]
    jcfg = db.query(SystemConfiguration).filter_by(key="jury_config").first()
    if jcfg and isinstance(jcfg.value, dict):
        updated_jcfg = dict(jcfg.value)
        updated_jcfg["required_roles"] = new_val["jury_composition"]
        jcfg.value = updated_jcfg

    db.add(
        AuditLog(
            user_id=admin.id,
            action="ACADEMIC_SETTINGS_UPDATED",
            entity_type="SystemConfiguration",
            entity_id=None,
            details={
                "academic_year": new_val["academic_year"],
                "department_name": new_val["department_name"],
                "max_students_per_group": new_val["max_students_per_group"],
                "max_projects_per_supervisor": new_val["max_projects_per_supervisor"],
                "defense_duration_minutes": new_val["defense_duration_minutes"],
                "jury_composition": new_val["jury_composition"],
            },
        )
    )
    db.commit()
    return new_val


@router.get("/calendar")
def read_pfe_campaign_calendar(
    level: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    """Public (authenticated) read of the official PFE campaign calendar & live phase status (L3 or M2)."""
    target_level = level.upper() if level and level.upper() in ("L3", "M2") else None
    if not target_level and current_user.role == UserRole.STUDENT.value:
        st = db.query(Student).filter(Student.user_id == current_user.id).first()
        target_level = detect_student_level(st)
    return get_pfe_calendar(db, level=target_level or "M2")


@router.put("/calendar")
def update_pfe_campaign_calendar(
    payload: PfeCalendarUpdatePayload,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Responsable du département configures PFE campaign phase start/end dates and strict mode per level (L3/M2)."""
    from datetime import date as _date
    from fastapi import HTTPException

    clean_phases = []
    for p in payload.phases:
        try:
            s = _date.fromisoformat(p.start_date)
            e = _date.fromisoformat(p.end_date)
        except ValueError:
            raise HTTPException(
                status_code=400,
                detail=f"Date invalide pour la phase « {p.label} » (format attendu : AAAA-MM-JJ).",
            )
        if e < s:
            raise HTTPException(
                status_code=400,
                detail=f"La date de fin ({p.end_date}) ne peut pas précéder la date de début ({p.start_date}) pour « {p.label} ».",
            )
        clean_phases.append(
            {
                "key": p.key.strip(),
                "label": p.label.strip(),
                "start_date": p.start_date,
                "end_date": p.end_date,
                "description": p.description.strip(),
            }
        )

    lvl = payload.level.upper()
    cfg_key = calendar_config_key(lvl)
    new_val = {
        "level": lvl,
        "enforce_deadlines": payload.enforce_deadlines,
        "phases": clean_phases,
    }
    row = db.query(SystemConfiguration).filter_by(key=cfg_key).first()
    if not row:
        row = SystemConfiguration(key=cfg_key, value=new_val)
        db.add(row)
    else:
        row.value = new_val

    db.add(
        AuditLog(
            user_id=admin.id,
            action="PFE_CALENDAR_UPDATED",
            entity_type="SystemConfiguration",
            entity_id=None,
            details={
                "level": lvl,
                "enforce_deadlines": payload.enforce_deadlines,
                "phases_count": len(clean_phases),
            },
        )
    )
    db.commit()
    return get_pfe_calendar(db, level=lvl)


@router.get("/phases")
def read_campaign_phases(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> dict:
    """Return active campaign phase toggles for Student, Professor, and Admin portals."""
    return get_campaign_phases(db)


@router.put("/phases")
def update_campaign_phases(
    payload: CampaignPhasesUpdatePayload,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Open or close specific campaign phases (e.g. lock teams/topics while keeping supervision, jury scheduling, and grading active)."""
    new_val = payload.model_dump()
    row = db.query(SystemConfiguration).filter_by(key=PHASE_FLAGS_CONFIG_KEY).first()
    if not row:
        row = SystemConfiguration(key=PHASE_FLAGS_CONFIG_KEY, value=new_val)
        db.add(row)
    else:
        row.value = new_val

    db.add(
        AuditLog(
            user_id=admin.id,
            action="CAMPAIGN_PHASES_UPDATED",
            entity_type="SystemConfiguration",
            entity_id=None,
            details=new_val,
        )
    )
    db.commit()
    return get_campaign_phases(db)


@router.get("/audit-logs/verify")
def verify_audit_logs_integrity(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Verify the cryptographic SHA-256 hash chain across all append-only audit log entries."""
    return verify_audit_log_chain(db)


@router.get("/audit-logs")
def list_audit_logs(
    limit: int = Query(default=50, ge=1, le=200),
    category: Optional[str] = None,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> list:
    q = db.query(AuditLog).order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
    if category == "grades":
        q = q.filter(
            AuditLog.action.in_(
                [
                    "JURY_EVALUATION_SUBMITTED",
                    "JURY_EVALUATION_UPDATED",
                    "DEFENSE_RESULT_PRESIDENT_VERIFIED",
                    "DEFENSE_RESULT_APPROVED",
                    "ADMIN_DEFENSE_GRADE_RECORDED",
                    "BULK_DEFENSE_RESULTS_APPROVED",
                    "EVALUATION_RUBRIC_UPDATED",
                ]
            )
        )
    elif category == "settings":
        q = q.filter(
            AuditLog.action.in_(
                [
                    "ACADEMIC_SETTINGS_UPDATED",
                    "EVALUATION_RUBRIC_UPDATED",
                    "MATCHING_WEIGHTS_UPDATED",
                    "JURY_CONFIG_UPDATED",
                    "PFE_CALENDAR_UPDATED",
                ]
            )
        )
    logs = q.limit(limit).all()
    actor_ids = {l.user_id for l in logs if l.user_id is not None}
    users = db.query(User).filter(User.id.in_(actor_ids)).all() if actor_ids else []
    user_map = {u.id: (u.full_name, u.role) for u in users}
    return [
        {
            "id": l.id,
            "user_name": user_map.get(l.user_id, ("Système", "SYSTEM"))[0],
            "user_role": user_map.get(l.user_id, ("Système", "SYSTEM"))[1],
            "action": l.action,
            "entity_type": l.entity_type,
            "entity_id": l.entity_id,
            "details": l.details,
            "entry_hash": (l.entry_hash or "")[:12],
            "created_at": l.created_at.isoformat(),
        }
        for l in logs
    ]
