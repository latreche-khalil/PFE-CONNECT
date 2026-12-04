"""Independent post-solve hard-constraint validator for jury assignment & defense scheduling.

Validates every hard constraint completely independently of the CP-SAT solver model.
"""
from __future__ import annotations

from collections import defaultdict
from typing import Dict, List, Set, Tuple

from app.optimization_engine.models import (
    ConflictInput,
    DefenseSlotInput,
    JuryConfig,
    ProfessorForJury,
    ProjectForJury,
    RoomInput,
    ScheduledDefenseOut,
    ValidationCheck,
    ValidationReport,
    resolve_project_roles,
    slots_overlap,
)


def validate_jury_schedule(
    scheduled_defenses: List[ScheduledDefenseOut],
    projects: List[ProjectForJury],
    professors: List[ProfessorForJury],
    rooms: List[RoomInput],
    slots: List[DefenseSlotInput],
    available_prof_slots: Set[Tuple[int, int]],
    conflicts: List[ConflictInput],
    config: JuryConfig,
) -> ValidationReport:
    """Independently verify all 9 hard constraints on a generated defense schedule."""
    proj_map: Dict[int, ProjectForJury] = {p.project_id: p for p in projects}
    prof_map: Dict[int, ProfessorForJury] = {p.professor_id: p for p in professors}
    room_ids = {r.room_id for r in rooms}
    slot_map: Dict[int, DefenseSlotInput] = {s.slot_id: s for s in slots}
    slot_ids = set(slot_map.keys())
    conflict_pairs = {(c.project_id, c.professor_id) for c in conflicts}

    checks: List[ValidationCheck] = []

    # Rule 1: Complete jury & required roles filled with distinct professors (per level L3/M2)
    v_complete: List[str] = []
    seen_projects: Set[int] = set()
    for d in scheduled_defenses:
        if d.project_id in seen_projects:
            v_complete.append(f"Projet #{d.project_id} planifié plusieurs fois.")
        seen_projects.add(d.project_id)
        proj_ref = proj_map.get(d.project_id)
        level = proj_ref.academic_level if proj_ref else d.academic_level
        expected_roles = resolve_project_roles(config, level)
        expected_roles_set = set(expected_roles)
        roles_assigned = [m.role for m in d.jury_members]
        profs_assigned = [m.professor_id for m in d.jury_members]
        if set(roles_assigned) != expected_roles_set or len(roles_assigned) != len(expected_roles_set):
            v_complete.append(
                f"Projet #{d.project_id} ({level}): rôles assignés {roles_assigned} != requis {expected_roles}."
            )
        if len(set(profs_assigned)) != len(profs_assigned):
            v_complete.append(f"Projet #{d.project_id}: un même enseignant occupe deux rôles dans le jury.")
    checks.append(
        ValidationCheck(
            rule_code="COMPLETE_JURY_ROLES",
            rule_name="Jury complet et rôles obligatoires remplis par des membres distincts",
            passed=len(v_complete) == 0,
            violations=v_complete,
        )
    )

    # Rule 2: Only eligible professors participate
    v_elig: List[str] = []
    for d in scheduled_defenses:
        for m in d.jury_members:
            prof = prof_map.get(m.professor_id)
            if not prof or not prof.is_jury_eligible:
                v_elig.append(f"Enseignant #{m.professor_id} non éligible au jury (projet #{d.project_id}).")
    checks.append(
        ValidationCheck(
            rule_code="PROFESSOR_ELIGIBILITY",
            rule_name="Participation réservée aux enseignants éligibles",
            passed=len(v_elig) == 0,
            violations=v_elig,
        )
    )

    # Rule 3: Professor availability during assigned slot
    v_avail: List[str] = []
    for d in scheduled_defenses:
        if d.slot_id not in slot_ids:
            v_avail.append(f"Créneau #{d.slot_id} inexistant pour le projet #{d.project_id}.")
            continue
        for m in d.jury_members:
            if (m.professor_id, d.slot_id) not in available_prof_slots:
                v_avail.append(
                    f"{m.professor_name} indisponible sur le créneau #{d.slot_id} (projet #{d.project_id})."
                )
        if config.check_supervisor_slot_conflict and d.supervisor_id is not None:
            if (d.supervisor_id, d.slot_id) not in available_prof_slots:
                v_avail.append(
                    f"Encadrant #{d.supervisor_id} indisponible sur le créneau #{d.slot_id} (projet #{d.project_id})."
                )
    checks.append(
        ValidationCheck(
            rule_code="PROFESSOR_AVAILABILITY",
            rule_name="Disponibilité des enseignants sur le créneau attribué",
            passed=len(v_avail) == 0,
            violations=v_avail,
        )
    )

    # Rule 4: No professor attends two defenses simultaneously (exact slot OR overlapping time interval)
    v_prof_overlap: List[str] = []
    prof_defenses: Dict[int, List[ScheduledDefenseOut]] = defaultdict(list)
    for d in scheduled_defenses:
        involved_profs: Set[int] = {m.professor_id for m in d.jury_members}
        if config.check_supervisor_slot_conflict and d.supervisor_id is not None:
            involved_profs.add(d.supervisor_id)
        for pid in involved_profs:
            prof_defenses[pid].append(d)
    for prof_id, d_list in prof_defenses.items():
        p_name = prof_map[prof_id].full_name if prof_id in prof_map else f"#{prof_id}"
        for i in range(len(d_list)):
            sl_a = slot_map.get(d_list[i].slot_id)
            for j in range(i + 1, len(d_list)):
                sl_b = slot_map.get(d_list[j].slot_id)
                overlaps = (d_list[i].slot_id == d_list[j].slot_id) or (
                    sl_a is not None and sl_b is not None and slots_overlap(sl_a, sl_b)
                )
                if overlaps:
                    v_prof_overlap.append(
                        f"{p_name} affecté simultanément aux projets [{d_list[i].project_id}, {d_list[j].project_id}] "
                        f"({d_list[i].date} {d_list[i].start_time}–{d_list[i].end_time} / {d_list[j].start_time}–{d_list[j].end_time})."
                    )
    checks.append(
        ValidationCheck(
            rule_code="NO_PROFESSOR_OVERLAP",
            rule_name="Aucun chevauchement horaire pour un enseignant",
            passed=len(v_prof_overlap) == 0,
            violations=v_prof_overlap,
        )
    )

    # Rule 5: No room double-booking (exact slot OR overlapping time interval)
    v_room: List[str] = []
    room_defenses: Dict[int, List[ScheduledDefenseOut]] = defaultdict(list)
    for d in scheduled_defenses:
        if d.room_id not in room_ids:
            v_room.append(f"Salle #{d.room_id} invalide pour le projet #{d.project_id}.")
        room_defenses[d.room_id].append(d)
    for room_id, d_list in room_defenses.items():
        for i in range(len(d_list)):
            sl_a = slot_map.get(d_list[i].slot_id)
            for j in range(i + 1, len(d_list)):
                sl_b = slot_map.get(d_list[j].slot_id)
                overlaps = (d_list[i].slot_id == d_list[j].slot_id) or (
                    sl_a is not None and sl_b is not None and slots_overlap(sl_a, sl_b)
                )
                if overlaps:
                    v_room.append(
                        f"Salle #{room_id} réservée sur des créneaux qui se chevauchent "
                        f"(projets [{d_list[i].project_id}, {d_list[j].project_id}] : "
                        f"{d_list[i].start_time}–{d_list[i].end_time} / {d_list[j].start_time}–{d_list[j].end_time})."
                    )
    checks.append(
        ValidationCheck(
            rule_code="NO_ROOM_DOUBLE_BOOKING",
            rule_name="Aucune double réservation de salle sur un même créneau",
            passed=len(v_room) == 0,
            violations=v_room,
        )
    )

    # Rule 6: Conflict-of-interest restrictions respected
    v_conflict: List[str] = []
    for d in scheduled_defenses:
        for m in d.jury_members:
            if (d.project_id, m.professor_id) in conflict_pairs:
                v_conflict.append(
                    f"Conflit d'intérêt violé : {m.professor_name} affecté au projet #{d.project_id}."
                )
    checks.append(
        ValidationCheck(
            rule_code="CONFLICT_OF_INTEREST",
            rule_name="Respect strict des restrictions de conflit d'intérêt",
            passed=len(v_conflict) == 0,
            violations=v_conflict,
        )
    )

    # Rule 7: Supervisor exclusion enforced when configured
    v_sup: List[str] = []
    if config.exclude_supervisor:
        for d in scheduled_defenses:
            proj = proj_map.get(d.project_id)
            sup_id = proj.supervisor_id if proj else d.supervisor_id
            if sup_id is not None:
                for m in d.jury_members:
                    if m.professor_id == sup_id:
                        v_sup.append(
                            f"L'encadrant {m.professor_name} a été inclus dans le jury du projet #{d.project_id}."
                        )
    checks.append(
        ValidationCheck(
            rule_code="SUPERVISOR_EXCLUSION",
            rule_name="Exclusion de l'encadrant du jury (règle configurable)",
            passed=len(v_sup) == 0,
            violations=v_sup,
        )
    )

    # Rule 8: Maximum jury workload not exceeded
    v_workload: List[str] = []
    jury_counts: Dict[int, int] = defaultdict(int)
    for d in scheduled_defenses:
        for m in d.jury_members:
            jury_counts[m.professor_id] += 1
    for prof_id, count in jury_counts.items():
        prof = prof_map.get(prof_id)
        if prof and (count + prof.existing_jury_count) > prof.maximum_jury_capacity:
            v_workload.append(
                f"{prof.full_name} dépasse sa charge jury maximale ({count + prof.existing_jury_count}/{prof.maximum_jury_capacity})."
            )
    checks.append(
        ValidationCheck(
            rule_code="MAX_JURY_WORKLOAD",
            rule_name="Respect de la charge maximale de jurys par enseignant",
            passed=len(v_workload) == 0,
            violations=v_workload,
        )
    )

    # Rule 9: No student (owner or team member) attends two simultaneous/overlapping defenses
    v_student_overlap: List[str] = []
    student_defenses: Dict[int, List[ScheduledDefenseOut]] = defaultdict(list)
    for d in scheduled_defenses:
        proj_ref = proj_map.get(d.project_id)
        sids = list(d.student_ids) if d.student_ids else (list(proj_ref.student_ids) if proj_ref else [])
        for sid in set(sids):
            student_defenses[sid].append(d)
    for sid, d_list in student_defenses.items():
        for i in range(len(d_list)):
            sl_a = slot_map.get(d_list[i].slot_id)
            for j in range(i + 1, len(d_list)):
                sl_b = slot_map.get(d_list[j].slot_id)
                overlaps = (d_list[i].slot_id == d_list[j].slot_id) or (
                    sl_a is not None and sl_b is not None and slots_overlap(sl_a, sl_b)
                )
                if overlaps:
                    v_student_overlap.append(
                        f"Étudiant #{sid} convoqué simultanément aux projets [{d_list[i].project_id}, {d_list[j].project_id}] "
                        f"({d_list[i].date} {d_list[i].start_time}–{d_list[i].end_time} / {d_list[j].start_time}–{d_list[j].end_time})."
                    )
    checks.append(
        ValidationCheck(
            rule_code="NO_STUDENT_OVERLAP",
            rule_name="Aucun chevauchement horaire pour un étudiant",
            passed=len(v_student_overlap) == 0,
            violations=v_student_overlap,
        )
    )

    is_valid = all(c.passed for c in checks)
    return ValidationReport(is_valid=is_valid, checks=checks)
