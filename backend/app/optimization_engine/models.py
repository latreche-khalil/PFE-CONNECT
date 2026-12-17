"""Data transfer models for OR-Tools jury assignment, defense scheduling, and global allocation."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, time
from typing import Dict, List, Optional


STANDARD_JURY_ROLE_POOL = ["PRESIDENT", "EXAMINER", "RAPPORTEUR", "MEMBER"]


@dataclass
class JuryConfig:
    required_roles: List[str] = field(default_factory=lambda: ["PRESIDENT", "EXAMINER"])
    licence_evaluators_count: Optional[int] = None
    master_evaluators_count: Optional[int] = None
    max_defenses_per_room_slot: int = 1
    licence_max_defenses_per_room_slot: Optional[int] = None
    master_max_defenses_per_room_slot: Optional[int] = None
    exclude_supervisor: bool = True
    check_supervisor_slot_conflict: bool = True
    enforce_department_match: bool = False
    time_limit_seconds: int = 15
    weight_compatibility: int = 100
    weight_workload_balance: int = 40
    weight_slot_compactness: int = 5


def resolve_level_max_per_room(config: JuryConfig, academic_level: str = "M2") -> int:
    """Return max simultaneous defenses allowed per room/slot for a given academic level (L3 vs M2)."""
    lvl = (academic_level or "M2").upper()
    fallback = max(1, min(3, int(getattr(config, "max_defenses_per_room_slot", 1) or 1)))
    raw = (
        getattr(config, "licence_max_defenses_per_room_slot", None)
        if lvl == "L3"
        else getattr(config, "master_max_defenses_per_room_slot", None)
    )
    if raw is None:
        return fallback
    return max(1, min(3, int(raw)))


def resolve_project_roles(config: JuryConfig, academic_level: str = "M2") -> List[str]:
    """Return the exact ordered list of required jury roles for a project based on its level (L3 vs M2)."""
    level = (academic_level or "M2").upper()
    desired = config.licence_evaluators_count if level == "L3" else config.master_evaluators_count
    if desired is None:
        return list(config.required_roles)
    n = max(1, min(4, int(desired)))
    if n == 1:
        if len(config.required_roles) == 1:
            return [config.required_roles[0]]
        return ["EXAMINER"]
    pool = list(dict.fromkeys([*config.required_roles, *STANDARD_JURY_ROLE_POOL]))
    return pool[:n]


@dataclass
class ProjectForJury:
    project_id: int
    title: str
    domain: str
    required_skills: List[str]
    supervisor_id: Optional[int]
    department_id: int
    student_name: str = ""
    academic_level: str = "M2"
    program_name: str = ""
    program_code: str = ""
    team_member_names: List[str] = field(default_factory=list)
    student_ids: List[int] = field(default_factory=list)


@dataclass
class ProfessorForJury:
    professor_id: int
    full_name: str
    department_id: int
    academic_grade: str
    academic_specialization: str
    domains: List[str]
    technical_skills: List[str]
    maximum_jury_capacity: int
    is_jury_eligible: bool = True
    existing_jury_count: int = 0


@dataclass
class RoomInput:
    room_id: int
    name: str
    capacity: int
    location: str


@dataclass
class DefenseSlotInput:
    slot_id: int
    date: date
    start_time: time
    end_time: time
    label: str = ""


def slots_overlap(a: DefenseSlotInput, b: DefenseSlotInput) -> bool:
    """Return True iff two defense slots share the same date and have overlapping time intervals."""
    return a.date == b.date and a.start_time < b.end_time and b.start_time < a.end_time


@dataclass
class ConflictInput:
    project_id: int
    professor_id: int
    reason: str


@dataclass
class JuryMemberAssignmentOut:
    professor_id: int
    professor_name: str
    role: str
    compatibility_score: float
    explanation: List[str]


@dataclass
class ScheduledDefenseOut:
    project_id: int
    project_title: str
    student_name: str
    domain: str
    supervisor_id: Optional[int]
    supervisor_name: Optional[str]
    room_id: int
    room_name: str
    slot_id: int
    date: str
    start_time: str
    end_time: str
    slot_label: str
    jury_members: List[JuryMemberAssignmentOut]
    academic_level: str = "M2"
    program_name: str = ""
    program_code: str = ""
    team_member_names: List[str] = field(default_factory=list)
    student_ids: List[int] = field(default_factory=list)


@dataclass
class ValidationCheck:
    rule_code: str
    rule_name: str
    passed: bool
    violations: List[str] = field(default_factory=list)


@dataclass
class ValidationReport:
    is_valid: bool
    checks: List[ValidationCheck]

    def to_dict(self) -> dict:
        return {
            "is_valid": self.is_valid,
            "checks": [
                {
                    "rule_code": c.rule_code,
                    "rule_name": c.rule_name,
                    "passed": c.passed,
                    "violations": c.violations,
                }
                for c in self.checks
            ],
        }


@dataclass
class JurySolveResult:
    solver_status: str  # OPTIMAL, FEASIBLE, INFEASIBLE, UNKNOWN
    is_optimal: bool
    execution_time_seconds: float
    scheduled_count: int
    unscheduled_project_ids: List[int]
    scheduled_defenses: List[ScheduledDefenseOut]
    workload_distribution: List[Dict[str, object]]
    objective_value: Optional[float]
    objective_breakdown: Dict[str, float]
    validation_report: ValidationReport
    diagnostics: List[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        return {
            "solver_status": self.solver_status,
            "is_optimal": self.is_optimal,
            "execution_time_seconds": self.execution_time_seconds,
            "scheduled_count": self.scheduled_count,
            "unscheduled_count": len(self.unscheduled_project_ids),
            "unscheduled_project_ids": self.unscheduled_project_ids,
            "scheduled_defenses": [
                {
                    "project_id": d.project_id,
                    "project_title": d.project_title,
                    "student_name": d.student_name,
                    "academic_level": d.academic_level,
                    "program_name": d.program_name,
                    "program_code": d.program_code,
                    "team_member_names": d.team_member_names,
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
                for d in self.scheduled_defenses
            ],
            "workload_distribution": self.workload_distribution,
            "objective_value": self.objective_value,
            "objective_breakdown": self.objective_breakdown,
            "validation_report": self.validation_report.to_dict(),
            "diagnostics": self.diagnostics,
        }


# --- Global Student-Supervisor Allocation Models ---

@dataclass
class AllocationProjectInput:
    project_id: int
    title: str
    student_name: str
    domain: str
    confirmed_supervisor_id: Optional[int] = None
    preferred_professor_ids: List[int] = field(default_factory=list)


@dataclass
class AllocationProfessorInput:
    professor_id: int
    full_name: str
    maximum_supervision_capacity: int
    current_confirmed_count: int
    availability: bool = True
    preferred_project_ids: List[int] = field(default_factory=list)
