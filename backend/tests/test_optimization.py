"""Automated tests for Google OR-Tools CP-SAT Jury Scheduling, Defense Scheduling, Validator, and Global Allocation."""
from __future__ import annotations

from datetime import date, time

from app.optimization_engine.allocation_solver import GlobalSupervisorAllocator
from app.optimization_engine.jury_scheduler import JuryAndDefenseScheduler, compute_schedule_diff
from app.optimization_engine.models import (
    AllocationProfessorInput,
    AllocationProjectInput,
    ConflictInput,
    DefenseSlotInput,
    JuryConfig,
    ProfessorForJury,
    ProjectForJury,
    RoomInput,
)


def _build_base_problem():
    profs = [
        ProfessorForJury(1, "Prof A", 1, "Professeur", "IA", ["Intelligence Artificielle"], ["Python", "CNN"], 3, True),
        ProfessorForJury(2, "Prof B", 1, "MC A", "IA", ["Intelligence Artificielle"], ["Python", "PyTorch"], 3, True),
        ProfessorForJury(3, "Prof C", 1, "Professeur", "Cyber", ["Cybersécurité"], ["Network Security", "SIEM"], 3, True),
        ProfessorForJury(4, "Prof D", 1, "MC A", "GL", ["Génie Logiciel"], ["React", "Java"], 3, True),
        ProfessorForJury(5, "Prof E", 1, "MC B", "Data", ["Science des Données"], ["Spark", "SQL"], 3, True),
        ProfessorForJury(6, "Prof F", 1, "MC B", "IoT", ["Systèmes Embarqués et IoT"], ["C++", "MQTT"], 3, True),
    ]
    projects = [
        ProjectForJury(10, "Projet IA", "Intelligence Artificielle", ["Python", "CNN"], supervisor_id=1, department_id=1, student_name="Etud 1"),
        ProjectForJury(11, "Projet Cyber", "Cybersécurité", ["Network Security"], supervisor_id=3, department_id=1, student_name="Etud 2"),
        ProjectForJury(12, "Projet GL", "Génie Logiciel", ["React", "Java"], supervisor_id=4, department_id=1, student_name="Etud 3"),
        ProjectForJury(13, "Projet Data", "Science des Données", ["Spark"], supervisor_id=5, department_id=1, student_name="Etud 4"),
    ]
    rooms = [
        RoomInput(1, "Salle A1", 30, "Bloc A"),
        RoomInput(2, "Salle B2", 30, "Bloc B"),
    ]
    slots = [
        DefenseSlotInput(1, date(2027, 6, 15), time(9, 0), time(10, 30), "S1"),
        DefenseSlotInput(2, date(2027, 6, 15), time(11, 0), time(12, 30), "S2"),
        DefenseSlotInput(3, date(2027, 6, 15), time(14, 0), time(15, 30), "S3"),
    ]
    avail = {(p.professor_id, s.slot_id) for p in profs for s in slots}
    # Remove one availability to verify solver respects unavailability
    avail.discard((2, 1))
    conflicts = [ConflictInput(project_id=10, professor_id=3, reason="Conflit déclaré")]
    compat = {(pj.project_id, pf.professor_id): (95.0 if pj.domain in pf.domains else 55.0) for pj in projects for pf in profs}
    return projects, profs, rooms, slots, avail, conflicts, compat


def test_ortools_jury_scheduler_satisfies_all_hard_constraints():
    projects, profs, rooms, slots, avail, conflicts, compat = _build_base_problem()
    scheduler = JuryAndDefenseScheduler()
    cfg = JuryConfig(required_roles=["PRESIDENT", "EXAMINER"], exclude_supervisor=True, time_limit_seconds=10)

    res = scheduler.solve(projects, profs, rooms, slots, avail, conflicts, compat, cfg)

    assert res.solver_status in ("OPTIMAL", "FEASIBLE")
    assert res.scheduled_count == len(projects)
    assert res.validation_report.is_valid is True
    assert all(c.passed for c in res.validation_report.checks)

    for d in res.scheduled_defenses:
        member_ids = [m.professor_id for m in d.jury_members]
        # Supervisor excluded
        assert d.supervisor_id not in member_ids
        # Conflict (project 10, prof 3) respected
        if d.project_id == 10:
            assert 3 not in member_ids
        # Availability (prof 2 unavailable on slot 1) respected
        if d.slot_id == 1:
            assert 2 not in member_ids
        # Grounded explanations present
        for m in d.jury_members:
            assert len(m.explanation) >= 2


def test_ortools_detects_infeasibility_with_diagnostics():
    projects, profs, rooms, slots, avail, conflicts, compat = _build_base_problem()
    # Restrict to 1 room and 1 slot for 4 projects -> mathematically INFEASIBLE
    scheduler = JuryAndDefenseScheduler()
    res = scheduler.solve(
        projects=projects,
        professors=profs,
        rooms=[rooms[0]],
        slots=[slots[0]],
        available_prof_slots=avail,
        conflicts=conflicts,
        compatibility_scores=compat,
        config=JuryConfig(required_roles=["PRESIDENT", "EXAMINER"], exclude_supervisor=True, time_limit_seconds=5),
    )
    assert res.solver_status == "INFEASIBLE"
    assert res.is_optimal is False
    assert res.scheduled_count == 0
    assert len(res.diagnostics) >= 1


def test_schedule_diff_detects_modifications():
    prev = [
        {"project_id": 10, "project_title": "P10", "slot_id": 1, "date": "2027-06-15", "start_time": "09:00", "room_id": 1, "room_name": "A1", "jury_members": [{"role": "PRESIDENT", "professor_id": 2}]},
    ]
    new = [
        {"project_id": 10, "project_title": "P10", "slot_id": 2, "date": "2027-06-15", "start_time": "11:00", "room_id": 2, "room_name": "B2", "jury_members": [{"role": "PRESIDENT", "professor_id": 2}]},
    ]
    diff = compute_schedule_diff(prev, new)
    assert diff["modified_count"] == 1
    assert len(diff["modified"][0]["changes"]) == 2


def test_global_allocator_preserves_confirmed_and_respects_capacity():
    allocator = GlobalSupervisorAllocator()
    projects = [
        AllocationProjectInput(1, "Confirmed Proj", "S1", "IA", confirmed_supervisor_id=1),
        AllocationProjectInput(2, "New IA Proj", "S2", "IA", confirmed_supervisor_id=None, preferred_professor_ids=[1]),
        AllocationProjectInput(3, "New Cyber Proj", "S3", "Cyber", confirmed_supervisor_id=None),
    ]
    profs = [
        AllocationProfessorInput(1, "Prof IA", maximum_supervision_capacity=1, current_confirmed_count=1, availability=True),  # FULL!
        AllocationProfessorInput(2, "Prof Cyber", maximum_supervision_capacity=2, current_confirmed_count=0, availability=True),
    ]
    compat = {(2, 1): 95.0, (2, 2): 60.0, (3, 1): 40.0, (3, 2): 92.0}
    out = allocator.solve(projects, profs, compat)
    assert out["preserved_confirmed_count"] == 1
    assert out["suggested_count"] == 2
    # Prof 1 is full (1/1) so both unassigned projects must go to Prof 2 (capacity 2)
    assert all(s["suggested_professor_id"] == 2 for s in out["suggestions"])


def test_ortools_prevents_overlapping_time_slot_room_and_professor_conflicts():
    """Two overlapping slots (09:00-10:00 vs 09:30-10:30) in a single room must be INFEASIBLE for 2 projects."""
    projects, profs, rooms, _slots, _avail, _conflicts, compat = _build_base_problem()
    ov_slots = [
        DefenseSlotInput(1, date(2027, 6, 20), time(9, 0), time(10, 0), "OV1"),
        DefenseSlotInput(2, date(2027, 6, 20), time(9, 30), time(10, 30), "OV2"),
    ]
    avail = {(p.professor_id, s.slot_id) for p in profs for s in ov_slots}
    scheduler = JuryAndDefenseScheduler()
    res = scheduler.solve(
        projects=projects[:2],
        professors=profs,
        rooms=[rooms[0]],  # Only 1 room for 2 overlapping slots!
        slots=ov_slots,
        available_prof_slots=avail,
        conflicts=[],
        compatibility_scores=compat,
        config=JuryConfig(required_roles=["PRESIDENT", "EXAMINER"], exclude_supervisor=True, time_limit_seconds=5),
    )
    assert res.solver_status == "INFEASIBLE"
    assert res.scheduled_count == 0


def test_ortools_prevents_student_simultaneous_defense_conflict():
    """Two projects sharing the same student_id cannot be scheduled into a single time slot even with 2 rooms."""
    projects, profs, rooms, slots, avail, _conflicts, compat = _build_base_problem()
    p1 = ProjectForJury(10, "P1", "Intelligence Artificielle", ["Python"], supervisor_id=1, department_id=1, student_name="Etud 1", student_ids=[42])
    p2 = ProjectForJury(11, "P2", "Cybersécurité", ["SIEM"], supervisor_id=3, department_id=1, student_name="Etud 1", student_ids=[42])
    scheduler = JuryAndDefenseScheduler()
    res = scheduler.solve(
        projects=[p1, p2],
        professors=profs,
        rooms=rooms,  # 2 rooms available
        slots=[slots[0]],  # Only 1 time slot!
        available_prof_slots=avail,
        conflicts=[],
        compatibility_scores=compat,
        config=JuryConfig(required_roles=["PRESIDENT", "EXAMINER"], exclude_supervisor=True, time_limit_seconds=5),
    )
    assert res.solver_status == "INFEASIBLE"
    assert res.scheduled_count == 0


def test_global_allocator_refuses_unsuitable_low_compatibility_match():
    """Global allocator must leave projects unassigned when no professor meets min_compatibility_score."""
    allocator = GlobalSupervisorAllocator()
    projects = [
        AllocationProjectInput(100, "Quantum Cryogenic Qubits", "S1", "Physique Quantique", confirmed_supervisor_id=None),
    ]
    profs = [
        AllocationProfessorInput(1, "Prof Networks", maximum_supervision_capacity=3, current_confirmed_count=0, availability=True),
    ]
    out = allocator.solve(projects, profs, {(100, 1): 3.8}, min_compatibility_score=20.0)
    assert out["suggested_count"] == 0
    assert out["unassigned_count"] == 1
    assert 100 in out["unassigned_project_ids"]
    assert 100 in out["unassigned_reasons"]


def test_matcher_applies_cross_department_penalty_and_missing_skills_warning():
    """Cross-department penalty reduces cross-dept score and missing skills emits an explicit note."""
    from app.ai.matcher import ProfessorCandidate, ProjectMatchInput, SupervisorMatcher

    m = SupervisorMatcher()
    prof_bio = ProfessorCandidate(
        professor_id=9, user_id=99, full_name="Prof Bio", email="bio@univ.dz",
        department_name="Biologie", department_id=2, academic_grade="Professeur",
        academic_specialization="Bioinformatics", domains=["Bioinformatique"],
        technical_skills=["Python", "Bioinformatics"], programming_languages=[], frameworks=[],
        research_interests=["Genomics"], previous_experience="", supervision_history=[],
        maximum_supervision_capacity=3, current_supervision_count=0, availability=True,
    )
    proj = ProjectMatchInput(
        title="Genomic AI", description="Bioinformatics Python genomics",
        domain="Bioinformatique", technical_skills=["Python", "Bioinformatics"],
        research_interests=["Genomics"], department_id=1,
    )
    res_p0 = m.match(proj, [prof_bio], cross_department_penalty=0.0)
    res_p25 = m.match(proj, [prof_bio], cross_department_penalty=0.25)
    assert res_p25["recommendations"][0]["overall_score"] < res_p0["recommendations"][0]["overall_score"]

    proj_empty = ProjectMatchInput(
        title="Generic Web App", description="Simple app", domain="Informatique",
        technical_skills=[], research_interests=[], department_id=1,
    )
    res_empty = m.match(proj_empty, [prof_bio])
    expl_text = " ".join(res_empty["recommendations"][0]["explanations"])
    assert "non renseignées" in expl_text
