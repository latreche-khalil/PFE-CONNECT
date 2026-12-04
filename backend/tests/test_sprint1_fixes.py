"""Isolated regression tests for Sprint 1 fixes (Excel .xlsx template round-trip, supervised progress pace, student search)."""
from __future__ import annotations

from datetime import date, timedelta
import os
import tempfile

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base, get_db
from app.main import app
from app.models.entities import Professor, Project, ProjectMilestone, User
from scripts.seed import DEMO_ADMIN_PASSWORD, DEMO_PROF_PASSWORD, seed_database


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


def test_official_xlsx_templates_round_trip_preview_cleanly(isolated_db):
    """Downloading each official .xlsx template and re-uploading it to /preview must detect headers and parse valid rows."""
    client = TestClient(app)
    db = isolated_db()
    admin_email = db.query(User).filter(User.role == "ADMIN").first().email
    db.close()
    admin_h = _login(client, admin_email, DEMO_ADMIN_PASSWORD)

    mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    for kind in ("students", "professors", "topics", "rooms", "groups_topics"):
        tpl = client.get(f"/api/v1/reporting/templates/{kind}.xlsx", headers=admin_h)
        assert tpl.status_code == 200, f"template {kind}.xlsx failed: {tpl.text}"
        prev = client.post(
            f"/api/v1/reporting/import/{kind}/preview",
            headers=admin_h,
            files={"file": (f"modele_{kind}.xlsx", tpl.content, mime)},
        )
        assert prev.status_code == 200, f"preview {kind} failed: {prev.text}"
        body = prev.json()
        assert body["error_count"] == 0, f"{kind} had errors: {body['rows']}"
        assert body["valid_count"] + body["duplicate_count"] >= 1, f"{kind} parsed 0 rows: {body}"


def test_professor_supervised_projects_includes_expected_progress_and_pace(isolated_db):
    """GET /professors/me/supervised-projects must return expected_progress_pct, progress_delta_pct, and schedule_pace."""
    client = TestClient(app)
    db = isolated_db()
    proj = db.query(Project).filter(Project.supervisor_id.is_not(None)).first()
    assert proj is not None
    sup = db.query(Professor).filter(Professor.id == proj.supervisor_id).first()
    sup_email = sup.user.email
    proj_id = proj.id

    # Force a past due date on the first milestone so expected_progress_pct > 0 and pace is computed
    ms_rows = db.query(ProjectMilestone).filter(ProjectMilestone.project_id == proj_id).order_by(ProjectMilestone.order_index).all()
    if ms_rows:
        ms_rows[0].due_date = date.today() - timedelta(days=5)
        ms_rows[0].progress_pct = 0
        ms_rows[0].status = "IN_PROGRESS"
        db.commit()
    db.close()

    prof_h = _login(client, sup_email, DEMO_PROF_PASSWORD)
    res = client.get("/api/v1/professors/me/supervised-projects", headers=prof_h)
    assert res.status_code == 200, res.text
    target = next(p for p in res.json() if p["id"] == proj_id)
    assert "expected_progress_pct" in target
    assert "progress_delta_pct" in target
    assert "schedule_pace" in target
    assert target["expected_progress_pct"] > 0
    assert target["schedule_pace"] in ("BEHIND", "ON_SCHEDULE", "AHEAD")


def test_admin_students_search_matches_specialization(isolated_db):
    """GET /users/students?search= matches specialization in addition to full_name, email, and student_number."""
    client = TestClient(app)
    db = isolated_db()
    admin_email = db.query(User).filter(User.role == "ADMIN").first().email
    db.close()
    admin_h = _login(client, admin_email, DEMO_ADMIN_PASSWORD)

    res = client.get("/api/v1/users/students?limit=500&search=Intelligence", headers=admin_h)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["total"] >= 1
    assert len(body["items"]) == body["total"]
