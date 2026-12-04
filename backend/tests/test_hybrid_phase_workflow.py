"""Tests for Academic Phase Locking, Pre-Formed Group/Topic Import, Batch Defense Slots & Hybrid PV Grading."""
from __future__ import annotations

import io
import os
import tempfile

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.audit_integrity import verify_audit_log_chain
from app.core.database import Base, get_db
from app.main import app
from app.models.entities import Professor, Project, Student, User
from scripts.seed import DEMO_ADMIN_PASSWORD, DEMO_STUDENT_PASSWORD, seed_database


@pytest.fixture()
def hybrid_client():
    fd, db_path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    eng = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False, "timeout": 30}, future=True)
    Base.metadata.create_all(bind=eng)
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=eng, future=True)

    db = SessionLocal()
    seed_database(db, force=True)
    db.close()

    def _override_get_db():
        s = SessionLocal()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = _override_get_db
    yield TestClient(app), SessionLocal
    app.dependency_overrides.clear()
    eng.dispose()
    if os.path.exists(db_path):
        try:
            os.remove(db_path)
        except OSError:
            pass


def _auth_headers(client: TestClient, email: str, password: str) -> dict:
    r = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_phase_lock_blocks_team_and_topic_but_allows_hybrid_supervision_scheduling_and_grading(hybrid_client):
    client, SessionLocal = hybrid_client
    admin_headers = _auth_headers(client, "admin@univ-pfe.dz", DEMO_ADMIN_PASSWORD)

    # 1. Lock team formation and topic selection while keeping supervision, scheduling & grading open
    phase_res = client.put(
        "/api/v1/analytics/phases",
        headers=admin_headers,
        json={
            "team_formation_open": False,
            "topic_selection_open": False,
            "supervisor_selection_open": True,
            "defense_scheduling_open": True,
            "grading_open": True,
        },
    )
    assert phase_res.status_code == 200, phase_res.text
    assert phase_res.json()["active_preset"] == "SUPERVISION_AND_DEFENSES"

    # Student without project cannot create a new team or new project when locked
    with SessionLocal() as db:
        free_student = (
            db.query(User)
            .join(Student, Student.user_id == User.id)
            .filter(~Student.id.in_(db.query(Project.student_id)))
            .first()
        )
        assert free_student is not None
        free_email = free_student.email
        prof_row = db.query(Professor).filter(Professor.availability.is_(True)).first()
        assert prof_row is not None
        prof_id = prof_row.id

    st_headers = _auth_headers(client, free_email, DEMO_STUDENT_PASSWORD)
    assert client.post("/api/v1/teams", headers=st_headers, json={"name": "Locked Team", "max_size": 2}).status_code == 403
    assert (
        client.post(
            "/api/v1/projects",
            headers=st_headers,
            json={
                "title": "Blocked Topic Submission",
                "description": "This should be rejected while topic selection is closed.",
            },
        ).status_code
        == 403
    )

    # 2. Admin imports pre-formed group + approved project (awaiting supervisor) via groups_topics CSV
    csv_payload = (
        "student1_name;student1_email;student1_number;student2_name;student2_email;student2_number;"
        "academic_year;specialization;project_title;project_description;domain;skills;supervisor_email\n"
        "Karim Mansouri;karim.pre@univ-pfe.dz;2026PRE001;Lina Saidi;lina.pre@univ-pfe.dz;2026PRE002;"
        "Master 2 - 2026/2027;Master 2 — Intelligence Artificielle (IA);"
        "Detection des anomalies medicales par apprentissage profond;"
        "Analyse d'images medicales avec reseaux profonds et explicabilite pour diagnostic clinique.;"
        "Intelligence Artificielle;Python, Deep Learning;\n"
    ).encode("utf-8")

    prev_res = client.post(
        "/api/v1/reporting/import/groups_topics/preview",
        headers=admin_headers,
        files={"file": ("preassigned.csv", io.BytesIO(csv_payload), "text/csv")},
    )
    assert prev_res.status_code == 200, prev_res.text
    assert prev_res.json()["valid_count"] == 1
    valid_rows = [r["normalized"] for r in prev_res.json()["rows"] if r["status"] == "VALID"]

    conf_res = client.post(
        "/api/v1/reporting/import/groups_topics/confirm",
        headers=admin_headers,
        json={"filename": "preassigned.csv", "rows": valid_rows},
    )
    assert conf_res.status_code == 200, conf_res.text
    assert conf_res.json()["imported_count"] == 1

    # Imported student logs in, views their pre-assigned project, and CAN still request a supervisor
    pre_headers = _auth_headers(client, "karim.pre@univ-pfe.dz", "Student123!")
    pre_projects = client.get("/api/v1/projects", headers=pre_headers).json()
    assert len(pre_projects) == 1
    proj_id = pre_projects[0]["id"]
    assert pre_projects[0]["supervisor_id"] is None

    rec_res = client.get(f"/api/v1/matching/projects/{proj_id}/recommendations", headers=pre_headers)
    assert rec_res.status_code == 200, rec_res.text
    assert len(rec_res.json()["recommendations"]) > 0

    req_res = client.post(
        "/api/v1/supervision-requests",
        headers=pre_headers,
        json={
            "project_id": proj_id,
            "professor_id": prof_id,
            "message": "Groupe et sujet valides, nous sollicitons votre encadrement.",
        },
    )
    assert req_res.status_code == 201, req_res.text

    # 3. Admin batch-generates defense slots cleanly
    slots_res = client.post(
        "/api/v1/scheduling/slots/generate",
        headers=admin_headers,
        json={
            "start_date": "2027-07-12",
            "end_date": "2027-07-13",
            "daily_start_time": "09:00:00",
            "daily_end_time": "12:00:00",
            "slot_duration_minutes": 45,
            "break_minutes": 15,
            "skip_weekdays": [4, 5],
        },
    )
    assert slots_res.status_code == 201, slots_res.text
    assert slots_res.json()["created_count"] == 6

    # 4. Admin records an official hybrid PV defense grade with audit log + SHA-256 verification
    pv_res = client.post(
        f"/api/v1/evaluations/projects/{proj_id}/admin-record",
        headers=admin_headers,
        json={
            "direct_final_score": 16.5,
            "comments": "Soutenance validee par le jury.",
            "reason": "Saisie PV officielle",
            "auto_approve": True,
        },
    )
    assert pv_res.status_code == 200, pv_res.text
    assert pv_res.json()["final_score"] == 16.5
    assert pv_res.json()["status"] == "APPROVED"

    with SessionLocal() as db:
        chain = verify_audit_log_chain(db)
        assert chain["is_valid"] is True


def test_csv_import_student_project_supervisor_and_cross_jury_scheduling(hybrid_client):
    """Uploading one CSV with student + project + supervisor marks projects defense-eligible and lets supervisors act as jury on OTHER projects."""
    client, _SessionLocal = hybrid_client
    admin_headers = _auth_headers(client, "admin@univ-pfe.dz", DEMO_ADMIN_PASSWORD)

    # Minimal CSV with student + project + new/existing supervisor names (even without emails/descriptions)
    csv_bytes = (
        "student1_name;project_title;domain;supervisor_name\n"
        "Nabil Hadj;Analyse de flux reseau par apprentissage profond;Securite Informatique;Dr. Tariq Benali\n"
        "Meriem Kaci;Plateforme distribuée de diagnostic medical;Intelligence Artificielle;Dr. Salima Zerrouki\n"
        "Walid Benameur;Detection d'intrusions IoT en temps reel;Reseaux & Securite;Dr. Farid Boukhelfa\n"
    ).encode("utf-8")

    prev = client.post(
        "/api/v1/reporting/import/groups_topics/preview",
        headers=admin_headers,
        files={"file": ("assigned_pfe.csv", io.BytesIO(csv_bytes), "text/csv")},
    )
    assert prev.status_code == 200, prev.text
    assert prev.json()["valid_count"] == 3

    valid_rows = [r["normalized"] for r in prev.json()["rows"] if r["status"] == "VALID"]
    conf = client.post(
        "/api/v1/reporting/import/groups_topics/confirm",
        headers=admin_headers,
        json={"filename": "assigned_pfe.csv", "rows": valid_rows},
    )
    assert conf.status_code == 200, conf.text
    assert conf.json()["imported_count"] == 3

    all_projects = client.get("/api/v1/projects", headers=admin_headers).json()
    imported_projects = [
        p
        for p in all_projects
        if p["title"]
        in {
            "Analyse de flux reseau par apprentissage profond",
            "Plateforme distribuée de diagnostic medical",
            "Detection d'intrusions IoT en temps reel",
        }
    ]
    assert len(imported_projects) == 3
    for p in imported_projects:
        assert p["supervisor_id"] is not None
        assert p["defense_eligible"] is True

    # Optimize jury schedule -> newly imported supervisors act as jury on OTHER projects, never their own
    opt_res = client.post(
        "/api/v1/jury/optimize",
        headers=admin_headers,
        json={
            "project_ids": [p["id"] for p in imported_projects],
            "exclude_supervisor": True,
            "persist": True,
            "run_async": False,
        },
    )
    assert opt_res.status_code == 200, opt_res.text
    schedule = client.get("/api/v1/jury/schedule", headers=admin_headers).json()
    scheduled_map = {d["project_id"]: d for d in schedule["scheduled_defenses"]}
    for p in imported_projects:
        assert p["id"] in scheduled_map
        jury_ids = {m["professor_id"] for m in scheduled_map[p["id"]]["jury_members"]}
        assert len(jury_ids) >= 2
        assert p["supervisor_id"] not in jury_ids


def test_seven_column_csv_template_and_multi_student_level_import(hybrid_client):
    """Official 7-column CSV template (`project_code;project_title;project_description;supervisor;students;domain;level`) imports teams, levels (L3/M2), and schedules juries cleanly."""
    client, _SessionLocal = hybrid_client
    admin_headers = _auth_headers(client, "admin@univ-pfe.dz", DEMO_ADMIN_PASSWORD)

    tpl_res = client.get("/api/v1/reporting/templates/groups_topics.csv", headers=admin_headers)
    assert tpl_res.status_code == 200
    tpl_lines = [
        ln.strip()
        for ln in tpl_res.text.lstrip("\ufeff").splitlines()
        if ln.strip() and not ln.strip().lstrip('"').startswith("#")
    ]
    assert tpl_lines[0] == "project_code;project_title;project_description;supervisor;students;domain;level"

    # Re-uploading the official downloaded template directly (with `#` comments) must parse cleanly
    tpl_prev = client.post(
        "/api/v1/reporting/import/groups_topics/preview",
        headers=admin_headers,
        files={"file": ("modele_groupes.csv", io.BytesIO(tpl_res.content), "text/csv")},
    )
    assert tpl_prev.status_code == 200, tpl_prev.text
    assert tpl_prev.json()["valid_count"] >= 1

    csv_7col = (
        "project_code;project_title;project_description;supervisor;students;domain;level\n"
        "PFE-26-01;IA Explicable pour Radiologie;Classification d'images medicales avec Grad-CAM;Dr. Samir Toumi;Amine Bouzidi, Ines Benali;Intelligence Artificielle;Master 2\n"
        "PFE-26-02;Suivi des Soutenances L3;Application web React et FastAPI de gestion PFE;Dr. Nadia Ferhat;Yacine Khelifi;Genie Logiciel;Licence 3\n"
    ).encode("utf-8")

    prev = client.post(
        "/api/v1/reporting/import/groups_topics/preview",
        headers=admin_headers,
        files={"file": ("pfe_7col.csv", io.BytesIO(csv_7col), "text/csv")},
    )
    assert prev.status_code == 200, prev.text
    assert prev.json()["valid_count"] == 2
    valid_rows = [r["normalized"] for r in prev.json()["rows"] if r["status"] == "VALID"]

    conf = client.post(
        "/api/v1/reporting/import/groups_topics/confirm",
        headers=admin_headers,
        json={"filename": "pfe_7col.csv", "rows": valid_rows},
    )
    assert conf.status_code == 200, conf.text
    assert conf.json()["imported_count"] == 2

    all_projects = client.get("/api/v1/projects", headers=admin_headers).json()
    p_m2 = next(p for p in all_projects if "[PFE-26-01]" in p["title"])
    p_l3 = next(p for p in all_projects if "[PFE-26-02]" in p["title"])
    assert p_m2["team_member_names"] == ["Amine Bouzidi", "Ines Benali"]
    assert p_l3["team_member_names"] == ["Yacine Khelifi"]
    assert p_m2["defense_eligible"] is True
    assert p_l3["defense_eligible"] is True

    opt_res = client.post(
        "/api/v1/jury/optimize",
        headers=admin_headers,
        json={"project_ids": [p_m2["id"], p_l3["id"]], "exclude_supervisor": True, "persist": True, "run_async": False},
    )
    assert opt_res.status_code == 200, opt_res.text
    sched = client.get("/api/v1/jury/schedule", headers=admin_headers).json()
    by_id = {d["project_id"]: d for d in sched["scheduled_defenses"]}
    assert by_id[p_m2["id"]]["academic_level"] == "M2"
    assert len(by_id[p_m2["id"]]["jury_members"]) == 2
    assert by_id[p_l3["id"]]["academic_level"] == "L3"
    assert len(by_id[p_l3["id"]]["jury_members"]) == 1


def test_admin_can_create_and_toggle_other_admins(hybrid_client):
    """Admin can list, create, log in with, and toggle active status of additional Admins (while protecting self)."""
    client, _SessionLocal = hybrid_client
    admin_headers = _auth_headers(client, "admin@univ-pfe.dz", DEMO_ADMIN_PASSWORD)

    create_res = client.post(
        "/api/v1/users/admins",
        headers=admin_headers,
        json={
            "full_name": "Responsable Adjoint PFE",
            "email": "adjoint.pfe@univ-skikda.dz",
            "password": "AdjointPassword123!",
        },
    )
    assert create_res.status_code == 201, create_res.text
    new_admin_id = create_res.json()["id"]

    # New Admin can log in and list admins
    adjoint_headers = _auth_headers(client, "adjoint.pfe@univ-skikda.dz", "AdjointPassword123!")
    list_res = client.get("/api/v1/users/admins", headers=adjoint_headers)
    assert list_res.status_code == 200
    assert any(a["email"] == "adjoint.pfe@univ-skikda.dz" for a in list_res.json())

    # Cannot deactivate self
    self_toggle = client.patch(f"/api/v1/users/admins/{new_admin_id}/toggle-active", headers=adjoint_headers)
    assert self_toggle.status_code == 400

    # Original admin can deactivate and reactivate the new admin
    deact = client.patch(f"/api/v1/users/admins/{new_admin_id}/toggle-active", headers=admin_headers)
    assert deact.status_code == 200
    assert deact.json()["is_active"] is False

    # Deactivated admin cannot log in
    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "adjoint.pfe@univ-skikda.dz", "password": "AdjointPassword123!"},
    )
    assert bad_login.status_code == 401



