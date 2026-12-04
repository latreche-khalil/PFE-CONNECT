"""Global Department-Level Student-Supervisor Allocation Engine (Google OR-Tools CP-SAT).

Preserves all existing confirmed supervisions, respects professor capacities, maximizes
technical compatibility + student/professor preferences, and balances supervision workload.
Admin always reviews suggested allocations before confirmation.
"""
from __future__ import annotations

import time as time_mod
from typing import Dict, List, Optional, Set, Tuple

from ortools.sat.python import cp_model

from app.optimization_engine.models import AllocationProfessorInput, AllocationProjectInput


class GlobalSupervisorAllocator:
    """CP-SAT department-wide student-supervisor allocation optimizer."""

    def solve(
        self,
        projects: List[AllocationProjectInput],
        professors: List[AllocationProfessorInput],
        compatibility_scores: Dict[Tuple[int, int], float],
        time_limit_seconds: int = 10,
        min_compatibility_score: float = 20.0,
        allowed_pairs: Optional[Set[Tuple[int, int]]] = None,
    ) -> Dict[str, object]:
        start_ts = time_mod.perf_counter()

        unassigned = [p for p in projects if p.confirmed_supervisor_id is None]
        preserved = [p for p in projects if p.confirmed_supervisor_id is not None]

        if not unassigned:
            return {
                "solver_status": "OPTIMAL",
                "is_optimal": True,
                "execution_time_seconds": round(time_mod.perf_counter() - start_ts, 4),
                "preserved_confirmed_count": len(preserved),
                "suggested_count": 0,
                "unassigned_count": 0,
                "unassigned_project_ids": [],
                "unassigned_reasons": {},
                "suggestions": [],
                "objective_explanation": "Tous les projets disposent déjà d'un encadrant confirmé.",
            }

        eligible_profs = [
            prof
            for prof in professors
            if prof.availability and prof.current_confirmed_count < prof.maximum_supervision_capacity
        ]

        model = cp_model.CpModel()
        x: Dict[Tuple[int, int], cp_model.IntVar] = {}
        eligible_profs_for_project: Dict[int, List[AllocationProfessorInput]] = {}

        for proj in unassigned:
            proj_elig: List[AllocationProfessorInput] = []
            for prof in eligible_profs:
                pair = (proj.project_id, prof.professor_id)
                if allowed_pairs is not None and pair not in allowed_pairs:
                    continue
                compat = compatibility_scores.get(pair, 0.0)
                has_explicit_pref = (
                    prof.professor_id in proj.preferred_professor_ids
                    or proj.project_id in prof.preferred_project_ids
                )
                if compat < min_compatibility_score and not has_explicit_pref:
                    continue
                x[pair] = model.NewBoolVar(f"alloc_{proj.project_id}_{prof.professor_id}")
                proj_elig.append(prof)
            eligible_profs_for_project[proj.project_id] = proj_elig
            # Hard constraint: assign each project to at most one eligible & suitable supervisor
            if proj_elig:
                model.Add(sum(x[(proj.project_id, prof.professor_id)] for prof in proj_elig) <= 1)

        # Hard constraint: respect remaining professor capacity
        total_load_vars: Dict[int, cp_model.IntVar] = {}
        max_cap_overall = max((p.maximum_supervision_capacity for p in professors), default=1)
        for prof in eligible_profs:
            rem = prof.maximum_supervision_capacity - prof.current_confirmed_count
            assigned_here = [
                x[(proj.project_id, prof.professor_id)]
                for proj in unassigned
                if (proj.project_id, prof.professor_id) in x
            ]
            if assigned_here:
                model.Add(sum(assigned_here) <= rem)
            tl = model.NewIntVar(0, prof.maximum_supervision_capacity, f"sup_load_{prof.professor_id}")
            if assigned_here:
                model.Add(tl == prof.current_confirmed_count + sum(assigned_here))
            else:
                model.Add(tl == prof.current_confirmed_count)
            total_load_vars[prof.professor_id] = tl

        max_load = model.NewIntVar(0, max_cap_overall, "max_sup_load")
        min_load = model.NewIntVar(0, max_cap_overall, "min_sup_load")
        if eligible_profs:
            for prof in eligible_profs:
                model.Add(max_load >= total_load_vars[prof.professor_id])
                model.Add(min_load <= total_load_vars[prof.professor_id])
        else:
            model.Add(max_load == 0)
            model.Add(min_load == 0)

        # Objective: maximize assigned suitable projects + compatibility + preferences - workload spread
        obj_terms = []
        for (proj_id, prof_id), var in x.items():
            proj = next(p for p in unassigned if p.project_id == proj_id)
            prof = next(p for p in eligible_profs if p.professor_id == prof_id)
            compat = int(round(compatibility_scores.get((proj_id, prof_id), 0.0)))
            pref_bonus = 15 if prof_id in proj.preferred_professor_ids else 0
            prof_pref_bonus = 10 if proj_id in prof.preferred_project_ids else 0
            obj_terms.append((500 + compat * 3 + pref_bonus + prof_pref_bonus) * var)

        model.Maximize(sum(obj_terms) - 80 * (max_load - min_load))

        solver = cp_model.CpSolver()
        solver.parameters.max_time_in_seconds = float(max(1, time_limit_seconds))
        status_code = solver.Solve(model)
        elapsed = round(time_mod.perf_counter() - start_ts, 4)

        status_map = {
            cp_model.OPTIMAL: "OPTIMAL",
            cp_model.FEASIBLE: "FEASIBLE",
            cp_model.INFEASIBLE: "INFEASIBLE",
            cp_model.UNKNOWN: "UNKNOWN",
        }
        status_str = status_map.get(status_code, "UNKNOWN")

        suggestions = []
        unassigned_after = []
        unassigned_reasons: Dict[int, str] = {}
        if status_code in (cp_model.OPTIMAL, cp_model.FEASIBLE):
            for proj in unassigned:
                chosen = None
                for prof in eligible_profs_for_project.get(proj.project_id, []):
                    if solver.Value(x[(proj.project_id, prof.professor_id)]) == 1:
                        chosen = prof
                        break
                if chosen:
                    score = round(compatibility_scores.get((proj.project_id, chosen.professor_id), 0.0), 1)
                    reasons = [f"Compatibilité technique calculée : {score}%."]
                    if chosen.professor_id in proj.preferred_professor_ids:
                        reasons.append("Correspond à une préférence exprimée par l'étudiant.")
                    if proj.project_id in chosen.preferred_project_ids:
                        reasons.append("Intérêt préalablement exprimé par l'enseignant.")
                    reasons.append(
                        f"Capacité disponible respectée ({chosen.current_confirmed_count}/{chosen.maximum_supervision_capacity} avant affectation)."
                    )
                    suggestions.append(
                        {
                            "project_id": proj.project_id,
                            "project_title": proj.title,
                            "student_name": proj.student_name,
                            "domain": proj.domain,
                            "suggested_professor_id": chosen.professor_id,
                            "suggested_professor_name": chosen.full_name,
                            "compatibility_score": score,
                            "reasons": reasons,
                        }
                    )
                else:
                    unassigned_after.append(proj.project_id)
                    if not eligible_profs_for_project.get(proj.project_id):
                        unassigned_reasons[proj.project_id] = (
                            f"Aucun encadrant éligible ne dépasse le seuil minimal de compatibilité ({int(min_compatibility_score)}%)."
                        )
                    else:
                        unassigned_reasons[proj.project_id] = (
                            "Capacité maximale atteinte chez tous les encadrants compatibles."
                        )

        return {
            "solver_status": status_str,
            "is_optimal": status_code == cp_model.OPTIMAL,
            "execution_time_seconds": elapsed,
            "preserved_confirmed_count": len(preserved),
            "suggested_count": len(suggestions),
            "unassigned_count": len(unassigned_after),
            "unassigned_project_ids": unassigned_after,
            "unassigned_reasons": unassigned_reasons,
            "suggestions": suggestions,
            "objective_explanation": (
                f"Maximisation du nombre de projets affectés (seuil minimal {int(min_compatibility_score)}%), "
                "de la compatibilité technique globale (×3), des préférences mutuelles et équilibrage de la charge, "
                "tout en préservant les encadrements confirmés."
            ),
        }
