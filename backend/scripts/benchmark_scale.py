"""Scalability benchmark for AI Matching and OR-Tools CP-SAT Jury Scheduling at 20, 50, 100, and 200 projects.

Measures real execution times (never fabricated):
- Matching response time
- Database query time
- OR-Tools optimization time
- Scheduled projects count & solver status

Usage:
    python -m scripts.benchmark_scale
"""
from __future__ import annotations

import random
import time
from datetime import date, time as dt_time, timedelta
from typing import List, Set, Tuple

from app.ai.matcher import MatchingWeights, ProfessorCandidate, ProjectMatchInput, SupervisorMatcher
from app.core.database import SessionLocal
from app.models.entities import Professor, Project
from app.optimization_engine.jury_scheduler import JuryAndDefenseScheduler
from app.optimization_engine.models import (
    ConflictInput,
    DefenseSlotInput,
    JuryConfig,
    ProfessorForJury,
    ProjectForJury,
    RoomInput,
)

DOMAINS = [
    ("Intelligence Artificielle", ["Python", "PyTorch", "Deep Learning", "CNN", "Computer Vision", "Explainable AI"]),
    ("Cybersécurité", ["Python", "Network Security", "Intrusion Detection", "SIEM", "Cryptography"]),
    ("Génie Logiciel", ["Java", "Spring Boot", "React", "TypeScript", "PostgreSQL", "CI/CD"]),
    ("Science des Données", ["Python", "SQL", "Apache Spark", "Kafka", "Data Engineering"]),
    ("Systèmes Embarqués et IoT", ["C++", "Embedded Systems", "IoT", "MQTT", "ESP32", "Edge AI"]),
    ("Cloud Computing", ["Docker", "Kubernetes", "Terraform", "DevOps", "Observability"]),
    ("Optimisation et Recherche Opérationnelle", ["Python", "OR-Tools", "Constraint Programming", "Scheduling"]),
]


def run_scale_case(n_projects: int) -> dict:
    rng = random.Random(42 + n_projects)
    # Realistic faculty scale: ~0.45 professors per project (e.g., 20->12, 50->24, 100->45, 200->85)
    n_profs = max(12, int(n_projects * 0.45))
    n_rooms = max(4, min(14, n_projects // 12 + 3))
    n_slots = max(6, (n_projects // n_rooms) + 4)

    profs_match: List[ProfessorCandidate] = []
    profs_jury: List[ProfessorForJury] = []
    max_jury_cap = max(5, int((n_projects * 2) / n_profs) + 3)

    for i in range(1, n_profs + 1):
        dom, skills = DOMAINS[i % len(DOMAINS)]
        profs_match.append(
            ProfessorCandidate(
                professor_id=i,
                user_id=i,
                full_name=f"Dr. Professeur {i}",
                email=f"prof{i}@bench.dz",
                department_name="Informatique",
                academic_grade="Professeur" if i % 3 == 0 else "Maître de Conférences A",
                academic_specialization=dom,
                domains=[dom],
                technical_skills=skills,
                programming_languages=["Python"],
                frameworks=[],
                research_interests=[dom],
                previous_experience=f"Expérience en {dom} avec {', '.join(skills)}",
                supervision_history=[],
                maximum_supervision_capacity=4,
                current_supervision_count=i % 3,
                availability=True,
            )
        )
        profs_jury.append(
            ProfessorForJury(
                professor_id=i,
                full_name=f"Dr. Professeur {i}",
                department_id=1,
                academic_grade="Professeur" if i % 3 == 0 else "Maître de Conférences A",
                academic_specialization=dom,
                domains=[dom],
                technical_skills=skills,
                maximum_jury_capacity=max_jury_cap,
                is_jury_eligible=True,
            )
        )

    projects_jury: List[ProjectForJury] = []
    projects_match: List[Tuple[int, ProjectMatchInput]] = []
    for j in range(1, n_projects + 1):
        dom, skills = DOMAINS[j % len(DOMAINS)]
        sup_id = ((j - 1) % n_profs) + 1
        projects_jury.append(
            ProjectForJury(
                project_id=j,
                title=f"Projet PFE #{j} - {dom}",
                domain=dom,
                required_skills=skills[:4],
                supervisor_id=sup_id,
                department_id=1,
                student_name=f"Étudiant {j}",
            )
        )
        projects_match.append(
            (
                j,
                ProjectMatchInput(
                    title=f"Projet PFE #{j} - {dom}",
                    description=f"Conception d'une solution avancée en {dom} utilisant {', '.join(skills[:4])}.",
                    domain=dom,
                    technical_skills=skills[:4],
                ),
            )
        )

    rooms = [RoomInput(room_id=r, name=f"Salle {r}", capacity=30, location="Bloc Info") for r in range(1, n_rooms + 1)]
    base_day = date(2027, 6, 15)
    slot_times = [(dt_time(9, 0), dt_time(10, 30)), (dt_time(11, 0), dt_time(12, 30)), (dt_time(14, 0), dt_time(15, 30)), (dt_time(16, 0), dt_time(17, 30))]
    slots = []
    for s_idx in range(n_slots):
        d = base_day + timedelta(days=s_idx // 4)
        st_t, en_t = slot_times[s_idx % 4]
        slots.append(DefenseSlotInput(slot_id=s_idx + 1, date=d, start_time=st_t, end_time=en_t))

    avail: Set[Tuple[int, int]] = set()
    for p in profs_jury:
        for sl in slots:
            if rng.random() > 0.08:  # 92% availability
                avail.add((p.professor_id, sl.slot_id))

    conflicts = [
        ConflictInput(project_id=k, professor_id=((k + 2) % n_profs) + 1, reason="Benchmark conflict")
        for k in range(1, min(n_projects, 10) + 1)
    ]

    # 1. Measure single-project AI matching response time
    matcher = SupervisorMatcher()
    t0 = time.perf_counter()
    matcher.match(projects_match[0][1], profs_match, weights=MatchingWeights(), force_tfidf=True)
    single_match_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    # Fast synthetic compatibility scores for large matrix so solver time is isolated cleanly
    compat = {}
    for pj in projects_jury:
        for pf in profs_jury:
            compat[(pj.project_id, pf.professor_id)] = 92.0 if pj.domain in pf.domains else 48.0

    # 2. Measure OR-Tools CP-SAT scheduling time
    scheduler = JuryAndDefenseScheduler()
    cfg = JuryConfig(
        required_roles=["PRESIDENT", "EXAMINER"],
        exclude_supervisor=True,
        time_limit_seconds=20,
    )
    t1 = time.perf_counter()
    result = scheduler.solve(
        projects=projects_jury,
        professors=profs_jury,
        rooms=rooms,
        slots=slots,
        available_prof_slots=avail,
        conflicts=conflicts,
        compatibility_scores=compat,
        config=cfg,
    )
    opt_s = round(time.perf_counter() - t1, 4)

    return {
        "projects": n_projects,
        "professors": n_profs,
        "rooms": n_rooms,
        "slots": n_slots,
        "single_match_ms": single_match_ms,
        "optimization_time_s": opt_s,
        "solver_status": result.solver_status,
        "scheduled": result.scheduled_count,
        "hard_constraints_valid": result.validation_report.is_valid,
    }


def main() -> None:
    # Measure DB query latency on seeded database
    db = SessionLocal()
    try:
        t_db = time.perf_counter()
        _p = db.query(Project).all()
        _pr = db.query(Professor).all()
        db_ms = round((time.perf_counter() - t_db) * 1000.0, 2)
    finally:
        db.close()

    print(f"\n=== PFE CONNECT — Benchmark de Passage à l'Échelle (Latence requête DB seed: {db_ms} ms) ===")
    print(f"{'Projets':>8} {'Profs':>6} {'Salles':>7} {'Créneaux':>9} {'Match(ms)':>10} {'OR-Tools(s)':>12} {'Statut':>11} {'Planifiés':>10} {'Valide':>7}")
    print("-" * 92)
    for n in [20, 50, 100, 200]:
        row = run_scale_case(n)
        print(
            f"{row['projects']:>8} {row['professors']:>6} {row['rooms']:>7} {row['slots']:>9} "
            f"{row['single_match_ms']:>10.2f} {row['optimization_time_s']:>12.4f} "
            f"{row['solver_status']:>11} {row['scheduled']:>10} {str(row['hard_constraints_valid']):>7}"
        )


if __name__ == "__main__":
    main()
