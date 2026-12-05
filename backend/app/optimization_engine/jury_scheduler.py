"""Google OR-Tools CP-SAT Engine for Automatic Jury Assignment & Defense Scheduling.

Separates hard constraints from soft weighted integer objectives, handles OPTIMAL / FEASIBLE /
INFEASIBLE / UNKNOWN honestly, produces grounded explanations derived solely from input data
and solver decisions, and runs an independent post-solve validator on every solution.
"""
from __future__ import annotations

import time as time_mod
from typing import Dict, List, Optional, Set, Tuple

from ortools.sat.python import cp_model

from app.ai.taxonomy import normalize_text
from app.optimization_engine.models import (
    ConflictInput,
    DefenseSlotInput,
    JuryConfig,
    JuryMemberAssignmentOut,
    JurySolveResult,
    ProfessorForJury,
    ProjectForJury,
    RoomInput,
    ScheduledDefenseOut,
    resolve_project_roles,
    slots_overlap,
)
from app.optimization_engine.validator import validate_jury_schedule


def _status_name(status_code: int) -> str:
    mapping = {
        cp_model.OPTIMAL: "OPTIMAL",
        cp_model.FEASIBLE: "FEASIBLE",
        cp_model.INFEASIBLE: "INFEASIBLE",
        cp_model.MODEL_INVALID: "INFEASIBLE",
        cp_model.UNKNOWN: "UNKNOWN",
    }
    return mapping.get(status_code, "UNKNOWN")


class JuryAndDefenseScheduler:
    """CP-SAT solver jointly assigning jury roles, rooms, and defense time slots."""

    def _build_infeasibility_diagnostics(
        self,
        projects: List[ProjectForJury],
        professors: List[ProfessorForJury],
        rooms: List[RoomInput],
        slots: List[DefenseSlotInput],
        available_prof_slots: Set[Tuple[int, int]],
        conflicts: List[ConflictInput],
        config: JuryConfig,
    ) -> List[str]:
        diagnostics: List[str] = []
        n_projects = len(projects)
        roles_by_project = {p.project_id: resolve_project_roles(config, p.academic_level) for p in projects}
        max_per_room = max(1, min(3, int(getattr(config, "max_defenses_per_room_slot", 1) or 1)))
        room_slot_capacity = len(rooms) * len(slots) * max_per_room
        if n_projects > room_slot_capacity:
            cap_detail = (
                f"{len(rooms)} salles × {len(slots)} créneaux"
                if max_per_room == 1
                else f"{len(rooms)} salles × {len(slots)} créneaux × {max_per_room} soutenances/salle"
            )
            diagnostics.append(
                f"Capacité salles×créneaux insuffisante : {n_projects} projets à planifier pour seulement "
                f"{room_slot_capacity} créneaux-salles ({cap_detail})."
            )

        eligible_profs = [p for p in professors if p.is_jury_eligible]
        total_jury_cap = sum(max(0, p.maximum_jury_capacity - p.existing_jury_count) for p in eligible_profs)
        needed_jury_seats = sum(len(roles_by_project[p.project_id]) for p in projects)
        if needed_jury_seats > total_jury_cap:
            diagnostics.append(
                f"Capacité totale de jurys insuffisante : {needed_jury_seats} sièges requis "
                f"pour {total_jury_cap} sièges disponibles."
            )

        conflict_set = {(c.project_id, c.professor_id) for c in conflicts}
        for proj in projects:
            p_n_roles = len(roles_by_project[proj.project_id])
            valid_profs = [
                p
                for p in eligible_profs
                if (proj.project_id, p.professor_id) not in conflict_set
                and (not config.exclude_supervisor or p.professor_id != proj.supervisor_id)
                and (not config.enforce_department_match or p.department_id == proj.department_id)
                and (p.maximum_jury_capacity - p.existing_jury_count) > 0
            ]
            if len(valid_profs) < p_n_roles:
                diagnostics.append(
                    f"Projet « {proj.title} » (#{proj.project_id}) : seulement {len(valid_profs)} enseignant(s) "
                    f"éligible(s) après exclusions/conflits pour {p_n_roles} rôles requis."
                )
            else:
                feasible_slots = 0
                for sl in slots:
                    if (
                        config.check_supervisor_slot_conflict
                        and proj.supervisor_id is not None
                        and (proj.supervisor_id, sl.slot_id) not in available_prof_slots
                    ):
                        continue
                    avail_count = sum(1 for p in valid_profs if (p.professor_id, sl.slot_id) in available_prof_slots)
                    if avail_count >= p_n_roles:
                        feasible_slots += 1
                if feasible_slots == 0:
                    diagnostics.append(
                        f"Projet « {proj.title} » (#{proj.project_id}) : aucun créneau ne dispose simultanément "
                        f"d'assez d'enseignants disponibles (et de l'encadrant)."
                    )

        if not diagnostics:
            diagnostics.append(
                "Combinaison de contraintes simultanées (disponibilités, non-chevauchement des enseignants, "
                "salles et limites de charge) sans solution réalisable. Ajoutez des créneaux, des salles ou "
                "augmentez la capacité jury maximale."
            )
        return diagnostics

    def _build_member_explanation(
        self,
        proj: ProjectForJury,
        prof: ProfessorForJury,
        role: str,
        slot: DefenseSlotInput,
        compat_score: float,
        assigned_workload: int,
    ) -> List[str]:
        reasons: List[str] = []
        proj_dom_norm = normalize_text(proj.domain)
        prof_doms_norm = [normalize_text(d) for d in prof.domains]
        if any(proj_dom_norm in pd or pd in proj_dom_norm for pd in prof_doms_norm):
            reasons.append(f"Expertise directe dans le domaine « {proj.domain} ».")
        else:
            reasons.append(f"Spécialité académique : {prof.academic_specialization} (compatibilité {compat_score:.0f}%).")

        prof_skills_norm = {normalize_text(s): s for s in prof.technical_skills}
        matched_skills = [
            s for s in proj.required_skills if normalize_text(s) in prof_skills_norm
        ]
        if matched_skills:
            reasons.append(f"Maîtrise des compétences du projet : {', '.join(matched_skills[:4])}.")

        reasons.append(
            f"Disponible sur le créneau {slot.date.isoformat()} ({slot.start_time.strftime('%H:%M')}–{slot.end_time.strftime('%H:%M')}) sans conflit horaire."
        )
        reasons.append(
            f"Charge jury respectée ({assigned_workload + prof.existing_jury_count}/{prof.maximum_jury_capacity}) et règles d'éligibilité satisfaites."
        )
        return reasons

    def solve(
        self,
        projects: List[ProjectForJury],
        professors: List[ProfessorForJury],
        rooms: List[RoomInput],
        slots: List[DefenseSlotInput],
        available_prof_slots: Set[Tuple[int, int]],
        conflicts: List[ConflictInput],
        compatibility_scores: Dict[Tuple[int, int], float],
        config: Optional[JuryConfig] = None,
        occupied_room_slots: Optional[Set[Tuple[int, int]]] = None,
        occupied_prof_slots: Optional[Set[Tuple[int, int]]] = None,
    ) -> JurySolveResult:
        """Solve joint jury assignment and defense scheduling using OR-Tools CP-SAT.

        Automatically retries without candidate pruning if a pruned solve reports INFEASIBLE.
        """
        res, was_pruned = self._solve_internal(
            projects=projects,
            professors=professors,
            rooms=rooms,
            slots=slots,
            available_prof_slots=available_prof_slots,
            conflicts=conflicts,
            compatibility_scores=compatibility_scores,
            config=config,
            occupied_room_slots=occupied_room_slots,
            occupied_prof_slots=occupied_prof_slots,
            prune_candidates=True,
        )
        if was_pruned and res.solver_status == "INFEASIBLE":
            res_full, _ = self._solve_internal(
                projects=projects,
                professors=professors,
                rooms=rooms,
                slots=slots,
                available_prof_slots=available_prof_slots,
                conflicts=conflicts,
                compatibility_scores=compatibility_scores,
                config=config,
                occupied_room_slots=occupied_room_slots,
                occupied_prof_slots=occupied_prof_slots,
                prune_candidates=False,
            )
            return res_full
        return res

    def _solve_internal(
        self,
        projects: List[ProjectForJury],
        professors: List[ProfessorForJury],
        rooms: List[RoomInput],
        slots: List[DefenseSlotInput],
        available_prof_slots: Set[Tuple[int, int]],
        conflicts: List[ConflictInput],
        compatibility_scores: Dict[Tuple[int, int], float],
        config: Optional[JuryConfig] = None,
        occupied_room_slots: Optional[Set[Tuple[int, int]]] = None,
        occupied_prof_slots: Optional[Set[Tuple[int, int]]] = None,
        prune_candidates: bool = True,
    ) -> Tuple[JurySolveResult, bool]:
        start_ts = time_mod.perf_counter()
        cfg = config or JuryConfig()
        occ_rooms = occupied_room_slots or set()
        occ_profs = occupied_prof_slots or set()
        # Exclude any slot occupied by existing persisted defenses for a professor
        effective_avail: Set[Tuple[int, int]] = set(available_prof_slots)
        if occ_profs:
            for prof_id, occ_sid in occ_profs:
                occ_sl = next((s for s in slots if s.slot_id == occ_sid), None)
                if occ_sl is None:
                    effective_avail.discard((prof_id, occ_sid))
                else:
                    for sl in slots:
                        if slots_overlap(occ_sl, sl):
                            effective_avail.discard((prof_id, sl.slot_id))

        # Expand occupied room-slots to overlapping slots as well (only block fully when max_per_room == 1)
        max_per_room = max(1, min(3, int(getattr(cfg, "max_defenses_per_room_slot", 1) or 1)))
        effective_occ_rooms: Set[Tuple[int, int]] = set(occ_rooms)
        if occ_rooms:
            for rm_id, occ_sid in occ_rooms:
                occ_sl = next((s for s in slots if s.slot_id == occ_sid), None)
                if occ_sl is not None:
                    for sl in slots:
                        if slots_overlap(occ_sl, sl):
                            effective_occ_rooms.add((rm_id, sl.slot_id))
        blocked_room_slots = effective_occ_rooms if max_per_room == 1 else set()

        roles_by_project: Dict[int, List[str]] = {
            p.project_id: resolve_project_roles(cfg, p.academic_level) for p in projects
        }
        prof_map = {p.professor_id: p for p in professors}
        room_map = {r.room_id: r for r in rooms}
        slot_map = {s.slot_id: s for s in slots}
        conflict_pairs = {(c.project_id, c.professor_id) for c in conflicts}
        was_pruned = False

        if not projects:
            empty_val = validate_jury_schedule([], [], professors, rooms, slots, effective_avail, conflicts, cfg)
            return (
                JurySolveResult(
                    solver_status="OPTIMAL",
                    is_optimal=True,
                    execution_time_seconds=round(time_mod.perf_counter() - start_ts, 4),
                    scheduled_count=0,
                    unscheduled_project_ids=[],
                    scheduled_defenses=[],
                    workload_distribution=[],
                    objective_value=0.0,
                    objective_breakdown={"compatibility_component": 0.0, "workload_balance_penalty": 0.0, "slot_compactness_penalty": 0.0},
                    validation_report=empty_val,
                    diagnostics=["Aucun projet éligible à la soutenance n'a été fourni."],
                ),
                False,
            )

        # Pre-filter eligible professors per project to keep search space tight
        eligible_profs_by_project: Dict[int, List[ProfessorForJury]] = {}
        for proj in projects:
            elig = []
            for prof in professors:
                if not prof.is_jury_eligible:
                    continue
                if cfg.exclude_supervisor and proj.supervisor_id == prof.professor_id:
                    continue
                if (proj.project_id, prof.professor_id) in conflict_pairs:
                    continue
                if cfg.enforce_department_match and prof.department_id != proj.department_id:
                    continue
                if prof.maximum_jury_capacity - prof.existing_jury_count <= 0:
                    continue
                elig.append(prof)
            p_roles = roles_by_project[proj.project_id]
            max_candidates_per_project = max(18, len(p_roles) * 6)
            if prune_candidates and len(elig) > max_candidates_per_project:
                was_pruned = True
                elig.sort(
                    key=lambda pr: (
                        -compatibility_scores.get((proj.project_id, pr.professor_id), 50.0),
                        pr.professor_id,
                    )
                )
                elig = elig[:max_candidates_per_project]
            eligible_profs_by_project[proj.project_id] = elig

        # Pre-filter feasible slots per project (supervisor availability if configured)
        feasible_slots_by_project: Dict[int, List[DefenseSlotInput]] = {}
        for proj in projects:
            p_roles = roles_by_project[proj.project_id]
            f_slots = []
            for sl in slots:
                if (
                    cfg.check_supervisor_slot_conflict
                    and proj.supervisor_id is not None
                    and (proj.supervisor_id, sl.slot_id) not in effective_avail
                ):
                    continue
                if not any((rm.room_id, sl.slot_id) not in blocked_room_slots for rm in rooms):
                    continue
                avail_here = sum(
                    1
                    for prof in eligible_profs_by_project[proj.project_id]
                    if (prof.professor_id, sl.slot_id) in effective_avail
                )
                if avail_here >= len(p_roles):
                    f_slots.append(sl)
            feasible_slots_by_project[proj.project_id] = f_slots

        model = cp_model.CpModel()

        # Decision variables:
        # 1. ps[(p_id, s_id)] = 1 iff project p is scheduled in slot s
        ps: Dict[Tuple[int, int], cp_model.IntVar] = {}
        # 2. prs[(p_id, r_id, s_id)] = 1 iff project p uses room r in slot s
        prs: Dict[Tuple[int, int, int], cp_model.IntVar] = {}
        # 3. pj[(p_id, prof_id, role)] = 1 iff professor serves as `role` on project p
        pj: Dict[Tuple[int, int, str], cp_model.IntVar] = {}
        # 4. pm[(p_id, prof_id)] = 1 iff professor is on project p's jury (any role)
        pm: Dict[Tuple[int, int], cp_model.IntVar] = {}
        # 5. pms[(p_id, prof_id, s_id)] = 1 iff professor is on project p's jury AND project p is in slot s
        pms: Dict[Tuple[int, int, int], cp_model.IntVar] = {}

        for proj in projects:
            p_id = proj.project_id
            f_slots = feasible_slots_by_project[p_id]
            e_profs = eligible_profs_by_project[p_id]

            # Hard constraint: every project scheduled in exactly one feasible (room, slot)
            for sl in f_slots:
                s_id = sl.slot_id
                ps[(p_id, s_id)] = model.NewBoolVar(f"ps_{p_id}_{s_id}")
                room_vars_here = []
                for rm in rooms:
                    if (rm.room_id, s_id) in blocked_room_slots:
                        continue
                    v = model.NewBoolVar(f"prs_{p_id}_{rm.room_id}_{s_id}")
                    prs[(p_id, rm.room_id, s_id)] = v
                    room_vars_here.append(v)
                model.Add(sum(room_vars_here) == ps[(p_id, s_id)])

            if not f_slots:
                # Immediately infeasible: force impossible constraint and report clean diagnostics
                diag = self._build_infeasibility_diagnostics(
                    projects, professors, rooms, slots, effective_avail, conflicts, cfg
                )
                val_report = validate_jury_schedule(
                    [], projects, professors, rooms, slots, effective_avail, conflicts, cfg
                )
                return (
                    JurySolveResult(
                        solver_status="INFEASIBLE",
                        is_optimal=False,
                        execution_time_seconds=round(time_mod.perf_counter() - start_ts, 4),
                        scheduled_count=0,
                        unscheduled_project_ids=[p.project_id for p in projects],
                        scheduled_defenses=[],
                        workload_distribution=[],
                        objective_value=None,
                        objective_breakdown={},
                        validation_report=val_report,
                        diagnostics=diag,
                    ),
                    was_pruned,
                )

            model.Add(sum(ps[(p_id, sl.slot_id)] for sl in f_slots) == 1)

            # Jury role variables
            p_roles = roles_by_project[p_id]
            for prof in e_profs:
                role_vars = []
                for role in p_roles:
                    v = model.NewBoolVar(f"pj_{p_id}_{prof.professor_id}_{role}")
                    pj[(p_id, prof.professor_id, role)] = v
                    role_vars.append(v)
                m_var = model.NewBoolVar(f"pm_{p_id}_{prof.professor_id}")
                pm[(p_id, prof.professor_id)] = m_var
                # A professor can hold at most 1 role per project
                model.Add(sum(role_vars) == m_var)

                # Link jury membership with slot availability and simultaneous defense conflict
                for sl in f_slots:
                    s_id = sl.slot_id
                    if (prof.professor_id, s_id) not in effective_avail:
                        # Hard constraint: unavailable professor cannot sit on a project scheduled in this slot
                        model.Add(m_var + ps[(p_id, s_id)] <= 1)
                    else:
                        z = model.NewBoolVar(f"pms_{p_id}_{prof.professor_id}_{s_id}")
                        pms[(p_id, prof.professor_id, s_id)] = z
                        # z == m_var AND ps[(p_id, s_id)]
                        model.Add(z <= m_var)
                        model.Add(z <= ps[(p_id, s_id)])
                        model.Add(z >= m_var + ps[(p_id, s_id)] - 1)

            # Hard constraint: every required role on project p filled by exactly 1 professor
            for role in p_roles:
                model.Add(sum(pj[(p_id, prof.professor_id, role)] for prof in e_profs) == 1)

        # Precompute exact interval-overlap cliques at every unique (date, start_time) instant.
        # On an interval graph, constraining every slot start instant is mathematically exact for ALL overlaps!
        time_cliques: List[List[int]] = []
        seen_instants = sorted({(sl.date, sl.start_time) for sl in slots})
        for inst_date, inst_start in seen_instants:
            clique = [
                sl.slot_id
                for sl in slots
                if sl.date == inst_date and sl.start_time <= inst_start < sl.end_time
            ]
            if clique:
                time_cliques.append(clique)

        # Hard constraint: Respect parallel defenses capacity per room in any slot OR overlapping time interval (1..3)
        for rm in rooms:
            for clique in time_cliques:
                vars_in_room_clique = [
                    prs[(proj.project_id, rm.room_id, s_id)]
                    for proj in projects
                    for s_id in clique
                    if (proj.project_id, rm.room_id, s_id) in prs
                ]
                occ_in_clique = 1 if any((rm.room_id, s_id) in effective_occ_rooms for s_id in clique) else 0
                allowed_here = max(0, max_per_room - occ_in_clique)
                if len(vars_in_room_clique) > allowed_here:
                    model.Add(sum(vars_in_room_clique) <= allowed_here)

        # Hard constraint: No professor attends two defenses simultaneously (exact OR overlapping intervals, jury OR supervisor)
        for prof in professors:
            for clique in time_cliques:
                busy_vars = []
                for proj in projects:
                    p_id = proj.project_id
                    for s_id in clique:
                        if (p_id, prof.professor_id, s_id) in pms:
                            busy_vars.append(pms[(p_id, prof.professor_id, s_id)])
                        if (
                            cfg.check_supervisor_slot_conflict
                            and proj.supervisor_id == prof.professor_id
                            and (p_id, s_id) in ps
                        ):
                            busy_vars.append(ps[(p_id, s_id)])
                if len(busy_vars) > 1:
                    model.Add(sum(busy_vars) <= 1)

        # Hard constraint: No student attends two simultaneous or overlapping defenses
        projs_by_student: Dict[int, List[int]] = {}
        for proj in projects:
            for sid in proj.student_ids:
                projs_by_student.setdefault(sid, []).append(proj.project_id)
        for _sid, st_proj_ids in projs_by_student.items():
            if len(st_proj_ids) <= 1:
                continue
            for clique in time_cliques:
                st_vars = [
                    ps[(p_id, s_id)]
                    for p_id in st_proj_ids
                    for s_id in clique
                    if (p_id, s_id) in ps
                ]
                if len(st_vars) > 1:
                    model.Add(sum(st_vars) <= 1)

        # Hard constraint: Max jury workload per professor + track workload for balancing
        workload_vars: Dict[int, cp_model.IntVar] = {}
        max_possible_load = max((p.maximum_jury_capacity for p in professors), default=0)
        for prof in professors:
            remaining_cap = max(0, prof.maximum_jury_capacity - prof.existing_jury_count)
            assigned_list = [
                pm[(proj.project_id, prof.professor_id)]
                for proj in projects
                if (proj.project_id, prof.professor_id) in pm
            ]
            w_var = model.NewIntVar(0, remaining_cap, f"load_{prof.professor_id}")
            if assigned_list:
                model.Add(sum(assigned_list) == w_var)
            else:
                model.Add(w_var == 0)
            workload_vars[prof.professor_id] = w_var

        # Soft constraint variables for workload fairness (minimize max_load - min_load among eligible)
        eligible_prof_ids = [p.professor_id for p in professors if p.is_jury_eligible]
        max_load_var = model.NewIntVar(0, max_possible_load, "max_jury_load")
        min_load_var = model.NewIntVar(0, max_possible_load, "min_jury_load")
        if eligible_prof_ids:
            for pid in eligible_prof_ids:
                total_p = workload_vars[pid] + prof_map[pid].existing_jury_count
                model.Add(max_load_var >= total_p)
                model.Add(min_load_var <= total_p)
        else:
            model.Add(max_load_var == 0)
            model.Add(min_load_var == 0)

        # Soft constraint: compact slot usage (prefer earlier slots slightly to avoid fragmented gaps)
        slot_order = {sl.slot_id: idx for idx, sl in enumerate(sorted(slots, key=lambda s: (s.date, s.start_time)))}

        # Integer weighted objective:
        # Maximize: w_compat * sum(score * pm) - w_balance * (max_load - min_load) * 100 - w_compact * sum(slot_idx * ps)
        compat_terms = []
        for (p_id, prof_id), m_var in pm.items():
            # Compatibility score integer in 0..100
            raw_score = compatibility_scores.get((p_id, prof_id), 50.0)
            int_score = int(round(max(0.0, min(100.0, raw_score))))
            # Bonus +5 for senior grade as President to encourage natural academic hierarchy
            prof = prof_map[prof_id]
            compat_terms.append(int_score * m_var)
            if (p_id, prof_id, "PRESIDENT") in pj:
                if "professeur" in normalize_text(prof.academic_grade):
                    compat_terms.append(8 * pj[(p_id, prof_id, "PRESIDENT")])

        slot_penalty_terms = [
            slot_order[s_id] * var for (_p_id, s_id), var in ps.items()
        ]

        spread_var = model.NewIntVar(0, max_possible_load, "load_spread")
        model.Add(spread_var == max_load_var - min_load_var)

        model.Maximize(
            cfg.weight_compatibility * sum(compat_terms)
            - cfg.weight_workload_balance * 100 * spread_var
            - cfg.weight_slot_compactness * sum(slot_penalty_terms)
        )

        # Solve with configured time limit
        solver = cp_model.CpSolver()
        solver.parameters.max_time_in_seconds = float(max(1, cfg.time_limit_seconds))
        solver.parameters.num_search_workers = 2
        status_code = solver.Solve(model)
        status_str = _status_name(status_code)
        elapsed = round(time_mod.perf_counter() - start_ts, 4)

        if status_code not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
            diag = self._build_infeasibility_diagnostics(
                projects, professors, rooms, slots, effective_avail, conflicts, cfg
            )
            val_report = validate_jury_schedule(
                [], projects, professors, rooms, slots, effective_avail, conflicts, cfg
            )
            return (
                JurySolveResult(
                    solver_status=status_str,
                    is_optimal=False,
                    execution_time_seconds=elapsed,
                    scheduled_count=0,
                    unscheduled_project_ids=[p.project_id for p in projects],
                    scheduled_defenses=[],
                    workload_distribution=[],
                    objective_value=None,
                    objective_breakdown={},
                    validation_report=val_report,
                    diagnostics=diag,
                ),
                was_pruned,
            )

        # Extract solution
        assigned_load_counts: Dict[int, int] = {
            prof.professor_id: int(solver.Value(workload_vars[prof.professor_id]))
            for prof in professors
        }

        scheduled_defenses: List[ScheduledDefenseOut] = []
        compat_sum_actual = 0.0
        slot_pen_actual = 0.0

        for proj in projects:
            p_id = proj.project_id
            chosen_slot_id = None
            chosen_room_id = None
            for sl in feasible_slots_by_project[p_id]:
                if solver.Value(ps[(p_id, sl.slot_id)]) == 1:
                    chosen_slot_id = sl.slot_id
                    slot_pen_actual += slot_order[sl.slot_id]
                    for rm in rooms:
                        if (p_id, rm.room_id, sl.slot_id) in prs and solver.Value(prs[(p_id, rm.room_id, sl.slot_id)]) == 1:
                            chosen_room_id = rm.room_id
                            break
                    break

            assert chosen_slot_id is not None and chosen_room_id is not None
            sl_obj = slot_map[chosen_slot_id]
            rm_obj = room_map[chosen_room_id]

            members: List[JuryMemberAssignmentOut] = []
            for role in roles_by_project[p_id]:
                for prof in eligible_profs_by_project[p_id]:
                    if solver.Value(pj[(p_id, prof.professor_id, role)]) == 1:
                        c_score = round(compatibility_scores.get((p_id, prof.professor_id), 50.0), 1)
                        compat_sum_actual += c_score
                        expl = self._build_member_explanation(
                            proj=proj,
                            prof=prof,
                            role=role,
                            slot=sl_obj,
                            compat_score=c_score,
                            assigned_workload=assigned_load_counts[prof.professor_id],
                        )
                        members.append(
                            JuryMemberAssignmentOut(
                                professor_id=prof.professor_id,
                                professor_name=prof.full_name,
                                role=role,
                                compatibility_score=c_score,
                                explanation=expl,
                            )
                        )
                        break

            sup_name = prof_map[proj.supervisor_id].full_name if proj.supervisor_id in prof_map else None
            scheduled_defenses.append(
                ScheduledDefenseOut(
                    project_id=p_id,
                    project_title=proj.title,
                    student_name=proj.student_name,
                    academic_level=proj.academic_level,
                    domain=proj.domain,
                    supervisor_id=proj.supervisor_id,
                    supervisor_name=sup_name,
                    room_id=rm_obj.room_id,
                    room_name=rm_obj.name,
                    slot_id=sl_obj.slot_id,
                    date=sl_obj.date.isoformat(),
                    start_time=sl_obj.start_time.strftime("%H:%M"),
                    end_time=sl_obj.end_time.strftime("%H:%M"),
                    slot_label=sl_obj.label or f"{sl_obj.date.isoformat()} {sl_obj.start_time.strftime('%H:%M')}",
                    jury_members=members,
                    student_ids=list(proj.student_ids),
                )
            )

        # Sort chronologically for readability
        scheduled_defenses.sort(key=lambda d: (d.date, d.start_time, d.room_name))

        # Independent post-solve validation
        validation_report = validate_jury_schedule(
            scheduled_defenses=scheduled_defenses,
            projects=projects,
            professors=professors,
            rooms=rooms,
            slots=slots,
            available_prof_slots=effective_avail,
            conflicts=conflicts,
            config=cfg,
        )

        # Workload distribution summary
        workload_dist = []
        for prof in professors:
            assigned_now = assigned_load_counts[prof.professor_id]
            workload_dist.append(
                {
                    "professor_id": prof.professor_id,
                    "full_name": prof.full_name,
                    "assigned_jury_count": assigned_now + prof.existing_jury_count,
                    "maximum_jury_capacity": prof.maximum_jury_capacity,
                    "utilization_pct": round(
                        ((assigned_now + prof.existing_jury_count) / prof.maximum_jury_capacity) * 100.0, 1
                    )
                    if prof.maximum_jury_capacity > 0
                    else 0.0,
                }
            )
        workload_dist.sort(key=lambda x: (-x["assigned_jury_count"], x["full_name"]))

        total_assigned_seats = sum(len(roles_by_project[p.project_id]) for p in projects)
        avg_compat = round(compat_sum_actual / max(1, total_assigned_seats), 1)
        spread_val = int(solver.Value(spread_var))

        return (
            JurySolveResult(
                solver_status=status_str,
                is_optimal=(status_code == cp_model.OPTIMAL),
                execution_time_seconds=elapsed,
                scheduled_count=len(scheduled_defenses),
                unscheduled_project_ids=[],
                scheduled_defenses=scheduled_defenses,
                workload_distribution=workload_dist,
                objective_value=round(float(solver.ObjectiveValue()), 2),
                objective_breakdown={
                    "average_jury_compatibility_pct": avg_compat,
                    "compatibility_weighted_gain": round(cfg.weight_compatibility * compat_sum_actual, 1),
                    "workload_spread": spread_val,
                    "workload_balance_penalty": round(cfg.weight_workload_balance * 100 * spread_val, 1),
                    "slot_compactness_penalty": round(cfg.weight_slot_compactness * slot_pen_actual, 1),
                },
                validation_report=validation_report,
                diagnostics=[],
            ),
            was_pruned,
        )


def compute_schedule_diff(
    previous_schedule: List[Dict[str, object]],
    new_schedule: List[Dict[str, object]],
) -> Dict[str, object]:
    """Compare previous persisted defense schedule with newly solved schedule."""
    prev_map = {int(item["project_id"]): item for item in previous_schedule}
    new_map = {int(item["project_id"]): item for item in new_schedule}

    added = []
    removed = []
    modified = []
    unchanged = 0

    for pid, new_item in new_map.items():
        if pid not in prev_map:
            added.append({"project_id": pid, "project_title": new_item["project_title"]})
            continue
        old_item = prev_map[pid]
        changes = []
        if old_item.get("slot_id") != new_item.get("slot_id"):
            changes.append(
                f"Créneau : {old_item.get('date')} {old_item.get('start_time')} → {new_item.get('date')} {new_item.get('start_time')}"
            )
        if old_item.get("room_id") != new_item.get("room_id"):
            changes.append(f"Salle : {old_item.get('room_name')} → {new_item.get('room_name')}")
        old_jury = {(m["role"], m["professor_id"]) for m in old_item.get("jury_members", [])}
        new_jury = {(m["role"], m["professor_id"]) for m in new_item.get("jury_members", [])}
        if old_jury != new_jury:
            changes.append("Composition du jury modifiée")
        if changes:
            modified.append(
                {
                    "project_id": pid,
                    "project_title": new_item["project_title"],
                    "changes": changes,
                }
            )
        else:
            unchanged += 1

    for pid, old_item in prev_map.items():
        if pid not in new_map:
            removed.append({"project_id": pid, "project_title": old_item["project_title"]})

    return {
        "had_previous_schedule": len(prev_map) > 0,
        "added_count": len(added),
        "removed_count": len(removed),
        "modified_count": len(modified),
        "unchanged_count": unchanged,
        "added": added,
        "removed": removed,
        "modified": modified,
    }
