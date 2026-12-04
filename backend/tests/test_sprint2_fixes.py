"""Isolated regression tests for Sprint 2 features and fixes."""
from __future__ import annotations

import os
import tempfile

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base, get_db
from app.main import app
from app.models.entities import AuditLog, Professor, ProjectTopic, User
from scripts.seed import DEMO_ADMIN_PASSWORD, DEMO_PROF_PASSWORD, DEMO_STUDENT_PASSWORD, seed_database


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


def test_grades_audit_log_category_includes_admin_and_bulk_events(isolated_db):
    """GET /analytics/audit-logs?category=grades must include ADMIN_DEFENSE_GRADE_RECORDED and BULK_DEFENSE_RESULTS_APPROVED."""
    client = TestClient(app)
    db = isolated_db()
    admin = db.query(User).filter(User.role == "ADMIN").first()
    admin_email = admin.email
    db.add_all(
        [
            AuditLog(
                user_id=admin.id,
                action="ADMIN_DEFENSE_GRADE_RECORDED",
                entity_type="DefenseResult",
                entity_id=1,
                details={"score": 16.5},
            ),
            AuditLog(
                user_id=admin.id,
                action="BULK_DEFENSE_RESULTS_APPROVED",
                entity_type="DefenseResult",
                entity_id=None,
                details={"approved_count": 4},
            ),
            AuditLog(
                user_id=admin.id,
                action="UNRELATED_EVENT",
                entity_type="Other",
                entity_id=None,
                details={"note": "Should not appear under category=grades"},
            ),
        ]
    )
    db.commit()
    db.close()

    admin_h = _login(client, admin_email, DEMO_ADMIN_PASSWORD)
    res = client.get("/api/v1/analytics/audit-logs?category=grades&limit=100", headers=admin_h)
    assert res.status_code == 200, res.text
    actions = {item["action"] for item in res.json()}
    assert "ADMIN_DEFENSE_GRADE_RECORDED" in actions
    assert "BULK_DEFENSE_RESULTS_APPROVED" in actions
    assert "UNRELATED_EVENT" not in actions


def test_change_password_end_to_end(isolated_db):
    """POST /auth/change-password validates current password, updates hash, and authenticates with new password."""
    client = TestClient(app)
    db = isolated_db()
    student_email = db.query(User).filter(User.role == "STUDENT").first().email
    db.close()

    headers = _login(client, student_email, DEMO_STUDENT_PASSWORD)

    bad = client.post(
        "/api/v1/auth/change-password",
        headers=headers,
        json={"current_password": "wrong-password-123", "new_password": "NewSecurePassword!2026"},
    )
    assert bad.status_code == 400

    ok = client.post(
        "/api/v1/auth/change-password",
        headers=headers,
        json={"current_password": DEMO_STUDENT_PASSWORD, "new_password": "NewSecurePassword!2026"},
    )
    assert ok.status_code == 200, ok.text

    # Old password fails, new password succeeds
    old_login = client.post("/api/v1/auth/login", json={"email": student_email, "password": DEMO_STUDENT_PASSWORD})
    assert old_login.status_code == 401
    new_login = client.post("/api/v1/auth/login", json={"email": student_email, "password": "NewSecurePassword!2026"})
    assert new_login.status_code == 200


def test_admin_update_professor_capacity_and_jury_eligibility(isolated_db):
    """PATCH /users/professors/{id}/capacity persists capacities, availability, and jury eligibility."""
    client = TestClient(app)
    db = isolated_db()
    admin_email = db.query(User).filter(User.role == "ADMIN").first().email
    prof = db.query(Professor).first()
    prof_id = prof.id
    min_sup = max(prof.current_supervision_count, 2)
    db.close()

    admin_h = _login(client, admin_email, DEMO_ADMIN_PASSWORD)
    res = client.patch(
        f"/api/v1/users/professors/{prof_id}/capacity",
        headers=admin_h,
        json={
            "maximum_supervision_capacity": min_sup + 2,
            "maximum_jury_capacity": 12,
            "availability": False,
            "is_jury_eligible": False,
        },
    )
    assert res.status_code == 200, res.text
    assert res.json() == {"id": prof_id, "updated": True}

    check_res = client.get("/api/v1/users/professors?limit=200", headers=admin_h)
    assert check_res.status_code == 200, check_res.text
    updated_prof = next(p for p in check_res.json()["items"] if p["id"] == prof_id)
    assert updated_prof["maximum_supervision_capacity"] == min_sup + 2
    assert updated_prof["maximum_jury_capacity"] == 12
    assert updated_prof["availability"] is False
    assert updated_prof["is_jury_eligible"] is False


def test_topic_edit_and_delete_permissions(isolated_db):
    """Topic author and admin can update/delete topics; unrelated professors are blocked."""
    client = TestClient(app)
    db = isolated_db()
    topic = db.query(ProjectTopic).first()
    assert topic is not None
    topic_id = topic.id
    author_prof = db.query(Professor).filter(Professor.id == topic.professor_id).first()
    other_prof = db.query(Professor).filter(Professor.id != topic.professor_id).first()
    author_email = author_prof.user.email
    other_email = other_prof.user.email
    admin_email = db.query(User).filter(User.role == "ADMIN").first().email
    db.close()

    author_h = _login(client, author_email, DEMO_PROF_PASSWORD)
    other_h = _login(client, other_email, DEMO_PROF_PASSWORD)
    admin_h = _login(client, admin_email, DEMO_ADMIN_PASSWORD)

    # Unrelated professor cannot edit or delete
    forbid_edit = client.put(f"/api/v1/topics/{topic_id}", headers=other_h, json={"title": "Unauthorized Edit Attempt"})
    assert forbid_edit.status_code == 403
    forbid_del = client.delete(f"/api/v1/topics/{topic_id}", headers=other_h)
    assert forbid_del.status_code == 403

    # Author professor can edit status & title
    edit_res = client.put(
        f"/api/v1/topics/{topic_id}",
        headers=author_h,
        json={"title": "Updated Topic Title Sprint 2", "status": "CLOSED", "available_capacity": 0},
    )
    assert edit_res.status_code == 200, edit_res.text
    assert edit_res.json()["title"] == "Updated Topic Title Sprint 2"
    assert edit_res.json()["status"] == "CLOSED"

    # Admin can delete topic cleanly
    del_res = client.delete(f"/api/v1/topics/{topic_id}", headers=admin_h)
    assert del_res.status_code == 204
