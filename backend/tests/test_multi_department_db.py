"""Database integrity, multi-department Faculté des Sciences behavior, and reversible Alembic migration tests."""
from __future__ import annotations

import os
import sqlite3
import subprocess
import sys
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker

from app.ai.analyzer import ProjectAnalyzer
from app.core.audit_integrity import ensure_audit_log_schema_and_triggers, verify_audit_log_chain
from app.core.config import Settings
from app.core.database import Base, get_db
from app.core.security import hash_password
from app.domain.enums import ProjectStatus, ProjectVisibility, RequestStatus, UserRole
from app.main import app
from app.models.entities import (
    AcademicProgram,
    AuditLog,
    Department,
    DepartmentMatchingConfig,
    Faculty,
    Professor,
    Project,
    ProjectCategory,
    ProjectMilestone,
    ProjectTopic,
    Skill,
    Student,
    SupervisionRequest,
    User,
)
from app.modules.academic_config.service import (
    get_department_matching_weights,
    get_department_rubric_criteria,
    load_department_taxonomy,
    sync_project_taxonomies,
    sync_student_taxonomies,
)
from app.modules.supervision_requests.service import accept_supervision_request
from scripts.seed import DEMO_ADMIN_PASSWORD, seed_database

BACKEND_DIR = Path(__file__).resolve().parents[1]


def _make_sqlite_engine(db_path: str):
    eng = create_engine(
        f"sqlite:///{db_path}",
        connect_args={"check_same_thread": False, "timeout": 30},
        future=True,
    )

    @event.listens_for(eng, "connect")
    def _pragma(dbapi_conn, _rec):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    return eng


def _run_alembic(db_url: str, *args: str) -> subprocess.CompletedProcess:
    env = os.environ.copy()
    env["DATABASE_URL"] = db_url
    return subprocess.run(
        [sys.executable, "-m", "alembic", *args],
        cwd=str(BACKEND_DIR),
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )


def _create_legacy_0001_cs_database(db_path: str) -> None:
    """Create a realistic legacy 0001 CS-only SQLite database (pre-0002 schema) with audit hash chain."""
    conn = sqlite3.connect(db_path)
    cur = conn.cursor()
    cur.executescript(
        """
        CREATE TABLE departments (
            id INTEGER PRIMARY KEY,
            name VARCHAR(160) NOT NULL UNIQUE,
            code VARCHAR(24) NOT NULL UNIQUE,
            faculty_id INTEGER NOT NULL DEFAULT 1,
            faculty_name VARCHAR(180) NOT NULL DEFAULT 'Faculté d''Informatique et des Mathématiques',
            created_at DATETIME NOT NULL
        );
        CREATE TABLE users (
            id INTEGER PRIMARY KEY,
            full_name VARCHAR(160) NOT NULL,
            email VARCHAR(180) NOT NULL UNIQUE,
            password_hash VARCHAR(255) NOT NULL,
            role VARCHAR(32) NOT NULL,
            is_active BOOLEAN NOT NULL DEFAULT 1,
            created_at DATETIME NOT NULL
        );
        CREATE TABLE students (
            id INTEGER PRIMARY KEY,
            user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
            student_number VARCHAR(40) NOT NULL UNIQUE,
            department_id INTEGER NOT NULL REFERENCES departments(id),
            academic_year VARCHAR(40) NOT NULL,
            specialization VARCHAR(120) NOT NULL,
            technical_skills JSON NOT NULL,
            research_interests JSON NOT NULL,
            profile_visibility VARCHAR(20) NOT NULL,
            bio TEXT
        );
        CREATE TABLE professors (
            id INTEGER PRIMARY KEY,
            user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
            department_id INTEGER NOT NULL REFERENCES departments(id),
            academic_grade VARCHAR(80) NOT NULL,
            academic_specialization VARCHAR(160) NOT NULL,
            domains JSON NOT NULL,
            technical_skills JSON NOT NULL,
            programming_languages JSON NOT NULL,
            frameworks JSON NOT NULL,
            research_interests JSON NOT NULL,
            previous_experience TEXT NOT NULL,
            supervision_history JSON NOT NULL,
            maximum_supervision_capacity INTEGER NOT NULL,
            maximum_jury_capacity INTEGER NOT NULL,
            current_supervision_count INTEGER NOT NULL,
            availability BOOLEAN NOT NULL,
            is_jury_eligible BOOLEAN NOT NULL
        );
        CREATE TABLE project_teams (
            id INTEGER PRIMARY KEY,
            name VARCHAR(140) NOT NULL,
            leader_student_id INTEGER NOT NULL UNIQUE REFERENCES students(id) ON DELETE CASCADE,
            max_size INTEGER NOT NULL DEFAULT 2,
            created_at DATETIME NOT NULL
        );
        CREATE TABLE projects (
            id INTEGER PRIMARY KEY,
            student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
            title VARCHAR(220) NOT NULL,
            description TEXT NOT NULL,
            domain VARCHAR(120) NOT NULL,
            subdomain VARCHAR(120),
            extracted_skills JSON NOT NULL,
            preferred_technologies JSON NOT NULL,
            research_interests JSON NOT NULL,
            project_type VARCHAR(20) NOT NULL,
            team_id INTEGER REFERENCES project_teams(id) ON DELETE SET NULL,
            team_member_names JSON NOT NULL,
            status VARCHAR(32) NOT NULL,
            visibility VARCHAR(20) NOT NULL,
            supervisor_id INTEGER REFERENCES professors(id) ON DELETE SET NULL,
            defense_eligible BOOLEAN NOT NULL DEFAULT 0,
            created_at DATETIME NOT NULL,
            updated_at DATETIME NOT NULL
        );
        CREATE TABLE project_topics (
            id INTEGER PRIMARY KEY,
            professor_id INTEGER NOT NULL REFERENCES professors(id) ON DELETE CASCADE,
            title VARCHAR(220) NOT NULL,
            description TEXT NOT NULL,
            domain VARCHAR(120) NOT NULL,
            required_skills JSON NOT NULL,
            required_technologies JSON NOT NULL,
            expected_objectives TEXT NOT NULL,
            difficulty_level VARCHAR(40) NOT NULL,
            preferred_student_profile VARCHAR(240) NOT NULL,
            available_capacity INTEGER NOT NULL,
            status VARCHAR(24) NOT NULL,
            created_at DATETIME NOT NULL
        );
        CREATE TABLE rooms (
            id INTEGER PRIMARY KEY,
            name VARCHAR(100) NOT NULL UNIQUE,
            capacity INTEGER NOT NULL,
            location VARCHAR(160) NOT NULL,
            is_active BOOLEAN NOT NULL
        );
        CREATE TABLE defense_slots (
            id INTEGER PRIMARY KEY,
            date DATE NOT NULL,
            start_time TIME NOT NULL,
            end_time TIME NOT NULL,
            label VARCHAR(120),
            CONSTRAINT uq_defense_slot_datetime UNIQUE (date, start_time, end_time)
        );
        CREATE TABLE system_configurations (
            id INTEGER PRIMARY KEY,
            key VARCHAR(80) NOT NULL,
            value JSON NOT NULL,
            updated_at DATETIME NOT NULL
        );
        CREATE UNIQUE INDEX ix_system_configurations_key ON system_configurations(key);
        CREATE TABLE department_documents (
            id INTEGER PRIMARY KEY,
            title VARCHAR(220) NOT NULL,
            category VARCHAR(40) NOT NULL,
            academic_year VARCHAR(24) NOT NULL,
            visibility VARCHAR(32) NOT NULL,
            version_number INTEGER NOT NULL,
            file_name VARCHAR(240) NOT NULL,
            stored_path VARCHAR(400) NOT NULL,
            file_size_bytes INTEGER NOT NULL,
            mime_type VARCHAR(120) NOT NULL,
            notes TEXT NOT NULL,
            uploaded_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            uploaded_by_name VARCHAR(140) NOT NULL,
            created_at DATETIME NOT NULL
        );
        CREATE TABLE audit_logs (
            id INTEGER PRIMARY KEY,
            user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            action VARCHAR(120) NOT NULL,
            entity_type VARCHAR(80) NOT NULL,
            entity_id INTEGER,
            details JSON,
            previous_hash VARCHAR(64),
            entry_hash VARCHAR(64),
            created_at DATETIME NOT NULL
        );

        INSERT INTO departments (id, name, code, faculty_id, faculty_name, created_at)
        VALUES (1, 'Département d''Informatique', 'INFO', 1, 'Faculté d''Informatique et des Mathématiques', '2026-11-27 10:00:00');

        INSERT INTO users (id, full_name, email, password_hash, role, is_active, created_at) VALUES
        (1, 'Admin CS', 'admin.cs@univ-pfe.dz', 'hash', 'ADMIN', 1, '2026-11-27 10:00:00'),
        (2, 'Prof CS', 'prof.cs@univ-pfe.dz', 'hash', 'PROFESSOR', 1, '2026-11-27 10:00:00'),
        (3, 'Student CS', 'student.cs@univ-pfe.dz', 'hash', 'STUDENT', 1, '2026-11-27 10:00:00');

        INSERT INTO professors (id, user_id, department_id, academic_grade, academic_specialization, domains, technical_skills, programming_languages, frameworks, research_interests, previous_experience, supervision_history, maximum_supervision_capacity, maximum_jury_capacity, current_supervision_count, availability, is_jury_eligible)
        VALUES (1, 2, 1, 'Professeur', 'Intelligence Artificielle', '["Intelligence Artificielle"]', '["Deep Learning", "CNN"]', '["Python"]', '["PyTorch"]', '["Medical AI"]', 'Exp', '[]', 4, 5, 0, 1, 1);

        INSERT INTO students (id, user_id, student_number, department_id, academic_year, specialization, technical_skills, research_interests, profile_visibility, bio)
        VALUES (1, 3, '2026INFO001', 1, 'Master 2 - 2026/2027', 'Master 2 — Intelligence Artificielle (IA)', '["Python", "Deep Learning"]', '["Medical AI"]', 'PUBLIC', 'Bio');

        INSERT INTO projects (id, student_id, title, description, domain, subdomain, extracted_skills, preferred_technologies, research_interests, project_type, team_id, team_member_names, status, visibility, supervisor_id, defense_eligible, created_at, updated_at)
        VALUES (1, 1, 'IA Médicale Explicable', 'Classification d''images médicales par CNN et PyTorch', 'Intelligence Artificielle', 'Vision par Ordinateur', '["Deep Learning", "CNN"]', '["Python", "PyTorch"]', '["Medical AI"]', 'INDIVIDUAL', NULL, '[]', 'SUBMITTED', 'PUBLIC', NULL, 0, '2026-11-27 10:00:00', '2026-11-27 10:00:00');

        INSERT INTO project_topics (id, professor_id, title, description, domain, required_skills, required_technologies, expected_objectives, difficulty_level, preferred_student_profile, available_capacity, status, created_at)
        VALUES (1, 1, 'Sujet IA', 'Détection d''anomalies médicales par Deep Learning', 'Intelligence Artificielle', '["Deep Learning"]', '["Python", "PyTorch"]', 'Obj', 'Avancé', 'M2 IA', 2, 'OPEN', '2026-11-27 10:00:00');

        INSERT INTO rooms (id, name, capacity, location, is_active) VALUES (1, 'Salle A1', 30, 'Bloc Informatique', 1);
        INSERT INTO defense_slots (id, date, start_time, end_time, label) VALUES (1, '2027-06-15', '09:00:00', '10:30:00', 'S1');

        INSERT INTO system_configurations (id, key, value, updated_at)
        VALUES (1, 'matching_weights', '{"technical_skills": 0.50, "semantic_similarity": 0.20, "academic_domain": 0.20, "research_interests": 0.10}', '2026-11-27 10:00:00');

        INSERT INTO department_documents (id, title, category, academic_year, visibility, version_number, file_name, stored_path, file_size_bytes, mime_type, notes, uploaded_by_user_id, uploaded_by_name, created_at)
        VALUES (1, 'Guide PFE Info', 'ACADEMIC_GUIDE', '2026/2027', 'ALL_USERS', 1, 'guide.pdf', '/tmp/guide.pdf', 1024, 'application/pdf', '', 1, 'Admin CS', '2026-11-27 10:00:00');
        """
    )
    conn.commit()
    conn.close()

    # Add a properly hash-chained AuditLog entry + append-only SQLite triggers
    eng = _make_sqlite_engine(db_path)
    ensure_audit_log_schema_and_triggers(eng)
    Sess = sessionmaker(bind=eng, future=True)
    with Sess() as s:
        s.add(AuditLog(user_id=1, action="LEGACY_CS_INIT", entity_type="System", details={"ok": True}))
        s.commit()
    eng.dispose()


def test_alembic_upgrade_downgrade_upgrade_preserves_legacy_cs_database():
    fd, db_path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    db_url = f"sqlite:///{db_path}"

    try:
        _create_legacy_0001_cs_database(db_path)

        # 1. Stamp legacy DB at 0001_initial_schema
        res_stamp = _run_alembic(db_url, "stamp", "0001_initial_schema")
        assert res_stamp.returncode == 0, res_stamp.stderr

        # 2. Upgrade to 0002_multi_department_architecture
        res_up = _run_alembic(db_url, "upgrade", "head")
        assert res_up.returncode == 0, f"Upgrade failed:\n{res_up.stdout}\n{res_up.stderr}"

        eng = _make_sqlite_engine(db_path)
        with eng.connect() as conn:
            fk_issues = conn.execute(text("PRAGMA foreign_key_check")).fetchall()
            assert fk_issues == [], f"Foreign key violations detected: {fk_issues}"

        Sess = sessionmaker(bind=eng, future=True)
        with Sess() as db:
            # All 5 Faculté des Sciences departments exist
            fac = db.query(Faculty).filter_by(code="FS").first()
            assert fac is not None
            assert fac.name == "Faculté des Sciences"

            depts = {d.code: d for d in db.query(Department).all()}
            assert {"INFO", "MATH", "SM", "BIO", "AGRO"}.issubset(depts.keys())
            assert all(depts[c].faculty_id == fac.id for c in ("INFO", "MATH", "SM", "BIO", "AGRO"))

            # Existing CS records preserved and backfilled
            st = db.query(Student).filter_by(student_number="2026INFO001").first()
            assert st is not None
            assert st.department_id == depts["INFO"].id
            assert st.program_id is not None
            assert st.level_id is not None
            assert len(st.skills_rel) >= 2

            proj = db.query(Project).filter_by(title="IA Médicale Explicable").first()
            assert proj is not None
            assert proj.department_id == depts["INFO"].id
            assert proj.domain_id is not None

            topic = db.query(ProjectTopic).filter_by(title="Sujet IA").first()
            assert topic is not None
            assert topic.department_id == depts["INFO"].id
            assert topic.min_team_size == 1
            assert topic.max_team_size == 2
            assert len(topic.domains_rel) >= 1

            # Existing customized CS matching_weights preserved in DepartmentMatchingConfig
            info_mc = db.query(DepartmentMatchingConfig).filter_by(department_id=depts["INFO"].id).first()
            assert info_mc is not None
            assert abs(info_mc.weight_skills - 0.50) < 1e-6

            # Existing admin marked super admin
            admin = db.query(User).filter_by(email="admin.cs@univ-pfe.dz").first()
            assert admin is not None and admin.is_super_admin is True

            # Existing AuditLog SHA-256 chain untouched and valid
            audit_check = verify_audit_log_chain(db)
            assert audit_check["is_valid"] is True
            assert audit_check["total_entries"] >= 1
        eng.dispose()

        # 3. Downgrade cleanly back to 0001_initial_schema
        res_down = _run_alembic(db_url, "downgrade", "0001_initial_schema")
        assert res_down.returncode == 0, f"Downgrade failed:\n{res_down.stdout}\n{res_down.stderr}"

        conn = sqlite3.connect(db_path)
        cur = conn.cursor()
        assert cur.execute("SELECT COUNT(*) FROM projects WHERE title = 'IA Médicale Explicable'").fetchone()[0] == 1
        assert cur.execute("SELECT COUNT(*) FROM students WHERE student_number = '2026INFO001'").fetchone()[0] == 1
        assert cur.execute("SELECT COUNT(*) FROM departments WHERE code = 'INFO'").fetchone()[0] == 1
        tables = {r[0] for r in cur.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()}
        assert "faculties" not in tables
        assert "department_matching_configs" not in tables
        conn.close()

        # 4. Re-upgrade cleanly (idempotent round-trip)
        res_reup = _run_alembic(db_url, "upgrade", "head")
        assert res_reup.returncode == 0, f"Re-upgrade failed:\n{res_reup.stdout}\n{res_reup.stderr}"
    finally:
        if os.path.exists(db_path):
            os.remove(db_path)


def test_shared_taxonomies_constraints_and_multi_department_workflows():
    fd, db_path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    eng = _make_sqlite_engine(db_path)
    Base.metadata.create_all(bind=eng)
    Sess = sessionmaker(autocommit=False, autoflush=False, bind=eng, future=True)

    db = Sess()
    try:
        seed_database(db, force=True)

        # 1. Verify Faculté des Sciences has all 5 departments
        depts = {d.code: d for d in db.query(Department).all()}
        assert {"INFO", "MATH", "SM", "BIO", "AGRO"}.issubset(depts.keys())

        # 2. Verify shared skills are stored ONCE (department_id = None), never duplicated
        python_rows = db.query(Skill).filter(Skill.normalized_name == "python").all()
        assert len(python_rows) == 1
        assert python_rows[0].department_id is None

        stats_rows = db.query(Skill).filter(Skill.normalized_name == "statistiques").all()
        assert len(stats_rows) == 1
        assert stats_rows[0].department_id is None

        # Shared project categories exist once
        shared_cats = db.query(ProjectCategory).filter(ProjectCategory.department_id.is_(None)).all()
        assert len(shared_cats) >= 4

        # 3. Verify distinct per-department matching weights & evaluation rubrics
        w_info = get_department_matching_weights(db, depts["INFO"].id)
        w_math = get_department_matching_weights(db, depts["MATH"].id)
        assert w_info.technical_skills > w_math.technical_skills
        assert w_math.research_interests > w_info.research_interests

        rubric_info_m2 = get_department_rubric_criteria(db, depts["INFO"].id, level_code="M2")
        rubric_bio_m2 = get_department_rubric_criteria(db, depts["BIO"].id, level_code="M2")
        rubric_agro_m2 = get_department_rubric_criteria(db, depts["AGRO"].id, level_code="M2")
        assert rubric_info_m2 and rubric_bio_m2 and rubric_agro_m2
        assert any(c["key"] == "protocol_lab" for c in rubric_bio_m2)
        assert any(c["key"] == "field_protocol" for c in rubric_agro_m2)
        assert not any(c["key"] == "protocol_lab" for c in rubric_info_m2)

        # 4. Verify DB-driven ProjectAnalyzer extracts Biology domain & skills using BIO taxonomy
        bio_tax = load_department_taxonomy(db, depts["BIO"].id)
        assert bio_tax is not None
        analyzer = ProjectAnalyzer()
        bio_analysis = analyzer.analyze(
            title="Étude de la résistance bactérienne par PCR et biostatistiques",
            description="Isolement bactérien, antibiogramme, PCR et analyse statistiques sous Python.",
            db_taxonomy=bio_tax,
        )
        assert bio_analysis.main_domain in ("Biologie Moléculaire & Génétique", "Microbiologie & Immunologie")
        assert "PCR & Biologie Moléculaire" in bio_analysis.technical_skills
        assert "Python" in bio_analysis.programming_languages

        # 5. Verify accepting a BIO project seeds BIO lab milestones (6 stages), not CS UML milestones
        bio_prog = db.query(AcademicProgram).filter_by(department_id=depts["BIO"].id, code="m2_bioinfo").first()
        assert bio_prog is not None

        u_bio_prof = User(full_name="Dr. Bio", email="prof.bio@univ-pfe.dz", password_hash=hash_password("Prof123!"), role=UserRole.PROFESSOR.value, department_id=depts["BIO"].id)
        u_bio_st = User(full_name="Etud Bio", email="st.bio@univ-pfe.dz", password_hash=hash_password("Student123!"), role=UserRole.STUDENT.value, department_id=depts["BIO"].id)
        db.add_all([u_bio_prof, u_bio_st])
        db.flush()

        bio_prof = Professor(
            user_id=u_bio_prof.id,
            department_id=depts["BIO"].id,
            academic_grade="Professeur",
            academic_specialization="Bioinformatique",
            domains=["Bioinformatique & Biologie Computationnelle"],
            technical_skills=["Python", "PCR & Biologie Moléculaire"],
            research_interests=["Biomarqueurs Génomiques et IA Clinique"],
            maximum_supervision_capacity=4,
            maximum_jury_capacity=5,
        )
        bio_st = Student(
            user_id=u_bio_st.id,
            student_number="2026BIO001",
            department_id=depts["BIO"].id,
            level_id=bio_prog.level_id,
            program_id=bio_prog.id,
            academic_year="Master 2 - 2026/2027",
            specialization=bio_prog.name,
            technical_skills=["Python", "Statistiques", "PCR & Biologie Moléculaire"],
            research_interests=["Biomarqueurs Génomiques et IA Clinique"],
            profile_visibility=ProjectVisibility.PUBLIC.value,
        )
        db.add_all([bio_prof, bio_st])
        db.flush()
        sync_student_taxonomies(db, bio_st)

        # Verify shared Python skill reused (still 1 row in skills table!)
        assert db.query(Skill).filter(Skill.normalized_name == "python").count() == 1
        assert any(s.id == python_rows[0].id for s in bio_st.skills_rel)

        bio_proj = Project(
            student_id=bio_st.id,
            department_id=depts["BIO"].id,
            level_id=bio_prog.level_id,
            program_id=bio_prog.id,
            title="Analyse génomique de biomarqueurs",
            description="Pipeline PCR et biostatistiques sous Python pour biomarqueurs.",
            domain="Bioinformatique & Biologie Computationnelle",
            extracted_skills=["Python", "PCR & Biologie Moléculaire"],
            preferred_technologies=[],
            research_interests=["Biomarqueurs Génomiques et IA Clinique"],
            status=ProjectStatus.SUBMITTED.value,
        )
        db.add(bio_proj)
        db.flush()
        sync_project_taxonomies(db, bio_proj)

        req = SupervisionRequest(
            project_id=bio_proj.id,
            professor_id=bio_prof.id,
            status=RequestStatus.PENDING.value,
            message="Demande encadrement BIO",
        )
        db.add(req)
        db.commit()

        accept_supervision_request(db, u_bio_prof, req.id)
        bio_milestones = (
            db.query(ProjectMilestone)
            .filter_by(project_id=bio_proj.id)
            .order_by(ProjectMilestone.order_index)
            .all()
        )
        assert len(bio_milestones) == 6
        assert any("Laboratoire" in m.title or "Biostatistique" in m.title for m in bio_milestones)
        assert not any("UML" in m.title for m in bio_milestones)

        # 6. Verify DB constraints (FK + CheckConstraints)
        with pytest.raises(IntegrityError):
            db.add(Department(name="Invalid Dept", code="INV", faculty_id=999999))
            db.flush()
        db.rollback()

        with pytest.raises(IntegrityError):
            db.add(
                DepartmentMatchingConfig(
                    department_id=depts["SM"].id,
                    weight_skills=1.5,
                )
            )
            db.flush()
        db.rollback()

        # Partial unique index blocks duplicate shared skill (department_id IS NULL) at DB layer
        with pytest.raises(IntegrityError):
            db.add(
                Skill(
                    department_id=None,
                    name="Python Duplicate",
                    normalized_name="python",
                    category="LANGUAGE",
                    aliases=[],
                    patterns=[],
                    related_domains=[],
                )
            )
            db.flush()
        db.rollback()

        # 7. Verify dynamic department creation & config via API without code changes
        def _override_get_db():
            s = Sess()
            try:
                yield s
            finally:
                s.close()

        app.dependency_overrides[get_db] = _override_get_db
        try:
            client = TestClient(app)
            struct_resp = client.get("/api/v1/academic/structure")
            assert struct_resp.status_code == 200
            dept_codes = {d["code"] for d in struct_resp.json()["departments"]}
            assert {"INFO", "MATH", "SM", "BIO", "AGRO"}.issubset(dept_codes)

            login_resp = client.post(
                "/api/v1/auth/login",
                json={"email": "admin@univ-pfe.dz", "password": DEMO_ADMIN_PASSWORD},
            )
            assert login_resp.status_code == 200
            headers = {"Authorization": f"Bearer {login_resp.json()['access_token']}"}

            # Add a brand new department under Faculté des Sciences via API only
            fac_id = struct_resp.json()["faculties"][0]["id"]
            new_dept_resp = client.post(
                "/api/v1/users/departments",
                headers=headers,
                json={"name": "Département des Sciences de la Terre", "code": "GEO", "faculty_id": fac_id},
            )
            assert new_dept_resp.status_code == 201
            geo_id = new_dept_resp.json()["id"]

            cfg_resp = client.get(f"/api/v1/academic/departments/{geo_id}/config", headers=headers)
            assert cfg_resp.status_code == 200
            assert cfg_resp.json()["matching"] is not None
            assert len(cfg_resp.json()["stages"]) == 6
        finally:
            app.dependency_overrides.clear()

    finally:
        db.close()
        eng.dispose()
        if os.path.exists(db_path):
            os.remove(db_path)


def test_postgres_url_normalization_and_sqlite_default():
    s_pg = Settings(database_url="postgres://user:pass@localhost:5432/pfe_connect")
    assert s_pg.is_postgres is True
    assert s_pg.is_sqlite is False
    assert s_pg.database_url.startswith("postgresql+")

    s_pg2 = Settings(database_url="postgresql://user:pass@localhost:5432/pfe_connect")
    assert s_pg2.is_postgres is True
    assert s_pg2.database_url.startswith("postgresql+")

    s_sq = Settings(database_url="sqlite:///./pfe_connect.db")
    assert s_sq.is_sqlite is True
    assert s_sq.is_postgres is False


def test_structured_project_topics_matching_and_metadata_api():
    from app.modules.project_catalog.service import recommend_public_topics

    fd, db_path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    eng = _make_sqlite_engine(db_path)
    Base.metadata.create_all(bind=eng)
    Sess = sessionmaker(autocommit=False, autoflush=False, bind=eng, future=True)

    db = Sess()
    try:
        seed_database(db, force=True)
        info_dept = db.query(Department).filter_by(code="INFO").first()
        prof = db.query(Professor).filter_by(department_id=info_dept.id).first()
        assert prof is not None

        # 1. Verify CheckConstraint enforces max_team_size >= min_team_size at DB layer
        with pytest.raises(IntegrityError):
            db.add(
                ProjectTopic(
                    code="PFE-BAD-01",
                    professor_id=prof.id,
                    department_id=info_dept.id,
                    title="Invalid team bounds topic",
                    description="Topic with invalid team bounds for constraint check.",
                    domain="Intelligence Artificielle",
                    min_team_size=3,
                    max_team_size=1,
                )
            )
            db.flush()
        db.rollback()

        # 2. Verify preferred_skills gives a positive bonus without penalizing missing preferred skills
        t_with_pref = ProjectTopic(
            code="PFE-2026-111",
            professor_id=prof.id,
            department_id=info_dept.id,
            title="Quantum-Inspired Hybrid Metaheuristic Optimization",
            description="Solving real-world optimization problems using metaheuristics and machine learning.",
            problem_statement="Investigate how quantum-inspired techniques improve metaheuristics.",
            domain="Intelligence Artificielle",
            required_skills=["Python", "Machine Learning"],
            preferred_skills=["Metaheuristics", "Evolutionary Algorithms"],
            required_technologies=["PyTorch"],
            keywords=["Metaheuristics", "Quantum-Inspired Computing", "Hybrid Optimization"],
            expected_deliverables=["État de l'art", "Implémentation", "Mémoire de Master"],
            difficulty_level="Avancé",
            preferred_student_profile="Destiné à : master2_ia",
            min_team_size=1,
            max_team_size=2,
            available_capacity=1,
        )
        db.add(t_with_pref)
        db.flush()

        res_base = recommend_public_topics(
            db,
            skills=["Python", "Machine Learning", "PyTorch"],
            academic_domain="Master 2 — Intelligence Artificielle (IA)",
            academic_level="Master 2",
            limit=30,
        )
        res_bonus = recommend_public_topics(
            db,
            skills=["Python", "Machine Learning", "PyTorch", "Metaheuristics", "Evolutionary Algorithms"],
            academic_domain="Master 2 — Intelligence Artificielle (IA)",
            academic_level="Master 2",
            limit=30,
        )
        item_base = next(i for i in res_base["items"] if i["code"] == "PFE-2026-111")
        item_bonus = next(i for i in res_bonus["items"] if i["code"] == "PFE-2026-111")
        assert item_bonus["match_score"] > item_base["match_score"]
        assert any("appréciées" in r for r in item_bonus["match_reasons"])
        assert item_bonus["min_team_size"] == 1 and item_bonus["max_team_size"] == 2
        assert "État de l'art" in item_bonus["expected_deliverables"]
        assert "id" not in item_bonus and "professor_id" not in item_bonus
        db.commit()

        # 3. Verify professor suggest-metadata + structured topic creation with auto-fill
        def _override_get_db():
            s = Sess()
            try:
                yield s
            finally:
                s.close()

        app.dependency_overrides[get_db] = _override_get_db
        try:
            client = TestClient(app)
            prof_user = db.query(User).filter_by(id=prof.user_id).first()
            login_resp = client.post(
                "/api/v1/auth/login",
                json={"email": prof_user.email, "password": "Prof123!"},
            )
            assert login_resp.status_code == 200
            headers = {"Authorization": f"Bearer {login_resp.json()['access_token']}"}

            sug_resp = client.post(
                "/api/v1/topics/suggest-metadata",
                headers=headers,
                json={
                    "title": "Détection d'intrusion réseau par Deep Learning",
                    "description": "Conception d'un IDS basé sur Python, PyTorch et analyse de trafic réseau.",
                },
            )
            assert sug_resp.status_code == 200
            sug = sug_resp.json()
            assert sug["domain"]
            assert len(sug["keywords"]) >= 1
            assert len(sug["expected_deliverables"]) >= 3

            create_resp = client.post(
                "/api/v1/topics",
                headers=headers,
                json={
                    "code": "PFE-2026-999",
                    "title": "Plateforme sécurisée d'analyse IoT par Deep Learning",
                    "description": "Développement d'un prototype Python et Docker pour détecter des anomalies IoT.",
                    "problem_statement": "Réduire les faux positifs dans les réseaux IoT contraints.",
                    "domain": "Intelligence Artificielle",
                    "secondary_domains": ["Cybersécurité", "Systèmes Embarqués et IoT"],
                    "preferred_skills": ["Docker", "Kubernetes"],
                    "min_team_size": 1,
                    "max_team_size": 2,
                },
            )
            assert create_resp.status_code == 201
            created = create_resp.json()
            assert created["code"] == "PFE-2026-999"
            assert created["problem_statement"].startswith("Réduire les faux positifs")
            assert len(created["required_skills"]) >= 1  # auto-extracted when omitted
            assert len(created["keywords"]) >= 1  # auto-extracted when omitted
            assert created["preferred_skills"] == ["Docker", "Kubernetes"]
            assert "Intelligence Artificielle" in created["domains"]
            assert len(created["domains"]) >= 2
        finally:
            app.dependency_overrides.clear()
    finally:
        db.close()
        eng.dispose()
        if os.path.exists(db_path):
            os.remove(db_path)
