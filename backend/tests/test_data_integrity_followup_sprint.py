"""Isolated regression tests for the Data Integrity Follow-up Sprint (Tasks 1-4)."""
from __future__ import annotations

import os
import tempfile

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base, get_db
from app.core.security import hash_password
from app.main import app
from app.models.entities import (
    AcademicDomain,
    AcademicLevel,
    DefenseSlot,
    Department,
    DepartmentMatchingConfig,
    EvaluationCriterion,
    EvaluationRubric,
    JuryAssignment,
    Professor,
    Project,
    ProjectTeam,
    ResearchInterest,
    Room,
    Skill,
    Student,
    User,
)
from app.modules.academic_config.service import resolve_academic_domain
from app.modules.students import router as students_router_mod
from scripts.seed import (
    DEMO_ADMIN_PASSWORD,
    DEMO_PROF_PASSWORD,
    DEMO_STUDENT_PASSWORD,
    seed_database,
)


@pytest.fixture()
def isolated_db():
    fd, db_path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    url = f"sqlite:///{db_path}"
    eng = create_engine(url, connect_args={"check_same_thread": False, "timeout": 30}, future=True)
    Base.metadata.create_all(bind=eng)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=eng, future=True)

    db = TestingSessionLocal()
    seed_database(db, force=True)
    db.close()

    def _override_get_db():
        s = TestingSessionLocal()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = _override_get_db
    yield TestingSessionLocal
    app.dependency_overrides.clear()
    eng.dispose()
    if os.path.exists(db_path):
        os.remove(db_path)


def _login(client: TestClient, email: str, password: str) -> dict:
    r = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


# ---------------------------------------------------------------------------
# Task 1 — Student Taxonomy Synchronization & Atomic Rollback
# ---------------------------------------------------------------------------
def test_student_profile_syncs_m2m_taxonomies_without_duplicates_and_rolls_back(isolated_db, monkeypatch):
    client = TestClient(app)
    db = isolated_db()
    st = db.query(Student).join(User).filter(User.is_active.is_(True)).first()
    st_id = st.id
    st_email = st.user.email
    db.close()

    st_h = _login(client, st_email, DEMO_STUDENT_PASSWORD)

    # 1. Add existing + brand-new skills & research interests (with whitespace & duplicates)
    r1 = client.put(
        "/api/v1/students/me",
        headers=st_h,
        json={
            "technical_skills": ["  Python  ", "Python", "StudentSyncSkillX"],
            "research_interests": ["  StudentSyncInterestY  ", "StudentSyncInterestY"],
        },
    )
    assert r1.status_code == 200, r1.text
    assert r1.json()["technical_skills"] == ["Python", "StudentSyncSkillX"]
    assert r1.json()["research_interests"] == ["StudentSyncInterestY"]

    db = isolated_db()
    st_db = db.query(Student).filter(Student.id == st_id).first()
    assert "StudentSyncSkillX" in {s.name for s in st_db.skills_rel}
    assert "Python" in {s.name for s in st_db.skills_rel}
    assert "StudentSyncInterestY" in {ri.name for ri in st_db.research_interests_rel}
    skills_count_after_first = db.query(Skill).count()
    ri_count_after_first = db.query(ResearchInterest).count()
    db.close()

    # 2. Re-saving same skills/interests with different casing MUST NOT create duplicate taxonomy rows
    r_dup = client.put(
        "/api/v1/students/me",
        headers=st_h,
        json={
            "technical_skills": ["python", "studentsyncskillx"],
            "research_interests": ["studentsyncinteresty"],
        },
    )
    assert r_dup.status_code == 200, r_dup.text

    db = isolated_db()
    assert db.query(Skill).count() == skills_count_after_first
    assert db.query(ResearchInterest).count() == ri_count_after_first
    db.close()

    # 3. Removing a skill and research interest removes stale M:N rows cleanly
    r2 = client.put(
        "/api/v1/students/me",
        headers=st_h,
        json={
            "technical_skills": ["Python"],
            "research_interests": ["Quantum ML Student Audit"],
        },
    )
    assert r2.status_code == 200, r2.text

    db = isolated_db()
    st_db = db.query(Student).filter(Student.id == st_id).first()
    assert "StudentSyncSkillX" not in {s.name for s in st_db.skills_rel}
    assert "Python" in {s.name for s in st_db.skills_rel}
    assert "StudentSyncInterestY" not in {ri.name for ri in st_db.research_interests_rel}
    assert "Quantum ML Student Audit" in {ri.name for ri in st_db.research_interests_rel}
    db.close()

    # 4. Simulated sync failure rolls back BOTH JSON profile columns and M:N tables atomically
    def _boom(_db, _st):
        raise RuntimeError("Simulated student taxonomy sync failure")

    monkeypatch.setattr(students_router_mod, "sync_student_taxonomies", _boom)
    fail_client = TestClient(app, raise_server_exceptions=False)
    r_fail = fail_client.put(
        "/api/v1/students/me",
        headers=st_h,
        json={
            "full_name": "Should Rollback Student Name",
            "technical_skills": ["ShouldNotPersistStudentSkill"],
            "research_interests": ["ShouldNotPersistInterest"],
        },
    )
    assert r_fail.status_code == 500

    db = isolated_db()
    st_after = db.query(Student).filter(Student.id == st_id).first()
    assert st_after.user.full_name != "Should Rollback Student Name"
    assert "ShouldNotPersistStudentSkill" not in (st_after.technical_skills or [])
    assert "ShouldNotPersistInterest" not in (st_after.research_interests or [])
    db.close()


# ---------------------------------------------------------------------------
# Task 2 — Bulk Import (groups_topics/confirm) Validation & Atomic Rollback
# ---------------------------------------------------------------------------
def test_bulk_import_groups_topics_enforces_rules_and_rolls_back_atomically(isolated_db):
    client = TestClient(app)
    db = isolated_db()
    admin_email = db.query(User).filter(User.role == "ADMIN").first().email
    dept = db.query(Department).order_by(Department.id).first()

    dmc = db.query(DepartmentMatchingConfig).filter_by(department_id=dept.id).first()
    if not dmc:
        dmc = DepartmentMatchingConfig(department_id=dept.id, allow_cross_department_supervisors=False)
        db.add(dmc)
    else:
        dmc.allow_cross_department_supervisors = False

    other_dept = Department(
        name="Département Chimie Import Test",
        code="CHIM_IMP",
        faculty_id=dept.faculty_id,
        faculty_name=dept.faculty_name,
    )
    db.add(other_dept)
    db.flush()

    def _mk_prof(email, name, dept_id, max_cap, cur_cap, avail=True, active=True, jury_elig=True):
        u = User(
            full_name=name, email=email, password_hash=hash_password(DEMO_PROF_PASSWORD),
            role="PROFESSOR", department_id=dept_id, is_active=active,
        )
        db.add(u)
        db.flush()
        p = Professor(
            user_id=u.id, department_id=dept_id, academic_specialization="IA",
            maximum_supervision_capacity=max_cap, current_supervision_count=cur_cap,
            availability=avail, is_jury_eligible=jury_elig,
        )
        db.add(p)
        db.flush()
        return p

    p_one_slot = _mk_prof("imp.oneslot@univ-pfe.dz", "Prof Imp OneSlot", dept.id, max_cap=2, cur_cap=1, jury_elig=False)
    p_unavail = _mk_prof("imp.unavail@univ-pfe.dz", "Prof Imp Unavail", dept.id, max_cap=4, cur_cap=0, avail=False)
    p_inactive = _mk_prof("imp.inactive@univ-pfe.dz", "Prof Imp Inactive", dept.id, max_cap=4, cur_cap=0, active=False)
    p_cross = _mk_prof("imp.cross@univ-pfe.dz", "Prof Imp Cross", other_dept.id, max_cap=4, cur_cap=0)

    # Existing student who already owns a project
    existing_busy_proj = db.query(Project).first()
    busy_student = db.query(Student).filter(Student.id == existing_busy_proj.student_id).first()
    busy_email = busy_student.user.email
    busy_name = busy_student.user.full_name
    busy_num = busy_student.student_number
    p_one_slot_id = p_one_slot.id
    db.commit()

    baseline_projects = db.query(Project).count()
    baseline_students = db.query(Student).count()
    baseline_teams = db.query(ProjectTeam).count()
    db.close()

    admin_h = _login(client, admin_email, DEMO_ADMIN_PASSWORD)

    def _row(title: str, s_name: str, s_email: str, s_num: str, sup_email: str) -> dict:
        return {
            "project_title": title,
            "project_description": f"Description complète pour {title} dans le département informatique.",
            "domain": "Intelligence Artificielle",
            "skills": ["Python", "FastAPI"],
            "academic_year": "Master 2 - 2026/2027",
            "specialization": "Master 2 — Intelligence Artificielle (IA)",
            "level": "M2",
            "supervisor_email": sup_email,
            "student_entries": [{"name": s_name, "email": s_email, "number": s_num}],
        }

    # Case A: Batch assigns 2 projects to a professor with ONLY 1 remaining slot -> 409 + FULL rollback (Row 1 NOT persisted)
    r_cap = client.post(
        "/api/v1/reporting/import/groups_topics/confirm",
        headers=admin_h,
        json={
            "filename": "over_capacity.csv",
            "rows": [
                _row("Import Cap Row 1", "Stu Cap A", "stu.cap.a@univ-pfe.dz", "2026ICAP1", "imp.oneslot@univ-pfe.dz"),
                _row("Import Cap Row 2", "Stu Cap B", "stu.cap.b@univ-pfe.dz", "2026ICAP2", "imp.oneslot@univ-pfe.dz"),
            ],
        },
    )
    assert r_cap.status_code == 409

    # Case B: Unavailable professor on Row 2 -> 409 + FULL rollback
    r_unavail = client.post(
        "/api/v1/reporting/import/groups_topics/confirm",
        headers=admin_h,
        json={
            "filename": "unavail.csv",
            "rows": [
                _row("Import Unavail Row 1", "Stu Unav A", "stu.unav.a@univ-pfe.dz", "2026IUNA1", "imp.oneslot@univ-pfe.dz"),
                _row("Import Unavail Row 2", "Stu Unav B", "stu.unav.b@univ-pfe.dz", "2026IUNA2", "imp.unavail@univ-pfe.dz"),
            ],
        },
    )
    assert r_unavail.status_code == 409

    # Case C: Inactive professor -> 400 + FULL rollback
    r_inact = client.post(
        "/api/v1/reporting/import/groups_topics/confirm",
        headers=admin_h,
        json={
            "filename": "inactive.csv",
            "rows": [
                _row("Import Inact Row 1", "Stu Inact A", "stu.inact.a@univ-pfe.dz", "2026IINA1", "imp.inactive@univ-pfe.dz"),
            ],
        },
    )
    assert r_inact.status_code == 400

    # Case D: Cross-department professor when disallowed -> 400 + FULL rollback
    r_cross = client.post(
        "/api/v1/reporting/import/groups_topics/confirm",
        headers=admin_h,
        json={
            "filename": "cross.csv",
            "rows": [
                _row("Import Cross Row 1", "Stu Cross A", "stu.cross.a@univ-pfe.dz", "2026ICRS1", "imp.cross@univ-pfe.dz"),
            ],
        },
    )
    assert r_cross.status_code == 400

    # Case E: Student who already has an active project -> 409 + FULL rollback
    r_busy = client.post(
        "/api/v1/reporting/import/groups_topics/confirm",
        headers=admin_h,
        json={
            "filename": "busy_student.csv",
            "rows": [
                _row("Import Busy Row 1", "Stu Clean X", "stu.clean.x@univ-pfe.dz", "2026IBSY1", "imp.oneslot@univ-pfe.dz"),
                _row("Import Busy Row 2", busy_name, busy_email, busy_num, ""),
            ],
        },
    )
    assert r_busy.status_code == 409

    # Verify ZERO partial records leaked from Cases A-E and professor capacity was NOT mutated
    db = isolated_db()
    assert db.query(Project).count() == baseline_projects
    assert db.query(Student).count() == baseline_students
    assert db.query(ProjectTeam).count() == baseline_teams
    p_check = db.query(Professor).filter_by(id=p_one_slot_id).first()
    assert p_check.current_supervision_count == 1
    assert p_check.maximum_supervision_capacity == 2
    assert p_check.is_jury_eligible is False
    db.close()

    # Case F: Valid batch (1 project for p_one_slot + 1 unassigned project) succeeds atomically
    r_ok = client.post(
        "/api/v1/reporting/import/groups_topics/confirm",
        headers=admin_h,
        json={
            "filename": "valid_batch.csv",
            "rows": [
                _row("Import Valid Row 1", "Stu Valid A", "stu.valid.a@univ-pfe.dz", "2026IVLD1", "imp.oneslot@univ-pfe.dz"),
                _row("Import Valid Row 2", "Stu Valid B", "stu.valid.b@univ-pfe.dz", "2026IVLD2", ""),
            ],
        },
    )
    assert r_ok.status_code == 200, r_ok.text
    assert r_ok.json()["imported_count"] == 2

    db = isolated_db()
    p_after = db.query(Professor).filter_by(id=p_one_slot_id).first()
    assert p_after.current_supervision_count == 2
    assert p_after.maximum_supervision_capacity == 2
    assert p_after.is_jury_eligible is False  # Existing professor flag preserved!
    st_valid_a = db.query(Student).filter_by(student_number="2026IVLD1").first()
    assert "Python" in {s.name for s in st_valid_a.skills_rel}
    db.close()


# ---------------------------------------------------------------------------
# Task 3 — Department-Specific Evaluation Rubrics Across Endpoints
# ---------------------------------------------------------------------------
def test_department_specific_evaluation_rubrics_across_endpoints(isolated_db):
    client = TestClient(app)
    db = isolated_db()

    admin_email = db.query(User).filter(User.role == "ADMIN").first().email
    info_dept = db.query(Department).order_by(Department.id).first()
    jury_prof = db.query(Professor).join(User).filter(User.is_active.is_(True)).first()
    sup_prof = db.query(Professor).join(User).filter(User.is_active.is_(True), Professor.id != jury_prof.id).first()

    # Provision a second department with its own distinct M2 evaluation rubric
    math_dept = Department(
        name="Département Mathématiques Rubric Test",
        code="MATH_RUB",
        faculty_id=info_dept.faculty_id,
        faculty_name=info_dept.faculty_name,
        is_active=True,
    )
    db.add(math_dept)
    db.flush()

    math_m2_lvl = AcademicLevel(department_id=math_dept.id, code="M2", label="Master 2", display_order=2, is_active=True)
    db.add(math_m2_lvl)
    db.flush()

    math_rubric = EvaluationRubric(
        department_id=math_dept.id,
        level_id=math_m2_lvl.id,
        name="Grille Maths M2",
        max_score=20.0,
        is_active=True,
    )
    db.add(math_rubric)
    db.flush()
    db.add_all(
        [
            EvaluationCriterion(rubric_id=math_rubric.id, code="math_proof", label="Rigueur Mathématique", weight=60.0, order_index=1),
            EvaluationCriterion(rubric_id=math_rubric.id, code="math_oral", label="Présentation Orale", weight=40.0, order_index=2),
        ]
    )

    # Create one project in MATH_RUB and one in INFO, assigning the same jury member to both
    def _mk_sched_proj(dept_obj, lvl_id, email, snum, title, slot_idx):
        u = User(
            full_name=f"Stu {snum}", email=email, password_hash=hash_password(DEMO_STUDENT_PASSWORD),
            role="STUDENT", department_id=dept_obj.id, is_active=True,
        )
        db.add(u)
        db.flush()
        st = Student(
            user_id=u.id, student_number=snum, department_id=dept_obj.id, level_id=lvl_id,
            academic_year="Master 2 - 2026/2027", specialization="Master 2",
        )
        db.add(st)
        db.flush()
        proj = Project(
            student_id=st.id, department_id=dept_obj.id, level_id=lvl_id, supervisor_id=sup_prof.id,
            title=title, description="Projet de test pour vérification de la grille par département.",
            domain="Mathématiques", status="DEFENSE_SCHEDULED", defense_eligible=True,
        )
        db.add(proj)
        db.flush()
        room = db.query(Room).order_by(Room.id).first()
        slots = db.query(DefenseSlot).order_by(DefenseSlot.id).all()
        db.add(
            JuryAssignment(
                project_id=proj.id, professor_id=jury_prof.id, role="PRESIDENT",
                room_id=room.id, defense_slot_id=slots[slot_idx].id, compatibility_score=85.0,
            )
        )
        db.flush()
        return proj

    info_m2_lvl = db.query(AcademicLevel).filter_by(department_id=info_dept.id, code="M2").first()
    p_math = _mk_sched_proj(math_dept, math_m2_lvl.id, "rub.math@univ-pfe.dz", "2026RM01", "Analyse Stochastique M2", 0)
    p_info = _mk_sched_proj(info_dept, info_m2_lvl.id if info_m2_lvl else None, "rub.info@univ-pfe.dz", "2026RI01", "Système Distribué M2", 1)
    db.commit()

    p_math_id, p_info_id = p_math.id, p_info.id
    math_dept_id, info_dept_id = math_dept.id, info_dept.id
    jury_email = jury_prof.user.email
    db.close()

    admin_h = _login(client, admin_email, DEMO_ADMIN_PASSWORD)
    jury_h = _login(client, jury_email, DEMO_PROF_PASSWORD)

    # 1. GET /evaluations/my-jury-assignments returns department-specific rubric for each project
    my_juries = client.get("/api/v1/evaluations/my-jury-assignments", headers=jury_h)
    assert my_juries.status_code == 200, my_juries.text
    by_pid = {item["project_id"]: item for item in my_juries.json()}

    math_keys = [c["key"] for c in by_pid[p_math_id]["rubric"]]
    info_keys = [c["key"] for c in by_pid[p_info_id]["rubric"]]
    assert math_keys == ["math_proof", "math_oral"]
    assert by_pid[p_math_id]["department_id"] == math_dept_id
    assert "math_proof" not in info_keys
    assert by_pid[p_info_id]["department_id"] == info_dept_id

    # 2. Submitting an evaluation using the rubric returned by my-jury-assignments succeeds (18*0.6 + 14*0.4 = 16.4)
    sub = client.post(
        f"/api/v1/evaluations/projects/{p_math_id}",
        headers=jury_h,
        json={"criteria_scores": {"math_proof": 18.0, "math_oral": 14.0}, "comments": "Excellente démonstration."},
    )
    assert sub.status_code == 200, sub.text
    assert abs(sub.json()["weighted_score"] - 16.4) < 0.01

    # 3. GET /evaluations/projects/{id} returns the matching MATH_RUB rubric
    summary = client.get(f"/api/v1/evaluations/projects/{p_math_id}", headers=jury_h)
    assert summary.status_code == 200
    assert [c["key"] for c in summary.json()["rubric"]] == ["math_proof", "math_oral"]

    # 4. PUT /evaluations/rubric?department_id=math_dept_id does NOT overwrite INFO's rubric
    info_rubric_before = client.get(f"/api/v1/evaluations/rubric?level=M2&department_id={info_dept_id}", headers=admin_h).json()["criteria"]
    upd = client.put(
        f"/api/v1/evaluations/rubric?department_id={math_dept_id}",
        headers=admin_h,
        json={
            "level": "M2",
            "criteria": [
                {"key": "math_proof", "label": "Rigueur", "weight": 70.0},
                {"key": "math_oral", "label": "Oral", "weight": 30.0},
            ],
        },
    )
    assert upd.status_code == 200, upd.text
    info_rubric_after = client.get(f"/api/v1/evaluations/rubric?level=M2&department_id={info_dept_id}", headers=admin_h).json()["criteria"]
    math_rubric_after = client.get(f"/api/v1/evaluations/rubric?level=M2&department_id={math_dept_id}", headers=admin_h).json()["criteria"]
    assert info_rubric_after == info_rubric_before
    assert [c["weight"] for c in math_rubric_after] == [70.0, 30.0]


# ---------------------------------------------------------------------------
# Task 4 — Academic Domain Consistency & Controlled Creation
# ---------------------------------------------------------------------------
def test_academic_domain_consistency_and_controlled_creation(isolated_db):
    client = TestClient(app)
    db = isolated_db()
    admin_email = db.query(User).filter(User.role == "ADMIN").first().email
    dept = db.query(Department).order_by(Department.id).first()
    prof = db.query(Professor).join(User).filter(User.is_active.is_(True)).first()
    prof_id = prof.id
    prof_email = prof.user.email

    # Seed an inactive domain & a shared vs department-specific domain with same name
    inactive_dom = AcademicDomain(
        department_id=dept.id,
        name="Domaine Obsolète Test",
        slug="domaine-obsolete-test",
        is_active=False,
    )
    shared_dom = AcademicDomain(
        department_id=None,
        name="Bio-Informatique Partagée",
        slug="bio-informatique-partagee",
        is_active=True,
    )
    dept_dom = AcademicDomain(
        department_id=dept.id,
        name="Bio-Informatique Partagée",
        slug="bio-informatique-partagee",
        is_active=True,
    )
    db.add_all([inactive_dom, shared_dom, dept_dom])
    db.commit()

    # 1. resolve_academic_domain normalizes apostrophes/accents, ignores inactive, prefers dept-scoped, and never auto-creates
    resolved_si = resolve_academic_domain(db, "  Systemes d’Information  ", dept.id)
    assert resolved_si is not None and "information" in resolved_si.slug

    assert resolve_academic_domain(db, "Domaine Obsolète Test", dept.id) is None

    resolved_prec = resolve_academic_domain(db, "bio-informatique partagee", dept.id)
    assert resolved_prec is not None and resolved_prec.id == dept_dom.id

    domains_before = db.query(AcademicDomain).count()
    assert resolve_academic_domain(db, "Custom Uncatalogued Domain XYZ", dept.id) is None
    assert db.query(AcademicDomain).count() == domains_before
    dept_id = dept.id
    db.close()

    # 2. Professor saving a custom domain preserves JSON profile string without creating duplicate/bogus AcademicDomain
    prof_h = _login(client, prof_email, DEMO_PROF_PASSWORD)
    r_prof = client.put(
        "/api/v1/professors/me",
        headers=prof_h,
        json={"domains": ["Systèmes d’Information", "Custom Uncatalogued Domain XYZ"]},
    )
    assert r_prof.status_code == 200, r_prof.text
    assert r_prof.json()["domains"] == ["Systèmes d’Information", "Custom Uncatalogued Domain XYZ"]

    db = isolated_db()
    assert db.query(AcademicDomain).count() == domains_before
    p_db = db.query(Professor).filter_by(id=prof_id).first()
    assert len(p_db.domains_rel) == 1
    assert "information" in p_db.domains_rel[0].slug
    db.close()

    # 3. Controlled admin creation via POST /academic/taxonomies/domains creates once and deduplicates variants
    admin_h = _login(client, admin_email, DEMO_ADMIN_PASSWORD)
    c1 = client.post(
        "/api/v1/academic/taxonomies/domains",
        headers=admin_h,
        json={"department_id": dept_id, "name": "Informatique Quantique d'Avenir"},
    )
    assert c1.status_code == 201, c1.text
    assert c1.json()["reused"] is False
    assert c1.json()["slug"] == "informatique-quantique-d-avenir"

    c2 = client.post(
        "/api/v1/academic/taxonomies/domains",
        headers=admin_h,
        json={"department_id": dept_id, "name": "  informatique quantique d’avenir "},
    )
    assert c2.status_code == 201, c2.text
    assert c2.json()["reused"] is True
    assert c2.json()["id"] == c1.json()["id"]
