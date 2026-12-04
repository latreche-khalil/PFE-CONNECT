"""Focused security and data integrity regression tests for the post-audit hardening sprint."""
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
    AcademicProgram,
    DefenseSlot,
    Department,
    DepartmentMatchingConfig,
    JuryAssignment,
    Professor,
    Project,
    ProjectTeam,
    Room,
    Student,
    User,
)
from app.modules.professors import router as professors_router_mod
from app.modules.teams.router import _check_same_cohort, normalize_cohort_label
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


def _create_user_student(
    db,
    *,
    email: str,
    full_name: str,
    student_number: str,
    department_id: int,
    specialization: str,
    academic_year: str = "Licence 3 - 2026/2027",
    program_id: int | None = None,
    level_id: int | None = None,
) -> tuple[User, Student]:
    u = User(
        full_name=full_name,
        email=email,
        password_hash=hash_password(DEMO_STUDENT_PASSWORD),
        role="STUDENT",
        department_id=department_id,
        is_active=True,
    )
    db.add(u)
    db.flush()
    s = Student(
        user_id=u.id,
        student_number=student_number,
        department_id=department_id,
        program_id=program_id,
        level_id=level_id,
        academic_year=academic_year,
        specialization=specialization,
        technical_skills=["Python"],
        research_interests=["AI"],
    )
    db.add(s)
    db.flush()
    return u, s


# ---------------------------------------------------------------------------
# Task 1 & Task 5 — Evaluation Authorization & Draft Grade Confidentiality
# ---------------------------------------------------------------------------
def test_evaluation_authorization_and_draft_confidentiality(isolated_db):
    client = TestClient(app)
    db = isolated_db()

    admin_user = db.query(User).filter(User.role == "ADMIN").first()
    profs = db.query(Professor).join(User).filter(User.is_active.is_(True)).limit(3).all()
    assert len(profs) == 3
    sup_prof, jury_prof, unrelated_prof = profs[0], profs[1], profs[2]

    dept = db.query(Department).first()
    u_owner, st_owner = _create_user_student(
        db,
        email="eval.owner@univ-pfe.dz",
        full_name="Eval Owner Student",
        student_number="2026EVAL01",
        department_id=dept.id,
        specialization="Master 2 — Intelligence Artificielle (IA)",
        academic_year="Master 2 - 2026/2027",
    )
    u_other, _ = _create_user_student(
        db,
        email="eval.other@univ-pfe.dz",
        full_name="Eval Unrelated Student",
        student_number="2026EVAL02",
        department_id=dept.id,
        specialization="Master 2 — Intelligence Artificielle (IA)",
        academic_year="Master 2 - 2026/2027",
    )

    proj = Project(
        student_id=st_owner.id,
        department_id=dept.id,
        supervisor_id=sup_prof.id,
        title="Secure Evaluation Boundary Project",
        description="A detailed private graduation project testing evaluation authorization boundaries.",
        domain="Intelligence Artificielle",
        status="DEFENSE_SCHEDULED",
        visibility="PRIVATE",
        defense_eligible=True,
    )
    db.add(proj)
    db.flush()

    room = db.query(Room).first()
    slot = db.query(DefenseSlot).first()
    db.add(
        JuryAssignment(
            project_id=proj.id,
            professor_id=jury_prof.id,
            role="PRESIDENT",
            room_id=room.id,
            defense_slot_id=slot.id,
            compatibility_score=88.0,
        )
    )
    db.commit()

    proj_id = proj.id
    admin_email = admin_user.email
    sup_email = sup_prof.user.email
    jury_email = jury_prof.user.email
    unrelated_prof_email = unrelated_prof.user.email
    owner_email = u_owner.email
    other_student_email = u_other.email
    db.close()

    admin_h = _login(client, admin_email, DEMO_ADMIN_PASSWORD)
    sup_h = _login(client, sup_email, DEMO_PROF_PASSWORD)
    jury_h = _login(client, jury_email, DEMO_PROF_PASSWORD)
    unrelated_prof_h = _login(client, unrelated_prof_email, DEMO_PROF_PASSWORD)
    owner_h = _login(client, owner_email, DEMO_STUDENT_PASSWORD)
    other_student_h = _login(client, other_student_email, DEMO_STUDENT_PASSWORD)

    # Assigned jury member submits a DRAFT evaluation
    sub_resp = client.post(
        f"/api/v1/evaluations/projects/{proj_id}",
        headers=jury_h,
        json={
            "criteria_scores": {
                "technical_quality": 16.0,
                "innovation": 15.0,
                "methodology": 15.0,
                "documentation": 16.0,
                "presentation": 17.0,
                "qa_defense": 16.0,
            },
            "comments": "Draft confidential deliberation remark.",
        },
    )
    assert sub_resp.status_code == 200, sub_resp.text

    # 1. Unrelated professor MUST be denied (403) on evaluations & workspace
    assert client.get(f"/api/v1/evaluations/projects/{proj_id}", headers=unrelated_prof_h).status_code == 403
    assert client.get(f"/api/v1/projects/{proj_id}/workspace", headers=unrelated_prof_h).status_code == 403

    # 2. Unrelated student MUST be denied (403)
    assert client.get(f"/api/v1/evaluations/projects/{proj_id}", headers=other_student_h).status_code == 403
    assert client.get(f"/api/v1/projects/{proj_id}/workspace", headers=other_student_h).status_code == 403

    # 3. Student owner CANNOT see DRAFT grade or evaluations
    r_owner_draft = client.get(f"/api/v1/evaluations/projects/{proj_id}", headers=owner_h)
    assert r_owner_draft.status_code == 200
    assert r_owner_draft.json()["is_published"] is False
    assert r_owner_draft.json()["defense_result"] is None
    assert "evaluations" not in r_owner_draft.json()
    ws_owner_draft = client.get(f"/api/v1/projects/{proj_id}/workspace", headers=owner_h).json()
    assert ws_owner_draft["evaluation_summary"]["is_published"] is False
    assert ws_owner_draft["evaluation_summary"]["final_score"] is None

    # 4. Non-jury supervisor is authorized (200) but CANNOT see unpublished DRAFT grade or raw criteria
    r_sup_draft = client.get(f"/api/v1/evaluations/projects/{proj_id}", headers=sup_h)
    assert r_sup_draft.status_code == 200
    assert r_sup_draft.json()["is_published"] is False
    assert r_sup_draft.json()["defense_result"] is None
    assert r_sup_draft.json()["evaluations"] == []
    ws_sup_draft = client.get(f"/api/v1/projects/{proj_id}/workspace", headers=sup_h).json()
    assert ws_sup_draft["evaluation_summary"]["is_published"] is False
    assert ws_sup_draft["evaluation_summary"]["final_score"] is None

    # 5. Assigned jury member & Admin CAN see DRAFT result and per-evaluator criteria_scores
    for h in (jury_h, admin_h):
        r_full = client.get(f"/api/v1/evaluations/projects/{proj_id}", headers=h)
        assert r_full.status_code == 200
        body = r_full.json()
        assert body["defense_result"]["status"] == "DRAFT"
        assert len(body["evaluations"]) == 1
        assert body["evaluations"][0]["criteria_scores"]["technical_quality"] == 16.0

    # 6. Admin approves & publishes official result
    r_app = client.post(f"/api/v1/evaluations/projects/{proj_id}/approve", headers=admin_h)
    assert r_app.status_code == 200

    # Unrelated professor & student remain strictly blocked (403) even after publication
    assert client.get(f"/api/v1/evaluations/projects/{proj_id}", headers=unrelated_prof_h).status_code == 403
    assert client.get(f"/api/v1/evaluations/projects/{proj_id}", headers=other_student_h).status_code == 403

    # Owner and non-jury supervisor now see published official result (supervisor still has private criteria redacted)
    r_owner_pub = client.get(f"/api/v1/evaluations/projects/{proj_id}", headers=owner_h).json()
    assert r_owner_pub["is_published"] is True
    assert r_owner_pub["defense_result"]["status"] == "APPROVED"

    r_sup_pub = client.get(f"/api/v1/evaluations/projects/{proj_id}", headers=sup_h).json()
    assert r_sup_pub["is_published"] is True
    assert r_sup_pub["defense_result"]["status"] == "APPROVED"
    assert r_sup_pub["evaluations"] == []
    ws_sup_pub = client.get(f"/api/v1/projects/{proj_id}/workspace", headers=sup_h).json()
    assert ws_sup_pub["evaluation_summary"]["is_published"] is True
    assert ws_sup_pub["evaluation_summary"]["final_score"] is not None


# ---------------------------------------------------------------------------
# Task 2 — Professor Skill / Domain / Research Interest M:N Synchronization
# ---------------------------------------------------------------------------
def test_professor_profile_syncs_m2m_taxonomies_and_rolls_back_on_error(isolated_db, monkeypatch):
    client = TestClient(app)
    db = isolated_db()
    prof = db.query(Professor).join(User).filter(User.is_active.is_(True)).first()
    prof_id = prof.id
    prof_email = prof.user.email
    avail_doms = [d.name for d in db.query(AcademicDomain).filter(AcademicDomain.is_active.is_(True)).limit(2).all()]
    assert len(avail_doms) >= 2
    db.close()

    prof_h = _login(client, prof_email, DEMO_PROF_PASSWORD)

    # 1. Update skills, languages, frameworks, domains, research interests -> M:N tables must sync
    r1 = client.put(
        "/api/v1/professors/me",
        headers=prof_h,
        json={
            "domains": [avail_doms[0], avail_doms[1]],
            "technical_skills": ["  SprintAuditSkillA  ", "Python", "Python"],
            "programming_languages": ["RustLangAudit"],
            "frameworks": ["FastAPIAuditFW"],
            "research_interests": ["Federated Privacy Audit"],
        },
    )
    assert r1.status_code == 200, r1.text
    assert r1.json()["technical_skills"] == ["SprintAuditSkillA", "Python"]

    db = isolated_db()
    p_db = db.query(Professor).filter(Professor.id == prof_id).first()
    skill_names = {s.name for s in p_db.skills_rel}
    ri_names = {ri.name for ri in p_db.research_interests_rel}
    dom_names = {d.name for d in p_db.domains_rel}
    assert "SprintAuditSkillA" in skill_names
    assert "RustLangAudit" in skill_names
    assert "FastAPIAuditFW" in skill_names
    assert "Federated Privacy Audit" in ri_names
    assert avail_doms[0] in dom_names and avail_doms[1] in dom_names
    db.close()

    # 2. Removing skills/domains/interests removes stale M:N links
    r2 = client.put(
        "/api/v1/professors/me",
        headers=prof_h,
        json={
            "domains": [avail_doms[0]],
            "technical_skills": ["Python"],
            "programming_languages": [],
            "frameworks": [],
            "research_interests": ["Explainable AI Audit"],
        },
    )
    assert r2.status_code == 200, r2.text

    db = isolated_db()
    p_db = db.query(Professor).filter(Professor.id == prof_id).first()
    skill_names_after = {s.name for s in p_db.skills_rel}
    ri_names_after = {ri.name for ri in p_db.research_interests_rel}
    dom_names_after = {d.name for d in p_db.domains_rel}
    assert "SprintAuditSkillA" not in skill_names_after
    assert "RustLangAudit" not in skill_names_after
    assert "FastAPIAuditFW" not in skill_names_after
    assert "Federated Privacy Audit" not in ri_names_after
    assert "Explainable AI Audit" in ri_names_after
    assert dom_names_after == {avail_doms[0]}
    db.close()

    # 3. Transaction rollback when sync_professor_taxonomies fails: JSON profile MUST NOT partially commit
    def _boom(_db, _prof):
        raise RuntimeError("Simulated taxonomy sync failure")

    monkeypatch.setattr(professors_router_mod, "sync_professor_taxonomies", _boom)
    failing_client = TestClient(app, raise_server_exceptions=False)
    r_fail = failing_client.put(
        "/api/v1/professors/me",
        headers=prof_h,
        json={
            "academic_specialization": "Should Rollback Cleanly",
            "technical_skills": ["ShouldNotPersistSkill"],
        },
    )
    assert r_fail.status_code == 500

    db = isolated_db()
    p_after_fail = db.query(Professor).filter(Professor.id == prof_id).first()
    assert p_after_fail.academic_specialization != "Should Rollback Cleanly"
    assert "ShouldNotPersistSkill" not in (p_after_fail.technical_skills or [])
    db.close()


# ---------------------------------------------------------------------------
# Task 3 — Professor Capacity, Availability & Department Validation on POST /projects/admin
# ---------------------------------------------------------------------------
def test_admin_project_creation_enforces_professor_capacity_availability_and_department(isolated_db):
    client = TestClient(app)
    db = isolated_db()
    admin_email = db.query(User).filter(User.role == "ADMIN").first().email
    dept = db.query(Department).first()

    # Create a second department with cross-dept disabled on primary dept
    dmc = db.query(DepartmentMatchingConfig).filter_by(department_id=dept.id).first()
    if not dmc:
        dmc = DepartmentMatchingConfig(department_id=dept.id, allow_cross_department_supervisors=False)
        db.add(dmc)
    else:
        dmc.allow_cross_department_supervisors = False

    other_dept = Department(
        name="Département Physique Test",
        code="PHYS_TEST",
        faculty_id=dept.faculty_id,
        faculty_name=dept.faculty_name,
    )
    db.add(other_dept)
    db.flush()

    # Create 3 free students in primary dept
    _, st1 = _create_user_student(
        db, email="cap.s1@univ-pfe.dz", full_name="Cap Student One", student_number="2026CAP01",
        department_id=dept.id, specialization="Master 2 — Intelligence Artificielle (IA)",
    )
    _, st2 = _create_user_student(
        db, email="cap.s2@univ-pfe.dz", full_name="Cap Student Two", student_number="2026CAP02",
        department_id=dept.id, specialization="Master 2 — Intelligence Artificielle (IA)",
    )
    _, st3 = _create_user_student(
        db, email="cap.s3@univ-pfe.dz", full_name="Cap Student Three", student_number="2026CAP03",
        department_id=dept.id, specialization="Master 2 — Intelligence Artificielle (IA)",
    )

    # Create controlled professors: full, unavailable, inactive, cross-dept, and 1-slot available
    def _mk_prof(email, name, dept_id, max_cap, cur_cap, avail=True, active=True):
        u = User(
            full_name=name, email=email, password_hash=hash_password(DEMO_PROF_PASSWORD),
            role="PROFESSOR", department_id=dept_id, is_active=active,
        )
        db.add(u)
        db.flush()
        p = Professor(
            user_id=u.id, department_id=dept_id, academic_specialization="IA",
            maximum_supervision_capacity=max_cap, current_supervision_count=cur_cap,
            availability=avail,
        )
        db.add(p)
        db.flush()
        return p

    p_full = _mk_prof("p.full@univ-pfe.dz", "Prof Full", dept.id, max_cap=2, cur_cap=2)
    p_unavail = _mk_prof("p.unavail@univ-pfe.dz", "Prof Unavail", dept.id, max_cap=4, cur_cap=0, avail=False)
    p_inactive = _mk_prof("p.inactive@univ-pfe.dz", "Prof Inactive", dept.id, max_cap=4, cur_cap=0, active=False)
    p_cross = _mk_prof("p.cross@univ-pfe.dz", "Prof CrossDept", other_dept.id, max_cap=4, cur_cap=0)
    p_one_slot = _mk_prof("p.oneslot@univ-pfe.dz", "Prof OneSlot", dept.id, max_cap=3, cur_cap=2)
    db.commit()

    ids = {
        "st1": st1.id, "st2": st2.id, "st3": st3.id,
        "full": p_full.id, "unavail": p_unavail.id, "inactive": p_inactive.id,
        "cross": p_cross.id, "one_slot": p_one_slot.id,
    }
    projects_before = db.query(Project).count()
    teams_before = db.query(ProjectTeam).count()
    db.close()

    admin_h = _login(client, admin_email, DEMO_ADMIN_PASSWORD)

    # 1. Full professor rejected (409) & no project/team created
    r_full = client.post(
        "/api/v1/projects/admin",
        headers=admin_h,
        json={
            "student_ids": [ids["st1"], ids["st2"]],
            "title": "Blocked Over Capacity Project",
            "description": "Should be rejected because supervisor capacity is full.",
            "supervisor_id": ids["full"],
        },
    )
    assert r_full.status_code == 409

    # 2. Unavailable professor rejected (409)
    r_unavail = client.post(
        "/api/v1/projects/admin",
        headers=admin_h,
        json={
            "student_ids": [ids["st1"]],
            "title": "Blocked Unavailable Prof Project",
            "description": "Should be rejected because supervisor is unavailable.",
            "supervisor_id": ids["unavail"],
        },
    )
    assert r_unavail.status_code == 409

    # 3. Inactive professor rejected (400)
    r_inactive = client.post(
        "/api/v1/projects/admin",
        headers=admin_h,
        json={
            "student_ids": [ids["st1"]],
            "title": "Blocked Inactive Prof Project",
            "description": "Should be rejected because supervisor user account is inactive.",
            "supervisor_id": ids["inactive"],
        },
    )
    assert r_inactive.status_code == 400

    # 4. Cross-department professor rejected (400)
    r_cross = client.post(
        "/api/v1/projects/admin",
        headers=admin_h,
        json={
            "student_ids": [ids["st1"]],
            "title": "Blocked Cross Department Project",
            "description": "Should be rejected because cross-department supervision is disabled.",
            "supervisor_id": ids["cross"],
        },
    )
    assert r_cross.status_code == 400

    # Verify zero partial DB writes occurred across all 4 rejected requests
    db = isolated_db()
    assert db.query(Project).count() == projects_before
    assert db.query(ProjectTeam).count() == teams_before
    assert db.query(Professor).filter_by(id=ids["full"]).first().current_supervision_count == 2
    db.close()

    # 5. Valid assignment consumes the single remaining slot (201), then second attempt is rejected (409)
    r_ok = client.post(
        "/api/v1/projects/admin",
        headers=admin_h,
        json={
            "student_ids": [ids["st1"]],
            "title": "Valid Last Slot Project",
            "description": "Consumes the exact last remaining supervision slot cleanly.",
            "supervisor_id": ids["one_slot"],
        },
    )
    assert r_ok.status_code == 201, r_ok.text

    r_second = client.post(
        "/api/v1/projects/admin",
        headers=admin_h,
        json={
            "student_ids": [ids["st3"]],
            "title": "Overbooking Second Attempt Project",
            "description": "Must be rejected once the professor reaches maximum capacity.",
            "supervisor_id": ids["one_slot"],
        },
    )
    assert r_second.status_code == 409

    db = isolated_db()
    assert db.query(Professor).filter_by(id=ids["one_slot"]).first().current_supervision_count == 3
    db.close()


# ---------------------------------------------------------------------------
# Task 4 — Team Cohort Normalization (Apostrophes + Stable program_id)
# ---------------------------------------------------------------------------
def test_team_cohort_normalization_apostrophes_and_program_id(isolated_db):
    client = TestClient(app)
    db = isolated_db()
    dept = db.query(Department).first()

    # Normalization helper sanity checks
    assert normalize_cohort_label("Licence 3 — SI (Systèmes d’Information)") == normalize_cohort_label(
        "Licence 3 - SI (Systemes d'Information)"
    )

    # 1. Legacy students with program_id=None and mismatched curly vs straight apostrophe MUST match
    u_curly, st_curly = _create_user_student(
        db,
        email="cohort.curly@univ-pfe.dz",
        full_name="Curly Apostrophe Student",
        student_number="2026COH01",
        department_id=dept.id,
        specialization="Licence 3 — SI (Systèmes d’Information)",
        academic_year="Licence 3 - 2026/2027",
        program_id=None,
    )
    u_straight, st_straight = _create_user_student(
        db,
        email="cohort.straight@univ-pfe.dz",
        full_name="Straight Apostrophe Student",
        student_number="2026COH02",
        department_id=dept.id,
        specialization="Licence 3 — SI (Systèmes d'Information)",
        academic_year="Licence 3 - 2026/2027",
        program_id=None,
    )
    assert _check_same_cohort(st_curly, st_straight) is None

    # 2. Stable program_id takes precedence over legacy string variations
    lvl_m2 = db.query(AcademicLevel).filter_by(department_id=dept.id, code="M2").first()
    progs = db.query(AcademicProgram).filter_by(department_id=dept.id).all()
    if len(progs) < 2:
        if not lvl_m2:
            lvl_m2 = AcademicLevel(department_id=dept.id, code="M2", label="Master 2", display_order=2)
            db.add(lvl_m2)
            db.flush()
        p_a = AcademicProgram(department_id=dept.id, level_id=lvl_m2.id, code="M2_AUDIT_A", name="Master 2 Audit A")
        p_b = AcademicProgram(department_id=dept.id, level_id=lvl_m2.id, code="M2_AUDIT_B", name="Master 2 Audit B")
        db.add_all([p_a, p_b])
        db.flush()
        prog_a_id, prog_b_id = p_a.id, p_b.id
    else:
        prog_a_id, prog_b_id = progs[0].id, progs[1].id

    _, st_pa1 = _create_user_student(
        db, email="prog.a1@univ-pfe.dz", full_name="Prog A One", student_number="2026PRG01",
        department_id=dept.id, specialization="Legacy Label One", program_id=prog_a_id,
    )
    _, st_pa2 = _create_user_student(
        db, email="prog.a2@univ-pfe.dz", full_name="Prog A Two", student_number="2026PRG02",
        department_id=dept.id, specialization="Different Legacy Label", program_id=prog_a_id,
    )
    _, st_pb = _create_user_student(
        db, email="prog.b1@univ-pfe.dz", full_name="Prog B One", student_number="2026PRG03",
        department_id=dept.id, specialization="Legacy Label One", program_id=prog_b_id,
    )
    assert _check_same_cohort(st_pa1, st_pa2) is None
    assert _check_same_cohort(st_pa1, st_pb) is not None

    db.commit()
    curly_email = u_curly.email
    straight_id = st_straight.id
    pb_id = st_pb.id
    db.close()

    # 3. End-to-end API flow: curly-apostrophe student creates team & invites straight-apostrophe student
    curly_h = _login(client, curly_email, DEMO_STUDENT_PASSWORD)
    avail = client.get("/api/v1/teams/available-students?search=Straight", headers=curly_h)
    assert avail.status_code == 200
    assert any(item["student_id"] == straight_id for item in avail.json())

    team_resp = client.post("/api/v1/teams", headers=curly_h, json={"name": "Equipe SI Normalisée", "max_size": 2})
    assert team_resp.status_code == 201, team_resp.text
    team_id = team_resp.json()["id"]

    inv_ok = client.post(
        f"/api/v1/teams/{team_id}/invite",
        headers=curly_h,
        json={"invited_student_id": straight_id, "message": "Binôme même filière SI"},
    )
    assert inv_ok.status_code == 201, inv_ok.text

    # Inviting a different cohort/program student is still strictly rejected (400)
    inv_bad = client.post(
        f"/api/v1/teams/{team_id}/invite",
        headers=curly_h,
        json={"invited_student_id": pb_id, "message": "Different cohort"},
    )
    assert inv_bad.status_code == 400

    # Saving profile in-team with straight apostrophe does NOT falsely trigger 409
    r_same_spec = client.put(
        "/api/v1/students/me",
        headers=curly_h,
        json={"specialization": "Licence 3 — SI (Systèmes d'Information)"},
    )
    assert r_same_spec.status_code == 200, r_same_spec.text

    # Changing to a genuinely different specialization while in team still triggers 409
    r_diff_spec = client.put(
        "/api/v1/students/me",
        headers=curly_h,
        json={"specialization": "Licence 3 — ISIL (Ingénierie des SI et du Logiciel)"},
    )
    assert r_diff_spec.status_code == 409


# ---------------------------------------------------------------------------
# Task 5 — Private Project & Matching Data Access Boundaries
# ---------------------------------------------------------------------------
def test_project_and_matching_data_access_boundaries(isolated_db):
    client = TestClient(app)
    db = isolated_db()

    admin_email = db.query(User).filter(User.role == "ADMIN").first().email
    profs = db.query(Professor).join(User).filter(User.is_active.is_(True)).limit(3).all()
    sup_prof, jury_prof, unrelated_prof = profs[0], profs[1], profs[2]
    dept = db.query(Department).first()

    u_owner, st_owner = _create_user_student(
        db, email="bnd.owner@univ-pfe.dz", full_name="Boundary Owner", student_number="2026BND01",
        department_id=dept.id, specialization="Master 2 — Intelligence Artificielle (IA)",
    )
    u_other, _ = _create_user_student(
        db, email="bnd.other@univ-pfe.dz", full_name="Boundary Other", student_number="2026BND02",
        department_id=dept.id, specialization="Master 2 — Intelligence Artificielle (IA)",
    )

    proj = Project(
        student_id=st_owner.id,
        department_id=dept.id,
        supervisor_id=sup_prof.id,
        title="Confidential Private Project Boundary Test",
        description="Private project used to verify strict role-based read and feedback boundaries.",
        domain="Intelligence Artificielle",
        status="SUPERVISED",
        visibility="PRIVATE",
        defense_eligible=True,
    )
    db.add(proj)
    db.flush()
    room = db.query(Room).first()
    slot = db.query(DefenseSlot).first()
    db.add(
        JuryAssignment(
            project_id=proj.id,
            professor_id=jury_prof.id,
            role="EXAMINER",
            room_id=room.id,
            defense_slot_id=slot.id,
            compatibility_score=80.0,
        )
    )
    db.commit()

    proj_id = proj.id
    sup_id = sup_prof.id
    sup_email = sup_prof.user.email
    jury_email = jury_prof.user.email
    unrelated_prof_email = unrelated_prof.user.email
    owner_email = u_owner.email
    other_email = u_other.email
    db.close()

    admin_h = _login(client, admin_email, DEMO_ADMIN_PASSWORD)
    sup_h = _login(client, sup_email, DEMO_PROF_PASSWORD)
    jury_h = _login(client, jury_email, DEMO_PROF_PASSWORD)
    unrelated_prof_h = _login(client, unrelated_prof_email, DEMO_PROF_PASSWORD)
    owner_h = _login(client, owner_email, DEMO_STUDENT_PASSWORD)
    other_h = _login(client, other_email, DEMO_STUDENT_PASSWORD)

    # GET /projects/{id}: allowed for owner, supervisor, assigned jury, admin; denied (403) for unrelated prof & student
    assert client.get(f"/api/v1/projects/{proj_id}", headers=owner_h).status_code == 200
    assert client.get(f"/api/v1/projects/{proj_id}", headers=sup_h).status_code == 200
    assert client.get(f"/api/v1/projects/{proj_id}", headers=jury_h).status_code == 200
    assert client.get(f"/api/v1/projects/{proj_id}", headers=admin_h).status_code == 200
    assert client.get(f"/api/v1/projects/{proj_id}", headers=unrelated_prof_h).status_code == 403
    assert client.get(f"/api/v1/projects/{proj_id}", headers=other_h).status_code == 403

    # GET /matching/projects/{id}/recommendations: denied (403) for unrelated professor & unrelated student
    assert client.get(f"/api/v1/matching/projects/{proj_id}/recommendations", headers=owner_h).status_code == 200
    assert client.get(f"/api/v1/matching/projects/{proj_id}/recommendations", headers=sup_h).status_code == 200
    assert client.get(f"/api/v1/matching/projects/{proj_id}/recommendations", headers=admin_h).status_code == 200
    assert client.get(f"/api/v1/matching/projects/{proj_id}/recommendations", headers=unrelated_prof_h).status_code == 403
    assert client.get(f"/api/v1/matching/projects/{proj_id}/recommendations", headers=other_h).status_code == 403

    # POST /matching/feedback: allowed for owner; denied (403) for unrelated student & unrelated professor
    fb_payload = {"project_id": proj_id, "professor_id": sup_id, "rating": "RELEVANT", "displayed_score": 85.0}
    assert client.post("/api/v1/matching/feedback", headers=owner_h, json=fb_payload).status_code == 201
    assert client.post("/api/v1/matching/feedback", headers=other_h, json=fb_payload).status_code == 403
    assert client.post("/api/v1/matching/feedback", headers=unrelated_prof_h, json=fb_payload).status_code == 403
