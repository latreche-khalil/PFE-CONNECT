"""Jury Management service: bridges database state with OR-Tools CP-SAT Jury & Defense Scheduler."""
from __future__ import annotations

from collections import defaultdict
from typing import Any, Dict, List, Optional, Set, Tuple

from sqlalchemy.orm import Session, joinedload

from app.ai.matcher import ProjectMatchInput
from app.domain.enums import ProjectStatus
from app.models.entities import (
    AuditLog,
    AvailabilitySlot,
    ConflictRestriction,
    DefenseSlot,
    JuryAssignment,
    Notification,
    OptimizationJob,
    Professor,
    Project,
    Room,
    Student,
    SystemConfiguration,
    TeamMember,
    User,
)
from app.modules.academic_config.service import load_department_taxonomy
from app.modules.supervisor_matching.service import (
    get_matching_weights,
    load_professor_candidates,
    matcher,
)
from app.optimization_engine.jury_scheduler import JuryAndDefenseScheduler, compute_schedule_diff
from app.optimization_engine.models import (
    ConflictInput,
    DefenseSlotInput,
    JuryConfig,
    JuryMemberAssignmentOut,
    ProfessorForJury,
    ProjectForJury,
    RoomInput,
    ScheduledDefenseOut,
)
from app.optimization_engine.validator import validate_jury_schedule

scheduler_engine = JuryAndDefenseScheduler()


def _detect_academic_level(student: Optional[Student], project: Optional[Project] = None) -> str:
    if project is not None and getattr(project, "level", None) is not None and project.level.code:
        code = project.level.code.upper()
        if "L3" in code or "LICENCE" in code:
            return "L3"
        if "M2" in code or "MASTER" in code:
            return "M2"
    if student is not None and getattr(student, "level", None) is not None and student.level.code:
        code = student.level.code.upper()
        if "L3" in code or "LICENCE" in code:
            return "L3"
        if "M2" in code or "MASTER" in code:
            return "M2"
    if not student:
        return "M2"
    text = f"{student.academic_year or ''} {student.specialization or ''}".lower()
    if "licence" in text or "l3" in text:
        return "L3"
    return "M2"


def _project_student_ids_map(db: Session, projects: List[Project]) -> Dict[int, List[int]]:
    team_ids = {p.team_id for p in projects if p.team_id is not None}
    members_by_team: Dict[int, List[int]] = defaultdict(list)
    if team_ids:
        for tm in db.query(TeamMember).filter(TeamMember.team_id.in_(team_ids)).all():
            members_by_team[tm.team_id].append(tm.student_id)
    result: Dict[int, List[int]] = {}
    for p in projects:
        sids: List[int] = [p.student_id] if p.student_id is not None else []
        if p.team_id is not None:
            for sid in members_by_team.get(p.team_id, []):
                if sid not in sids:
                    sids.append(sid)
        result[p.id] = sids
    return result


def load_jury_config(db: Session, overrides: Optional[Dict[str, Any]] = None) -> JuryConfig:
    cfg_row = db.query(SystemConfiguration).filter_by(key="jury_config").first()
    data = dict(cfg_row.value) if cfg_row and isinstance(cfg_row.value, dict) else {}
    if overrides:
        for k, v in overrides.items():
            if v is not None:
                data[k] = v

    return JuryConfig(
        required_roles=list(data.get("required_roles", ["PRESIDENT", "EXAMINER"])),
        licence_evaluators_count=int(data.get("licence_evaluators_count", 1)),
        master_evaluators_count=int(data.get("master_evaluators_count", 2)),
        max_defenses_per_room_slot=max(1, min(3, int(data.get("max_defenses_per_room_slot", 1)))),
        exclude_supervisor=bool(data.get("exclude_supervisor", True)),
        check_supervisor_slot_conflict=bool(data.get("check_supervisor_slot_conflict", True)),
        enforce_department_match=bool(data.get("enforce_department_match", False)),
        time_limit_seconds=int(data.get("default_time_limit_seconds", data.get("time_limit_seconds", 15))),
        weight_compatibility=int(data.get("weight_compatibility", 100)),
        weight_workload_balance=int(data.get("weight_workload_balance", 40)),
        weight_slot_compactness=int(data.get("weight_slot_compactness", 5)),
    )


def get_persisted_schedule(db: Session) -> Dict[str, Any]:
    """Read current persisted jury assignments grouped by project and independently validate them."""
    assignments = (
        db.query(JuryAssignment)
        .options(
            joinedload(JuryAssignment.project).joinedload(Project.student).joinedload(Student.user),
            joinedload(JuryAssignment.project).joinedload(Project.student).joinedload(Student.level),
            joinedload(JuryAssignment.project).joinedload(Project.level),
            joinedload(JuryAssignment.project).joinedload(Project.supervisor).joinedload(Professor.user),
            joinedload(JuryAssignment.professor).joinedload(Professor.user),
            joinedload(JuryAssignment.room),
            joinedload(JuryAssignment.defense_slot),
        )
        .all()
    )

    grouped: Dict[int, List[JuryAssignment]] = defaultdict(list)
    for a in assignments:
        grouped[a.project_id].append(a)

    sids_map = _project_student_ids_map(db, [rows[0].project for rows in grouped.values() if rows])

    scheduled_out: List[ScheduledDefenseOut] = []
    for pid, rows in grouped.items():
        first = rows[0]
        proj = first.project
        slot = first.defense_slot
        room = first.room
        members = [
            JuryMemberAssignmentOut(
                professor_id=r.professor_id,
                professor_name=r.professor.user.full_name,
                role=r.role,
                compatibility_score=round(r.compatibility_score, 1),
                explanation=r.explanation or [],
            )
            for r in sorted(rows, key=lambda x: x.role)
        ]
        scheduled_out.append(
            ScheduledDefenseOut(
                project_id=proj.id,
                project_title=proj.title,
                student_name=proj.student.user.full_name,
                academic_level=_detect_academic_level(proj.student, proj),
                domain=proj.domain,
                supervisor_id=proj.supervisor_id,
                supervisor_name=proj.supervisor.user.full_name if proj.supervisor else None,
                room_id=room.id,
                room_name=room.name,
                slot_id=slot.id,
                date=slot.date.isoformat(),
                start_time=slot.start_time.strftime("%H:%M"),
                end_time=slot.end_time.strftime("%H:%M"),
                slot_label=slot.label or f"{slot.date.isoformat()} {slot.start_time.strftime('%H:%M')}",
                jury_members=members,
                student_ids=sids_map.get(proj.id, [proj.student_id] if proj.student_id else []),
            )
        )
    scheduled_out.sort(key=lambda d: (d.date, d.start_time, d.room_name))

    # Build inputs for independent validation
    cfg = load_jury_config(db)
    projects_in, profs_in, rooms_in, slots_in, avail_set, conflicts_in, _occ_r, _occ_p = _load_solver_inputs(db)
    validation = validate_jury_schedule(
        scheduled_defenses=scheduled_out,
        projects=projects_in,
        professors=profs_in,
        rooms=rooms_in,
        slots=slots_in,
        available_prof_slots=avail_set,
        conflicts=conflicts_in,
        config=cfg,
    )

    # Workload distribution
    prof_counts: Dict[int, int] = defaultdict(int)
    for a in assignments:
        prof_counts[a.professor_id] += 1
    workload = [
        {
            "professor_id": p.professor_id,
            "full_name": p.full_name,
            "assigned_jury_count": prof_counts[p.professor_id],
            "maximum_jury_capacity": p.maximum_jury_capacity,
            "utilization_pct": round((prof_counts[p.professor_id] / p.maximum_jury_capacity) * 100.0, 1)
            if p.maximum_jury_capacity > 0
            else 0.0,
        }
        for p in profs_in
    ]
    workload.sort(key=lambda x: (-x["assigned_jury_count"], x["full_name"]))

    latest_job = (
        db.query(OptimizationJob)
        .filter(OptimizationJob.job_type == "JURY_SCHEDULING")
        .order_by(OptimizationJob.created_at.desc())
        .first()
    )

    return {
        "scheduled_count": len(scheduled_out),
        "scheduled_defenses": [
            {
                "project_id": d.project_id,
                "project_title": d.project_title,
                "student_name": d.student_name,
                "academic_level": d.academic_level,
                "domain": d.domain,
                "supervisor_id": d.supervisor_id,
                "supervisor_name": d.supervisor_name,
                "room_id": d.room_id,
                "room_name": d.room_name,
                "slot_id": d.slot_id,
                "date": d.date,
                "start_time": d.start_time,
                "end_time": d.end_time,
                "slot_label": d.slot_label,
                "jury_members": [
                    {
                        "professor_id": m.professor_id,
                        "professor_name": m.professor_name,
                        "role": m.role,
                        "compatibility_score": m.compatibility_score,
                        "explanation": m.explanation,
                    }
                    for m in d.jury_members
                ],
            }
            for d in scheduled_out
        ],
        "workload_distribution": workload,
        "validation_report": validation.to_dict(),
        "latest_job": {
            "id": latest_job.id,
            "status": latest_job.status,
            "execution_time": latest_job.execution_time,
            "created_at": latest_job.created_at.isoformat(),
            "completed_at": latest_job.completed_at.isoformat() if latest_job.completed_at else None,
            "summary": latest_job.output_reference,
        }
        if latest_job
        else None,
    }


def _load_solver_inputs(
    db: Session,
    project_ids: Optional[List[int]] = None,
) -> Tuple[
    List[ProjectForJury],
    List[ProfessorForJury],
    List[RoomInput],
    List[DefenseSlotInput],
    Set[Tuple[int, int]],
    List[ConflictInput],
    Set[Tuple[int, int]],
    Set[Tuple[int, int]],
]:
    pq = (
        db.query(Project)
        .options(
            joinedload(Project.student).joinedload(Student.user),
            joinedload(Project.student).joinedload(Student.level),
            joinedload(Project.level),
        )
        .filter(Project.defense_eligible.is_(True))
    )
    if project_ids:
        pq = pq.filter(Project.id.in_(project_ids))
    db_projects = pq.order_by(Project.id).all()

    db_profs = (
        db.query(Professor)
        .join(User, Professor.user_id == User.id)
        .options(joinedload(Professor.user))
        .filter(User.is_active.is_(True))
        .order_by(Professor.id)
        .all()
    )
    db_rooms = db.query(Room).filter(Room.is_active.is_(True)).order_by(Room.id).all()
    db_slots = db.query(DefenseSlot).order_by(DefenseSlot.date, DefenseSlot.start_time).all()
    db_avails = db.query(AvailabilitySlot).all()
    db_conflicts = db.query(ConflictRestriction).all()

    # For partial re-solves (project_ids subset), preserve occupancy & jury counts of OTHER persisted defenses
    existing_jury_counts: Dict[int, int] = defaultdict(int)
    occupied_room_slots: Set[Tuple[int, int]] = set()
    occupied_prof_slots: Set[Tuple[int, int]] = set()
    if project_ids:
        other_assignments = (
            db.query(JuryAssignment)
            .options(joinedload(JuryAssignment.project))
            .filter(~JuryAssignment.project_id.in_(project_ids))
            .all()
        )
        for oa in other_assignments:
            existing_jury_counts[oa.professor_id] += 1
            occupied_room_slots.add((oa.room_id, oa.defense_slot_id))
            occupied_prof_slots.add((oa.professor_id, oa.defense_slot_id))
            if oa.project and oa.project.supervisor_id is not None:
                occupied_prof_slots.add((oa.project.supervisor_id, oa.defense_slot_id))

    sids_map = _project_student_ids_map(db, db_projects)
    projects_in = [
        ProjectForJury(
            project_id=p.id,
            title=p.title,
            domain=p.domain,
            required_skills=(p.extracted_skills or []) + (p.preferred_technologies or []),
            supervisor_id=p.supervisor_id,
            department_id=p.department_id or (p.student.department_id if p.student else 1),
            student_name=p.student.user.full_name if p.student and p.student.user else "",
            academic_level=_detect_academic_level(p.student, p),
            student_ids=sids_map.get(p.id, [p.student_id] if p.student_id else []),
        )
        for p in db_projects
    ]

    profs_in = [
        ProfessorForJury(
            professor_id=p.id,
            full_name=p.user.full_name,
            department_id=p.department_id,
            academic_grade=p.academic_grade,
            academic_specialization=p.academic_specialization,
            domains=p.domains or [],
            technical_skills=(p.technical_skills or []) + (p.programming_languages or []) + (p.frameworks or []),
            maximum_jury_capacity=p.maximum_jury_capacity,
            is_jury_eligible=p.is_jury_eligible,
            existing_jury_count=existing_jury_counts.get(p.id, 0),
        )
        for p in db_profs
    ]

    rooms_in = [RoomInput(room_id=r.id, name=r.name, capacity=r.capacity, location=r.location) for r in db_rooms]
    slots_in = [
        DefenseSlotInput(slot_id=s.id, date=s.date, start_time=s.start_time, end_time=s.end_time, label=s.label or "")
        for s in db_slots
    ]

    # Interval-aware unavailability lookup: any AvailabilitySlot with is_available=False that overlaps a slot blocks it
    unavail_by_prof: Dict[int, List[AvailabilitySlot]] = defaultdict(list)
    for a in db_avails:
        if not a.is_available:
            unavail_by_prof[a.professor_id].append(a)

    avail_set: Set[Tuple[int, int]] = set()
    for prof in db_profs:
        blocked_windows = unavail_by_prof.get(prof.id, [])
        for sl in db_slots:
            is_blocked = any(
                bw.date == sl.date and bw.start_time < sl.end_time and sl.start_time < bw.end_time
                for bw in blocked_windows
            )
            if not is_blocked:
                avail_set.add((prof.id, sl.id))

    conflicts_in = [
        ConflictInput(project_id=c.project_id, professor_id=c.professor_id, reason=c.reason)
        for c in db_conflicts
    ]
    return projects_in, profs_in, rooms_in, slots_in, avail_set, conflicts_in, occupied_room_slots, occupied_prof_slots


def execute_jury_optimization_task(
    db: Session,
    job_id: int,
    payload: Dict[str, Any],
) -> Dict[str, Any]:
    """Execute OR-Tools CP-SAT jury & defense scheduling, validate, compute diff, and persist."""
    previous_schedule = get_persisted_schedule(db)["scheduled_defenses"]

    cfg = load_jury_config(db, overrides=payload.get("config_overrides"))
    project_ids = payload.get("project_ids")
    persist = bool(payload.get("persist", True))
    triggered_by = payload.get("triggered_by_user_id")

    (
        projects_in,
        profs_in,
        rooms_in,
        slots_in,
        avail_set,
        conflicts_in,
        occupied_room_slots,
        occupied_prof_slots,
    ) = _load_solver_inputs(db, project_ids)

    # Compute AI compatibility scores between eligible projects and professors (with DB taxonomy bridges)
    db_projects = db.query(Project).filter(Project.id.in_([p.project_id for p in projects_in])).all() if projects_in else []
    proj_match_inputs = [
        (
            p.id,
            ProjectMatchInput(
                title=p.title,
                description=p.description,
                domain=p.domain,
                subdomain=p.subdomain,
                technical_skills=p.extracted_skills or [],
                preferred_technologies=p.preferred_technologies or [],
                research_interests=p.research_interests or [],
                department_id=p.department_id,
            ),
        )
        for p in db_projects
    ]
    dept_id = db_projects[0].department_id if db_projects else None
    candidates = load_professor_candidates(db)
    weights = get_matching_weights(db, department_id=dept_id)
    db_tax = load_department_taxonomy(db, dept_id)
    related_domains_map = {d.name: set(d.related_domains or []) for d in db_tax["domains"]} if db_tax and db_tax.get("domains") else None
    concept_bridges = (db_tax.get("concept_bridges") or None) if db_tax else None
    compat_matrix = matcher.compute_compatibility_matrix(
        proj_match_inputs,
        candidates,
        weights=weights,
        related_domains=related_domains_map,
        concept_bridges=concept_bridges,
    )

    solve_result = scheduler_engine.solve(
        projects=projects_in,
        professors=profs_in,
        rooms=rooms_in,
        slots=slots_in,
        available_prof_slots=avail_set,
        conflicts=conflicts_in,
        compatibility_scores=compat_matrix,
        config=cfg,
        occupied_room_slots=occupied_room_slots,
        occupied_prof_slots=occupied_prof_slots,
    )

    result_dict = solve_result.to_dict()
    result_dict["schedule_diff"] = compute_schedule_diff(
        previous_schedule, result_dict["scheduled_defenses"]
    )
    result_dict["config_used"] = {
        "required_roles": cfg.required_roles,
        "licence_evaluators_count": cfg.licence_evaluators_count,
        "master_evaluators_count": cfg.master_evaluators_count,
        "exclude_supervisor": cfg.exclude_supervisor,
        "check_supervisor_slot_conflict": cfg.check_supervisor_slot_conflict,
        "enforce_department_match": cfg.enforce_department_match,
        "time_limit_seconds": cfg.time_limit_seconds,
    }

    if persist and solve_result.solver_status in ("OPTIMAL", "FEASIBLE") and solve_result.validation_report.is_valid:
        # Replace previous assignments transactionally
        if project_ids:
            db.query(JuryAssignment).filter(JuryAssignment.project_id.in_(project_ids)).delete(synchronize_session=False)
        else:
            db.query(JuryAssignment).delete(synchronize_session=False)

        prof_user_map = {
            p.id: p.user_id for p in db.query(Professor).all()
        }

        for defense in solve_result.scheduled_defenses:
            for member in defense.jury_members:
                db.add(
                    JuryAssignment(
                        project_id=defense.project_id,
                        professor_id=member.professor_id,
                        role=member.role,
                        room_id=defense.room_id,
                        defense_slot_id=defense.slot_id,
                        compatibility_score=member.compatibility_score,
                        explanation=member.explanation,
                        optimization_job_id=job_id,
                    )
                )
                j_uid = prof_user_map.get(member.professor_id)
                if j_uid:
                    db.add(
                        Notification(
                            user_id=j_uid,
                            title="Affectation Jury PFE (OR-Tools)",
                            message=(
                                f"Vous êtes désigné(e) {member.role} pour « {defense.project_title} » "
                                f"le {defense.date} ({defense.start_time}–{defense.end_time}, {defense.room_name})."
                            ),
                        )
                    )

            proj_obj = (
                db.query(Project)
                .options(joinedload(Project.student), joinedload(Project.supervisor))
                .filter(Project.id == defense.project_id)
                .first()
            )
            if proj_obj:
                proj_obj.status = ProjectStatus.SCHEDULED.value
                jury_names = ", ".join(f"{m.professor_name} ({m.role})" for m in defense.jury_members)
                student_uids = [proj_obj.student.user_id] if proj_obj.student else []
                if proj_obj.team_id is not None:
                    for tm in (
                        db.query(TeamMember)
                        .options(joinedload(TeamMember.student))
                        .filter(TeamMember.team_id == proj_obj.team_id)
                        .all()
                    ):
                        if tm.student and tm.student.user_id not in student_uids:
                            student_uids.append(tm.student.user_id)
                for suid in student_uids:
                    db.add(
                        Notification(
                            user_id=suid,
                            title="Soutenance PFE planifiée",
                            message=(
                                f"Votre soutenance pour « {defense.project_title} » est programmée le {defense.date} "
                                f"de {defense.start_time} à {defense.end_time} en {defense.room_name}. Jury : {jury_names}."
                            ),
                        )
                    )
                if proj_obj.supervisor:
                    db.add(
                        Notification(
                            user_id=proj_obj.supervisor.user_id,
                            title="Soutenance planifiée (Projet encadré)",
                            message=(
                                f"Le PFE « {defense.project_title} » que vous encadrez soutient le {defense.date} "
                                f"({defense.start_time}–{defense.end_time}, {defense.room_name})."
                            ),
                        )
                    )

        db.add(
            AuditLog(
                user_id=triggered_by,
                action="JURY_SCHEDULE_GENERATED",
                entity_type="OptimizationJob",
                entity_id=job_id,
                details={
                    "solver_status": solve_result.solver_status,
                    "scheduled_count": solve_result.scheduled_count,
                    "execution_time_seconds": solve_result.execution_time_seconds,
                    "validation_passed": solve_result.validation_report.is_valid,
                },
            )
        )
        db.commit()

    return result_dict
