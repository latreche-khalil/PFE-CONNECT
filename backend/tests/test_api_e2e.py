"""End-to-end API, database integrity, concurrency capacity protection, and acceptance scenarios (A, B, C) tests."""
from __future__ import annotations

import os
import tempfile
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker

from app.core.database import Base, get_db
from app.main import app
from app.models.entities import Professor, Project, Student, SupervisionRequest, User
from app.modules.supervision_requests.service import accept_supervision_request
from scripts.seed import DEMO_ADMIN_PASSWORD, DEMO_PROF_PASSWORD, DEMO_STUDENT_PASSWORD, seed_database


@pytest.fixture()
def test_db_session_factory():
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
    token = r.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_acceptance_scenarios_a_b_c_end_to_end(test_db_session_factory):
    client = TestClient(app)

    # --- SCENARIO A: STUDENT ---
    student_headers = _login(client, "yasmine.amrani@univ-pfe.dz", DEMO_STUDENT_PASSWORD)

    # 1. AI Analyze medical image classification description
    analysis_resp = client.post(
        "/api/v1/projects/analyze",
        headers=student_headers,
        json={
            "title": "Classification d'images médicales par Deep Learning explicable",
            "description": "Develop a deep learning application for medical image classification using CNN architectures, PyTorch and explainable AI.",
        },
    )
    assert analysis_resp.status_code == 200
    analysis = analysis_resp.json()
    assert analysis["main_domain"] == "Intelligence Artificielle"
    assert "CNN" in analysis["technical_skills"]
    assert "Explainable AI" in analysis["technical_skills"]

    # 2. Submit project
    create_resp = client.post(
        "/api/v1/projects",
        headers=student_headers,
        json={
            "title": "Classification d'images médicales par Deep Learning explicable",
            "description": "Develop a deep learning application for medical image classification using CNN architectures, PyTorch and explainable AI.",
            "domain": analysis["main_domain"],
            "subdomain": analysis["subdomain"],
            "extracted_skills": analysis["technical_skills"],
            "preferred_technologies": ["Python", "PyTorch"],
            "research_interests": analysis["research_areas"],
            "visibility": "PUBLIC",
        },
    )
    assert create_resp.status_code == 201
    project = create_resp.json()
    project_id = project["id"]

    # 3. View ranked supervisor recommendations
    rec_resp = client.get(
        f"/api/v1/matching/projects/{project_id}/recommendations",
        headers=student_headers,
    )
    assert rec_resp.status_code == 200
    rec_data = rec_resp.json()
    assert len(rec_data["recommendations"]) >= 1
    top_prof = rec_data["recommendations"][0]
    assert "Mansouri" in top_prof["full_name"]
    assert top_prof["overall_score"] >= 75.0
    # Dr. Houda Chergui (2/2 capacity) must be in filtered_out, not recommendations
    assert all("Chergui" not in r["full_name"] for r in rec_data["recommendations"])
    assert any("Chergui" in r["full_name"] for r in rec_data["filtered_out"])

    # 4. Send supervision request + duplicate prevention check
    req_resp = client.post(
        "/api/v1/supervision-requests",
        headers=student_headers,
        json={
            "project_id": project_id,
            "professor_id": top_prof["professor_id"],
            "message": "Bonjour Docteur, votre expertise en IA médicale et CNN correspond parfaitement à mon sujet.",
        },
    )
    assert req_resp.status_code == 201
    req_id = req_resp.json()["id"]

    dup_resp = client.post(
        "/api/v1/supervision-requests",
        headers=student_headers,
        json={
            "project_id": project_id,
            "professor_id": top_prof["professor_id"],
            "message": "Doublon test",
        },
    )
    assert dup_resp.status_code == 409

    # --- SCENARIO B: PROFESSOR ---
    prof_headers = _login(client, "amina.mansouri@univ-pfe.dz", DEMO_PROF_PASSWORD)
    before_prof = client.get("/api/v1/professors/me", headers=prof_headers).json()
    before_count = before_prof["current_supervision_count"]

    incoming = client.get("/api/v1/supervision-requests?status=PENDING", headers=prof_headers).json()
    assert any(r["id"] == req_id for r in incoming)

    acc_resp = client.post(
        f"/api/v1/supervision-requests/{req_id}/accept",
        headers=prof_headers,
        json={"note": "Sujet très pertinent, j'accepte l'encadrement."},
    )
    assert acc_resp.status_code == 200
    assert acc_resp.json()["status"] == "ACCEPTED"

    after_prof = client.get("/api/v1/professors/me", headers=prof_headers).json()
    assert after_prof["current_supervision_count"] == before_count + 1

    supervised = client.get("/api/v1/professors/me/supervised-projects", headers=prof_headers).json()
    assert any(p["id"] == project_id for p in supervised)

    # --- SCENARIO C: ADMINISTRATOR ---
    admin_headers = _login(client, "admin@univ-pfe.dz", DEMO_ADMIN_PASSWORD)

    students_list = client.get("/api/v1/users/students", headers=admin_headers).json()
    assert students_list["total"] == 20

    profs_list = client.get("/api/v1/users/professors", headers=admin_headers).json()
    assert profs_list["total"] == 12

    # Run OR-Tools Jury Assignment & Defense Scheduling
    opt_resp = client.post(
        "/api/v1/jury/optimize",
        headers=admin_headers,
        json={"persist": True, "run_async": False},
    )
    assert opt_resp.status_code == 200, opt_resp.text
    opt_data = opt_resp.json()["result"]
    assert opt_data["solver_status"] in ("OPTIMAL", "FEASIBLE")
    assert opt_data["scheduled_count"] >= 9
    assert opt_data["validation_report"]["is_valid"] is True

    # Verify persistence via GET /jury/schedule
    sched_resp = client.get("/api/v1/jury/schedule", headers=admin_headers)
    assert sched_resp.status_code == 200
    assert sched_resp.json()["scheduled_count"] == opt_data["scheduled_count"]
    assert sched_resp.json()["validation_report"]["is_valid"] is True

    # Verify Analytics come from real DB
    analytics_resp = client.get("/api/v1/analytics/admin-dashboard", headers=admin_headers)
    assert analytics_resp.status_code == 200
    kpis = analytics_resp.json()["kpis"]
    assert kpis["total_students"] == 20
    assert kpis["total_professors"] == 12
    assert kpis["scheduled_defenses"] == opt_data["scheduled_count"]

    # Verify CSV export
    csv_resp = client.get("/api/v1/reporting/schedule.csv", headers=admin_headers)
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
    assert "Salle" in csv_resp.text

    # --- END-TO-END: AI TOPIC RECOMMENDATION, 7-STAGE PROGRESS & JURY EVALUATION ---
    rec_topics = client.get("/api/v1/topics/recommended", headers=student_headers)
    assert rec_topics.status_code == 200
    assert len(rec_topics.json()["items"]) >= 1

    # 7-stage progress: student submits deliverable (cannot set progress_pct -> 403), supervisor sets % & requests revision
    st_projects = client.get("/api/v1/projects", headers=student_headers).json()
    my_p = next(p for p in st_projects if p["id"] == project_id)
    assert len(my_p["milestones"]) == 7
    m_impl = my_p["milestones"][3]
    forb_m = client.patch(
        f"/api/v1/projects/{project_id}/milestones/{m_impl['id']}",
        headers=student_headers,
        json={"status": "IN_PROGRESS", "progress_pct": 70},
    )
    assert forb_m.status_code == 403
    upd_m = client.patch(
        f"/api/v1/projects/{project_id}/milestones/{m_impl['id']}",
        headers=student_headers,
        json={"status": "SUBMITTED", "deliverable_link": "https://github.com/demo/pfe"},
    )
    assert upd_m.status_code == 200 and upd_m.json()["status"] == "SUBMITTED"

    rev_m = client.patch(
        f"/api/v1/projects/{project_id}/milestones/{m_impl['id']}",
        headers=prof_headers,
        json={"status": "REVISION_REQUESTED", "progress_pct": 70, "professor_feedback": "Ajouter les métriques de validation croisée."},
    )
    assert rev_m.status_code == 200 and rev_m.json()["status"] == "REVISION_REQUESTED" and rev_m.json()["progress_pct"] == 70

    # Jury Member Evaluation (separate from supervisor) + Admin Approval
    # Select an M2 defense explicitly (CP-SAT slot order may place an L3 defense first)
    first_def = next(
        (d for d in opt_data["scheduled_defenses"] if d.get("academic_level", "M2") == "M2"),
        opt_data["scheduled_defenses"][0],
    )
    def_proj_id = first_def["project_id"]
    jury_prof_id = first_def["jury_members"][0]["professor_id"]
    db_tmp = test_db_session_factory()
    jury_prof_email = db_tmp.query(Professor).filter(Professor.id == jury_prof_id).first().user.email
    db_tmp.close()

    jury_headers = _login(client, jury_prof_email, DEMO_PROF_PASSWORD)
    my_juries = client.get("/api/v1/evaluations/my-jury-assignments", headers=jury_headers).json()
    assert any(j["project_id"] == def_proj_id for j in my_juries)

    eval_resp = client.post(
        f"/api/v1/evaluations/projects/{def_proj_id}",
        headers=jury_headers,
        json={
            "criteria_scores": {
                "technical_quality": 17.0,
                "innovation": 16.0,
                "methodology": 15.0,
                "documentation": 16.0,
                "presentation": 18.0,
                "qa_defense": 17.0,
            },
            "comments": "Très bon travail technique et présentation claire.",
        },
    )
    assert eval_resp.status_code == 200
    # Expected weighted score: 17*0.30 + 16*0.20 + 15*0.15 + 16*0.15 + 18*0.10 + 17*0.10 = 16.45
    assert abs(eval_resp.json()["weighted_score"] - 16.45) < 0.01

    # Admin / Head of Department approves official result
    approve_resp = client.post(f"/api/v1/evaluations/projects/{def_proj_id}/approve", headers=admin_headers)
    assert approve_resp.status_code == 200
    assert approve_resp.json()["status"] == "APPROVED"
    assert approve_resp.json()["mention"] == "Très Bien"


def test_concurrent_capacity_protection_prevents_overbooking(test_db_session_factory):
    """Two simultaneous acceptances targeting a professor with ONLY 1 remaining slot must allow strictly 1."""
    db = test_db_session_factory()
    # Give Dr. Amina Mansouri exactly 1 remaining slot
    prof_user = db.query(User).filter(User.email == "amina.mansouri@univ-pfe.dz").first()
    prof = db.query(Professor).filter(Professor.user_id == prof_user.id).first()
    prof.maximum_supervision_capacity = prof.current_supervision_count + 1
    db.flush()

    # Create two pending requests on two unassigned projects for this professor
    unassigned_projects = db.query(Project).filter(Project.supervisor_id.is_(None)).limit(2).all()
    assert len(unassigned_projects) == 2

    req1 = SupervisionRequest(project_id=unassigned_projects[0].id, professor_id=prof.id, status="PENDING", message="Req 1")
    req2 = SupervisionRequest(project_id=unassigned_projects[1].id, professor_id=prof.id, status="PENDING", message="Req 2")
    db.add_all([req1, req2])
    db.commit()
    req_ids = [req1.id, req2.id]
    prof_user_id = prof_user.id
    prof_id = prof.id
    max_cap = prof.maximum_supervision_capacity
    db.close()

    def _try_accept(rid: int) -> bool:
        s = test_db_session_factory()
        try:
            u = s.query(User).filter(User.id == prof_user_id).first()
            accept_supervision_request(s, u, rid)
            return True
        except Exception:
            s.rollback()
            return False
        finally:
            s.close()

    with ThreadPoolExecutor(max_workers=2) as pool:
        outcomes = list(pool.map(_try_accept, req_ids))

    # Exactly ONE must succeed and professor capacity must NEVER exceed maximum_supervision_capacity
    assert outcomes.count(True) == 1
    assert outcomes.count(False) == 1

    check_db = test_db_session_factory()
    refreshed_prof = check_db.query(Professor).filter(Professor.id == prof_id).first()
    assert refreshed_prof.current_supervision_count == max_cap
    check_db.close()


def test_database_unique_and_fk_constraints(test_db_session_factory):
    db = test_db_session_factory()
    # Duplicate email violates unique constraint
    dup_user = User(full_name="Dup", email="admin@univ-pfe.dz", password_hash="x", role="ADMIN")
    db.add(dup_user)
    with pytest.raises(IntegrityError):
        db.commit()
    db.rollback()
    db.close()


def test_team_formation_invitation_and_mutual_lock(test_db_session_factory):
    """End-to-end team formation: invite registered student -> accept -> mutual lock -> shared unique project & milestones."""
    client = TestClient(app)

    # 3 free students without projects in seed.py
    st1_headers = _login(client, "yasmine.amrani@univ-pfe.dz", DEMO_STUDENT_PASSWORD)
    st2_headers = _login(client, "imene.boudjemaa@univ-pfe.dz", DEMO_STUDENT_PASSWORD)
    st3_headers = _login(client, "kenza.rahmani@univ-pfe.dz", DEMO_STUDENT_PASSWORD)

    # 1. Student 1 creates a Binôme (max 2)
    t1_resp = client.post(
        "/api/v1/teams",
        headers=st1_headers,
        json={"name": "Binôme IA Médicale", "max_size": 2},
    )
    assert t1_resp.status_code == 201, t1_resp.text
    team1_id = t1_resp.json()["id"]

    # Student 1 cannot create a second team
    assert (
        client.post("/api/v1/teams", headers=st1_headers, json={"name": "Autre", "max_size": 2}).status_code
        == 409
    )

    # 2. Student 1 (M2 IA) sees ONLY same-specialization available students (Imene M2 IA)
    #    and CANNOT invite students from another Master specialization (Manel M2 SI) or Licence (Kenza L3 SI)
    avail = client.get("/api/v1/teams/available-students", headers=st1_headers).json()
    st2_entry = next((s for s in avail if "Boudjemaa" in s["full_name"]), None)
    assert st2_entry is not None
    assert all(s["specialization"] == "Master 2 — Intelligence Artificielle (IA)" for s in avail)
    assert not any("Slimani" in s["full_name"] or "Rahmani" in s["full_name"] for s in avail)

    db_chk = test_db_session_factory()
    manel_st = db_chk.query(Student).join(User).filter(User.email == "manel.slimani@univ-pfe.dz").first()
    kenza_st = db_chk.query(Student).join(User).filter(User.email == "kenza.rahmani@univ-pfe.dz").first()
    manel_id, kenza_id = manel_st.id, kenza_st.id
    db_chk.close()

    # Cross-specialization Master invite -> 400
    assert (
        client.post(
            f"/api/v1/teams/{team1_id}/invite",
            headers=st1_headers,
            json={"invited_student_id": manel_id},
        ).status_code
        == 400
    )
    # Cross-level (Master -> Licence) invite -> 400
    assert (
        client.post(
            f"/api/v1/teams/{team1_id}/invite",
            headers=st1_headers,
            json={"invited_student_id": kenza_id},
        ).status_code
        == 400
    )

    inv_resp = client.post(
        f"/api/v1/teams/{team1_id}/invite",
        headers=st1_headers,
        json={"invited_student_id": st2_entry["student_id"], "message": "Travaillons ensemble en binôme !"},
    )
    assert inv_resp.status_code == 201
    inv_id = inv_resp.json()["id"]

    # 3. Student 2 checks incoming invitations and ACCEPTS
    st2_state = client.get("/api/v1/teams/me", headers=st2_headers).json()
    assert len(st2_state["incoming_invitations"]) == 1
    assert st2_state["incoming_invitations"][0]["id"] == inv_id

    acc_inv = client.post(
        f"/api/v1/teams/invitations/{inv_id}/respond",
        headers=st2_headers,
        json={"decision": "ACCEPTED"},
    )
    assert acc_inv.status_code == 200
    assert acc_inv.json()["status"] == "ACCEPTED"

    # 4. MUTUAL LOCK: Student 2 cannot create another team, and Student 3 cannot invite Student 2
    assert (
        client.post("/api/v1/teams", headers=st2_headers, json={"name": "Team Interdit", "max_size": 2}).status_code
        == 409
    )
    t3_resp = client.post(
        "/api/v1/teams",
        headers=st3_headers,
        json={"name": "Autre Groupe", "max_size": 2},
    )
    assert t3_resp.status_code == 201
    team3_id = t3_resp.json()["id"]
    assert (
        client.post(
            f"/api/v1/teams/{team3_id}/invite",
            headers=st3_headers,
            json={"invited_student_id": st2_entry["student_id"]},
        ).status_code
        == 409
    )

    # 5. Student 1 creates ONE shared project -> automatically linked to team1_id with both names
    proj_resp = client.post(
        "/api/v1/projects",
        headers=st1_headers,
        json={
            "title": "Détection médicale collaborative par Deep Learning",
            "description": "Plateforme collaborative de diagnostic médical basée sur CNN, PyTorch et explicabilité Grad-CAM.",
            "domain": "Intelligence Artificielle",
            "visibility": "PUBLIC",
        },
    )
    assert proj_resp.status_code == 201, proj_resp.text
    proj = proj_resp.json()
    assert proj["team_id"] == team1_id
    assert proj["project_type"] == "TEAM"
    assert len(proj["team_member_names"]) == 2

    # 6. NEITHER Student 1 NOR Student 2 can create a second project (409 Conflict)
    dup_payload = {
        "title": "Un second projet interdit pour le binôme",
        "description": "Description suffisamment longue pour tenter de contourner la règle du projet unique.",
    }
    assert client.post("/api/v1/projects", headers=st1_headers, json=dup_payload).status_code == 409
    assert client.post("/api/v1/projects", headers=st2_headers, json=dup_payload).status_code == 409

    # 7. Student 2 sees the shared project, can run AI matching, and can request supervision on it
    st2_projects = client.get("/api/v1/projects", headers=st2_headers).json()
    assert len(st2_projects) == 1
    assert st2_projects[0]["id"] == proj["id"]

    st2_recs = client.get(
        f"/api/v1/matching/projects/{proj['id']}/recommendations",
        headers=st2_headers,
    )
    assert st2_recs.status_code == 200
    top_prof = st2_recs.json()["recommendations"][0]

    st2_req = client.post(
        "/api/v1/supervision-requests",
        headers=st2_headers,
        json={
            "project_id": proj["id"],
            "professor_id": top_prof["professor_id"],
            "message": "Demande envoyée par le coéquipier du binôme.",
        },
    )
    assert st2_req.status_code == 201

    # Professor accepts -> 7 milestones created -> Student 2 can update progress on shared project!
    prof_headers = _login(client, "amina.mansouri@univ-pfe.dz", DEMO_PROF_PASSWORD)
    accept_r = client.post(
        f"/api/v1/supervision-requests/{st2_req.json()['id']}/accept",
        headers=prof_headers,
        json={"note": "Bienvenue au binôme !"},
    )
    assert accept_r.status_code == 200

    st2_proj_after = client.get(f"/api/v1/projects/{proj['id']}", headers=st2_headers).json()
    assert len(st2_proj_after["milestones"]) == 7
    m2 = st2_proj_after["milestones"][1]
    ms_upd = client.patch(
        f"/api/v1/projects/{proj['id']}/milestones/{m2['id']}",
        headers=st2_headers,
        json={"status": "SUBMITTED", "student_note": "Cahier des charges rédigé par le binôme"},
    )
    assert ms_upd.status_code == 200 and ms_upd.json()["status"] == "SUBMITTED"
    ms_sup = client.patch(
        f"/api/v1/projects/{proj['id']}/milestones/{m2['id']}",
        headers=prof_headers,
        json={"status": "IN_PROGRESS", "progress_pct": 80, "professor_feedback": "Très bon avancement (80%)."},
    )
    assert ms_sup.status_code == 200 and ms_sup.json()["progress_pct"] == 80


def test_unified_project_workspace_rbac_documents_tasks_comments_and_defense(test_db_session_factory):
    """Unified /projects/{id}/workspace adapts dynamically by role (Student, Supervisor, Jury, Admin) & blocks outsiders."""
    client = TestClient(app)
    admin_headers = _login(client, "admin@univ-pfe.dz", DEMO_ADMIN_PASSWORD)

    # Run OR-Tools first so defense_eligible seeded projects have real defense schedules
    opt_resp = client.post(
        "/api/v1/jury/optimize",
        headers=admin_headers,
        json={"persist": True, "run_async": False},
    )
    assert opt_resp.status_code == 200
    first_def = opt_resp.json()["result"]["scheduled_defenses"][0]
    proj_id = first_def["project_id"]
    jury_prof_id = first_def["jury_members"][0]["professor_id"]

    db = test_db_session_factory()
    proj = db.query(Project).filter(Project.id == proj_id).first()
    owner_email = proj.student.user.email
    sup_email = proj.supervisor.user.email
    jury_email = db.query(Professor).filter(Professor.id == jury_prof_id).first().user.email
    db.close()

    owner_headers = _login(client, owner_email, DEMO_STUDENT_PASSWORD)
    sup_headers = _login(client, sup_email, DEMO_PROF_PASSWORD)
    jury_headers = _login(client, jury_email, DEMO_PROF_PASSWORD)
    outsider_headers = _login(client, "yasmine.amrani@univ-pfe.dz", DEMO_STUDENT_PASSWORD)

    # 1. Outsider student is strictly blocked (403)
    assert client.get(f"/api/v1/projects/{proj_id}/workspace", headers=outsider_headers).status_code == 403

    # 2. Owner student uploads v1 and v2 of REQUIREMENTS, creates & moves a task, posts a comment
    d1 = client.post(
        f"/api/v1/projects/{proj_id}/documents",
        headers=owner_headers,
        json={"doc_type": "REQUIREMENTS", "title": "Cahier des charges v1", "file_url": "https://example.com/v1.pdf"},
    )
    assert d1.status_code == 201 and d1.json()["version_number"] == 1
    d2 = client.post(
        f"/api/v1/projects/{proj_id}/documents",
        headers=owner_headers,
        json={"doc_type": "REQUIREMENTS", "title": "Cahier des charges v2", "file_url": "https://example.com/v2.pdf"},
    )
    assert d2.status_code == 201 and d2.json()["version_number"] == 2

    t_resp = client.post(
        f"/api/v1/projects/{proj_id}/tasks",
        headers=owner_headers,
        json={"title": "Finaliser benchmarks", "assignee_name": "Étudiant"},
    )
    assert t_resp.status_code == 201
    t_upd = client.patch(
        f"/api/v1/projects/{proj_id}/tasks/{t_resp.json()['id']}",
        headers=owner_headers,
        json={"status": "DONE"},
    )
    assert t_upd.status_code == 200 and t_upd.json()["status"] == "DONE"

    c_resp = client.post(
        f"/api/v1/projects/{proj_id}/comments",
        headers=owner_headers,
        json={"content": "Nous avons déposé la v2 du cahier des charges."},
    )
    assert c_resp.status_code == 201

    # 3. Supervisor opens SAME workspace -> sees SUPERVISOR role & reviews v2 document
    ws_sup = client.get(f"/api/v1/projects/{proj_id}/workspace", headers=sup_headers)
    assert ws_sup.status_code == 200
    assert ws_sup.json()["viewer_role_in_project"] == "SUPERVISOR"
    assert ws_sup.json()["permissions"]["can_review_documents"] is True
    assert ws_sup.json()["defense_schedule"] is not None

    rev_doc = client.patch(
        f"/api/v1/projects/{proj_id}/documents/{d2.json()['id']}/review",
        headers=sup_headers,
        json={"status": "APPROVED", "supervisor_feedback": "Version v2 conforme."},
    )
    assert rev_doc.status_code == 200 and rev_doc.json()["status"] == "APPROVED"

    # 4. Jury member opens SAME workspace -> JURY_MEMBER read-only view (cannot upload/review docs)
    ws_jury = client.get(f"/api/v1/projects/{proj_id}/workspace", headers=jury_headers)
    assert ws_jury.status_code == 200
    assert ws_jury.json()["viewer_role_in_project"] == "JURY_MEMBER"
    assert ws_jury.json()["permissions"]["can_upload_documents"] is False
    assert ws_jury.json()["permissions"]["can_review_documents"] is False

    # 5. Student owner sees defense schedule + lifecycle == DEFENSE_SCHEDULED + approved v2 doc
    ws_owner = client.get(f"/api/v1/projects/{proj_id}/workspace", headers=owner_headers)
    assert ws_owner.status_code == 200
    body = ws_owner.json()
    assert body["viewer_role_in_project"] == "STUDENT_MEMBER"
    assert body["lifecycle"]["current_key"] == "DEFENSE_SCHEDULED"
    assert body["defense_schedule"]["room_name"] == first_def["room_name"]
    assert len(body["documents"]) == 2
    assert len(body["tasks"]) == 1
    assert len(body["comments"]) == 1

    # 6. Admin sees ADMIN role in read-only pedagogical mode (cannot create tasks, review docs, or post comments)
    ws_admin = client.get(f"/api/v1/projects/{proj_id}/workspace", headers=admin_headers)
    assert ws_admin.status_code == 200
    admin_perms = ws_admin.json()["permissions"]
    assert ws_admin.json()["viewer_role_in_project"] == "ADMIN"
    assert admin_perms["can_manage_tasks"] is False
    assert admin_perms["can_review_documents"] is False
    assert admin_perms["can_review_milestones"] is False
    assert admin_perms["can_comment"] is False
    assert admin_perms["can_toggle_defense_eligible"] is True

    assert (
        client.post(
            f"/api/v1/projects/{proj_id}/tasks",
            headers=admin_headers,
            json={"title": "Tâche interdite admin"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/projects/{proj_id}/comments",
            headers=admin_headers,
            json={"content": "Commentaire interdit admin"},
        ).status_code
        == 403
    )
    assert (
        client.patch(
            f"/api/v1/projects/{proj_id}/documents/{d2.json()['id']}/review",
            headers=admin_headers,
            json={"status": "APPROVED"},
        ).status_code
        == 403
    )


def test_zero_redesign_csv_import_and_pv_export(test_db_session_factory):
    """Verify Hackathon 'Intégration sans refonte': CSV template download, bulk CSV import (topics & students), and PV grades CSV export."""
    client = TestClient(app)
    admin_headers = _login(client, "admin@univ-pfe.dz", DEMO_ADMIN_PASSWORD)

    # 1. Templates download cleanly
    tpl_t = client.get("/api/v1/reporting/templates/topics.csv", headers=admin_headers)
    assert tpl_t.status_code == 200 and "professor_email" in tpl_t.text
    tpl_s = client.get("/api/v1/reporting/templates/students.csv", headers=admin_headers)
    assert tpl_s.status_code == 200 and "student_number" in tpl_s.text

    # 2. Bulk import PFE topics from department CSV (semicolon-delimited Excel FR style)
    topics_csv = (
        "title;description;domain;professor_email;required_skills;required_technologies;preferred_student_profile;available_capacity\n"
        "[projet-csv-99] Détection légère d'anomalies IoT;Système hors-ligne léger sur CPU pour détecter les anomalies réseau.;Cybersécurité;nabil.khelifi@univ-pfe.dz;IoT, Network Security;Python, Docker;Destiné à : master2_sec;2\n"
    )
    imp_t = client.post(
        "/api/v1/reporting/import/topics-csv",
        headers=admin_headers,
        json={"filename": "sujets_dept.csv", "csv_content": topics_csv},
    )
    assert imp_t.status_code == 200, imp_t.text
    assert imp_t.json()["imported_count"] == 1
    assert imp_t.json()["skipped_count"] == 0

    # Re-importing same CSV skips duplicate cleanly
    imp_t2 = client.post(
        "/api/v1/reporting/import/topics-csv",
        headers=admin_headers,
        json={"filename": "sujets_dept.csv", "csv_content": topics_csv},
    )
    assert imp_t2.status_code == 200 and imp_t2.json()["skipped_count"] == 1

    # 3. Bulk import students from department CSV
    students_csv = (
        "full_name;email;student_number;academic_year;specialization;technical_skills\n"
        "Mehdi Kaci [Fictif];mehdi.kaci@univ-pfe.dz;2026INFO999;Master 2 - 2026/2027;Master 2 — Intelligence Artificielle (IA);Python, PyTorch\n"
    )
    imp_s = client.post(
        "/api/v1/reporting/import/students-csv",
        headers=admin_headers,
        json={"filename": "promo_m2.csv", "csv_content": students_csv},
    )
    assert imp_s.status_code == 200, imp_s.text
    assert imp_s.json()["imported_count"] == 1

    # 4. PV Grades CSV export returns valid UTF-8 BOM CSV
    pv = client.get("/api/v1/reporting/grades.csv", headers=admin_headers)
    assert pv.status_code == 200
    assert "text/csv" in pv.headers["content-type"]
    assert "Note Finale (/20)" in pv.text

    # 5. Professors template + bulk CSV import + duplicate skip
    tpl_p = client.get("/api/v1/reporting/templates/professors.csv", headers=admin_headers)
    assert tpl_p.status_code == 200 and "maximum_jury_capacity" in tpl_p.text

    profs_csv = (
        "full_name;email;academic_grade;academic_specialization;domains;technical_skills;maximum_supervision_capacity;maximum_jury_capacity\n"
        "Dr. Riadh Mansour [Fictif];riadh.mansour@univ-pfe.dz;Maître de Conférences A;Cloud Native;Cloud Computing;Docker, Kubernetes, Go;4;5\n"
    )
    imp_p = client.post(
        "/api/v1/reporting/import/professors-csv",
        headers=admin_headers,
        json={"filename": "profs_dept.csv", "csv_content": profs_csv},
    )
    assert imp_p.status_code == 200 and imp_p.json()["imported_count"] == 1
    imp_p2 = client.post(
        "/api/v1/reporting/import/professors-csv",
        headers=admin_headers,
        json={"filename": "profs_dept.csv", "csv_content": profs_csv},
    )
    assert imp_p2.status_code == 200 and imp_p2.json()["skipped_count"] == 1


def test_offline_pdf_upload_download_and_ortools_notifications(test_db_session_factory):
    """Offline PDF upload/download (RBAC + auto-versioning) and automatic OR-Tools schedule notifications."""
    import shutil
    from pathlib import Path

    client = TestClient(app)
    admin_headers = _login(client, "admin@univ-pfe.dz", DEMO_ADMIN_PASSWORD)

    opt_resp = client.post(
        "/api/v1/jury/optimize",
        headers=admin_headers,
        json={"persist": True, "run_async": False},
    )
    assert opt_resp.status_code == 200
    first_def = opt_resp.json()["result"]["scheduled_defenses"][0]
    proj_id = first_def["project_id"]
    jury_prof_id = first_def["jury_members"][0]["professor_id"]

    db = test_db_session_factory()
    proj = db.query(Project).filter(Project.id == proj_id).first()
    owner_email = proj.student.user.email
    jury_email = db.query(Professor).filter(Professor.id == jury_prof_id).first().user.email
    db.close()

    owner_headers = _login(client, owner_email, DEMO_STUDENT_PASSWORD)
    jury_headers = _login(client, jury_email, DEMO_PROF_PASSWORD)
    outsider_headers = _login(client, "yasmine.amrani@univ-pfe.dz", DEMO_STUDENT_PASSWORD)

    # 1. Verify OR-Tools automatically created notifications for scheduled student AND jury member
    owner_notifs = client.get("/api/v1/notifications", headers=owner_headers).json()["items"]
    assert any("Soutenance PFE planifiée" in n["title"] for n in owner_notifs)
    jury_notifs = client.get("/api/v1/notifications", headers=jury_headers).json()["items"]
    assert any("Affectation Jury PFE" in n["title"] for n in jury_notifs)

    # 2. Upload real local PDF offline via multipart form-data
    pdf_bytes = b"%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF\n"
    try:
        up = client.post(
            f"/api/v1/projects/{proj_id}/documents/upload",
            headers=owner_headers,
            data={"doc_type": "FINAL_REPORT", "title": "Mémoire PFE PDF", "notes": "Version finale locale"},
            files={"file": ("memoire_pfe.pdf", pdf_bytes, "application/pdf")},
        )
        assert up.status_code == 201, up.text
        body = up.json()
        assert body["version_number"] == 1
        dl_url = body["file_url"]

        # Owner & Jury can download; outsider receives 403
        assert client.get(dl_url, headers=outsider_headers).status_code == 403
        dl_owner = client.get(dl_url, headers=owner_headers)
        assert dl_owner.status_code == 200 and dl_owner.content.startswith(b"%PDF")
        dl_jury = client.get(dl_url, headers=jury_headers)
        assert dl_jury.status_code == 200 and dl_jury.content.startswith(b"%PDF")
    finally:
        proj_upload_dir = Path(__file__).resolve().parents[1] / "uploads" / f"project_{proj_id}"
        if proj_upload_dir.exists():
            shutil.rmtree(proj_upload_dir, ignore_errors=True)


def test_public_student_topic_matching_safe_and_preserves_auth(test_db_session_factory):
    from app.core.security import rate_limiter

    rate_limiter._hits.clear()
    client = TestClient(app)

    # 0. Public options endpoint works without JWT and exposes only catalog strings
    opts_resp = client.get("/api/v1/public/matching/options")
    assert opts_resp.status_code == 200, opts_resp.text
    opts_data = opts_resp.json()
    assert len(opts_data["academic_domains"]) >= 1
    assert len(opts_data["skills"]) >= 1

    # 1. Existing authenticated endpoints remain protected (401 without JWT)
    assert client.get("/api/v1/topics/recommended").status_code == 401
    assert client.get("/api/v1/topics").status_code == 401
    assert (
        client.post(
            "/api/v1/matching/recommend",
            json={"title": "Test PFE", "description": "Description suffisamment longue", "domain": "IA"},
        ).status_code
        == 401
    )

    # 2. Validation rejects blank academic_domain, extra unknown fields, or oversized limits
    assert (
        client.post(
            "/api/v1/public/matching/topics",
            json={"academic_domain": "   ", "skills": ["Python"]},
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/v1/public/matching/topics",
            json={"academic_domain": "IA", "skills": ["Python"], "unexpected_field": 123},
        ).status_code
        == 422
    )

    # 3. Valid unauthenticated guest request succeeds with sanitized input & ranked results
    pub_resp = client.post(
        "/api/v1/public/matching/topics",
        json={
            "skills": ["  Deep Learning\x00 ", "CNN", "cnn", "PyTorch", ""],
            "academic_domain": "  Intelligence   Artificielle  ",
            "academic_level": "Master 2",
            "research_interests": ["Medical AI", "Explainable AI"],
            "description": "Classification d'images médicales\x07 avec réseaux de neurones.",
            "limit": 5,
        },
    )
    assert pub_resp.status_code == 200, pub_resp.text
    data = pub_resp.json()
    assert data["academic_domain"] == "Intelligence Artificielle"
    assert data["total_evaluated"] >= 1
    assert 1 <= len(data["items"]) <= 5

    # Verify ranking is descending by match_score
    scores = [item["match_score"] for item in data["items"]]
    assert scores == sorted(scores, reverse=True)

    # Verify NO internal DB IDs, PII, or admin/capacity counts are exposed
    forbidden_keys = {
        "id",
        "topic_id",
        "professor_id",
        "user_id",
        "student_id",
        "department_id",
        "email",
        "professor_email",
        "available_capacity",
        "professor_remaining_capacity",
        "current_supervision_count",
        "maximum_supervision_capacity",
        "created_at",
        "status",
    }
    for item in data["items"]:
        assert forbidden_keys.isdisjoint(item.keys())
        assert isinstance(item["accepting_applications"], bool)
        assert isinstance(item["match_reasons"], list) and len(item["match_reasons"]) >= 1

    # 4. Existing authenticated student topic matching still works identically with full portal fields
    student_headers = _login(client, "yasmine.amrani@univ-pfe.dz", DEMO_STUDENT_PASSWORD)
    auth_resp = client.get("/api/v1/topics/recommended?limit=5", headers=student_headers)
    assert auth_resp.status_code == 200, auth_resp.text
    auth_items = auth_resp.json()["items"]
    assert len(auth_items) >= 1
    assert "id" in auth_items[0] and "professor_id" in auth_items[0]

    # 5. Rate limiting protects the public endpoint from abuse
    from app.core.config import get_settings

    limit_per_min = get_settings().public_matching_rate_limit_per_minute
    rate_limiter._hits.clear()
    for _ in range(limit_per_min):
        ok = client.post(
            "/api/v1/public/matching/topics",
            json={"academic_domain": "Cybersécurité", "skills": ["Python"], "limit": 2},
        )
        assert ok.status_code == 200
    blocked = client.post(
        "/api/v1/public/matching/topics",
        json={"academic_domain": "Cybersécurité", "skills": ["Python"], "limit": 2},
    )
    assert blocked.status_code == 429
    rate_limiter._hits.clear()
