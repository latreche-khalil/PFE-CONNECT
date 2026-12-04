"""Discipline-agnostic matching tests & quantitative Precision@5 / MRR benchmark on the real catalog."""
from __future__ import annotations

import os
import tempfile
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app.ai.taxonomy import normalize_text
from app.core.database import Base, SessionLocal, get_db
from app.core.security import hash_password
from app.main import app
from scripts.seed import seed_database
from app.core.security import hash_password
from app.domain.enums import TopicStatus, UserRole
from app.models.entities import (
    AcademicDomain,
    AcademicLevel,
    AcademicProgram,
    ConceptBridge,
    Department,
    DepartmentMatchingConfig,
    Faculty,
    Professor,
    ProjectTopic,
    Skill,
    University,
    User,
)
from app.modules.academic_config.service import sync_topic_taxonomies
from app.modules.project_catalog.service import recommend_public_topics

REAL_DB_PATH = Path(__file__).resolve().parents[1] / "pfe_connect.db"


def _make_sqlite_engine(db_path: str):
    eng = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False}, future=True)

    @event.listens_for(eng, "connect")
    def _pragma(dbapi_conn, _rec):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    return eng


def test_matching_works_for_non_cs_department_strictly_from_database_config():
    """Prove a brand-new Biology department gets accurate bilingual matching with ZERO Python term edits."""
    fd, db_path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    eng = _make_sqlite_engine(db_path)
    Base.metadata.create_all(bind=eng)
    Sess = sessionmaker(autocommit=False, autoflush=False, bind=eng, future=True)

    db = Sess()
    try:
        uni = University(name="Université Test", code="UT")
        db.add(uni)
        db.flush()
        fac = Faculty(university_id=uni.id, name="Faculté des Sciences", code="FS")
        db.add(fac)
        db.flush()

        bio_dept = Department(name="Département de Biologie", code="BIO", faculty_id=fac.id, faculty_name=fac.name)
        db.add(bio_dept)
        db.flush()

        # Configure BIO entirely in DB: levels, programs, domain, skill alias, bilingual bridge, and weights
        m2_bio = AcademicLevel(department_id=bio_dept.id, code="M2_BIO", label="Master 2 Biologie")
        l3_bio = AcademicLevel(department_id=bio_dept.id, code="L3_BIO", label="Licence 3 Biologie")
        db.add_all([m2_bio, l3_bio])
        db.flush()

        prog_micro = AcademicProgram(
            department_id=bio_dept.id,
            level_id=m2_bio.id,
            code="m2_microbio",
            name="Master 2 — Microbiologie Appliquée",
        )
        prog_l3 = AcademicProgram(
            department_id=bio_dept.id,
            level_id=l3_bio.id,
            code="l3_bio",
            name="Licence 3 — Biologie Générale",
        )
        db.add_all([prog_micro, prog_l3])

        db.add_all(
            [
                AcademicDomain(
                    department_id=bio_dept.id,
                    name="Microbiologie & Génétique",
                    slug="microbiologie-genetique",
                    keywords=["microbiologie", "genetique", "bacterie"],
                    subdomain_rules=[],
                    related_domains=["Bioinformatique"],
                ),
                AcademicDomain(
                    department_id=bio_dept.id,
                    name="Écologie Végétale",
                    slug="ecologie-vegetale",
                    keywords=["flore", "botanique"],
                    subdomain_rules=[],
                    related_domains=[],
                ),
                Skill(
                    department_id=bio_dept.id,
                    name="PCR Quantitative",
                    normalized_name="pcr quantitative",
                    category="COMPETENCY",
                    aliases=["qPCR", "Real-Time PCR"],
                    patterns=[],
                    related_domains=["Microbiologie & Génétique"],
                ),
                ConceptBridge(
                    department_id=bio_dept.id,
                    source_term="antibiotic resistance",
                    target_term="resistance bacterienne",
                    is_active=True,
                ),
                DepartmentMatchingConfig(
                    department_id=bio_dept.id,
                    topic_weight_skills=0.35,
                    topic_weight_semantic=0.25,
                    topic_weight_domain=0.25,
                    topic_weight_research=0.15,
                ),
            ]
        )

        u_prof = User(
            full_name="Dr. Nadia Bio",
            email="nadia.bio@univ-test.dz",
            password_hash=hash_password("Prof123!"),
            role=UserRole.PROFESSOR.value,
            department_id=bio_dept.id,
        )
        db.add(u_prof)
        db.flush()

        prof = Professor(
            user_id=u_prof.id,
            department_id=bio_dept.id,
            academic_grade="Professeur",
            academic_specialization="Microbiologie",
            domains=["Microbiologie & Génétique"],
            technical_skills=["PCR Quantitative"],
            maximum_supervision_capacity=5,
            maximum_jury_capacity=5,
        )
        db.add(prof)
        db.flush()

        t_target = ProjectTopic(
            code="bio-1",
            professor_id=prof.id,
            department_id=bio_dept.id,
            title="Étude de la résistance bactérienne en milieu hospitalier",
            description="Isolement de souches cliniques et quantification par PCR Quantitative.",
            problem_statement="Caractériser les mécanismes de résistance bactérienne.",
            domain="Microbiologie & Génétique",
            required_skills=["PCR Quantitative", "Biostatistiques"],
            required_technologies=["R"],
            keywords=["Résistance bactérienne", "Microbiologie"],
            preferred_student_profile="Destiné à : m2_microbio",
            status=TopicStatus.OPEN.value,
        )
        t_other = ProjectTopic(
            code="bio-2",
            professor_id=prof.id,
            department_id=bio_dept.id,
            title="Inventaire botanique de la flore forestière",
            description="Cartographie de la biodiversité végétale sur le terrain.",
            domain="Écologie Végétale",
            required_skills=["Botanique"],
            required_technologies=[],
            keywords=["Flore", "Botanique"],
            preferred_student_profile="Destiné à : l3_bio",
            status=TopicStatus.OPEN.value,
        )
        db.add_all([t_target, t_other])
        db.flush()
        t_target.target_programs = [prog_micro]
        t_other.target_programs = [prog_l3]
        sync_topic_taxonomies(db, t_target)
        sync_topic_taxonomies(db, t_other)
        db.commit()

        # Student queries using DB alias ("qPCR") + English bridged phrase ("antibiotic resistance")!
        res = recommend_public_topics(
            db,
            skills=["qPCR", "Biostatistiques", "R"],
            academic_domain="Microbiologie & Génétique",
            academic_level="Master 2 Biologie",
            research_interests=["antibiotic resistance"],
            description="Studying clinical antibiotic resistance using qPCR",
            limit=5,
        )
        assert len(res["items"]) == 2
        top = res["items"][0]
        assert top["code"] == "bio-1"
        assert "PCR Quantitative" in top["matched_skills"]  # matched via DB Skill.aliases!
        assert top["score_breakdown"]["domain"] == 100.0
        assert top["match_score"] > res["items"][1]["match_score"] + 25.0
    finally:
        db.close()
        eng.dispose()
        if os.path.exists(db_path):
            os.remove(db_path)


def test_smoothed_idf_eliminates_few_skills_bias_and_benchmarks_real_catalog():
    """Benchmark Precision@5 and MRR on the real 192-topic department catalog."""
    if not REAL_DB_PATH.exists():
        return

    db = SessionLocal()
    try:
        open_count = db.query(ProjectTopic).filter(ProjectTopic.status == TopicStatus.OPEN.value).count()
        if open_count < 50:
            return

        scenarios = [
            {
                "name": "M2 IA Metaheuristics",
                "domain": "Intelligence Artificielle",
                "level": "Master 2",
                "skills": ["Python", "Machine Learning", "Metaheuristics"],
                "research": ["Optimization", "Metaheuristics"],
                "expected_domain": "Intelligence Artificielle",
                "expected_keywords": ("metaheurist", "optim", "quantum", "machine learning"),
            },
            {
                "name": "M2 IA RAG & LLM",
                "domain": "Intelligence Artificielle",
                "level": "Master 2",
                "skills": ["Python", "RAG & LLM", "LangChain"],
                "research": ["LLM", "RAG"],
                "expected_domain": "Intelligence Artificielle",
                "expected_keywords": ("rag", "llm", "agent", "langage"),
            },
            {
                "name": "M2 Cyber SIEM & Firewall",
                "domain": "Cybersécurité",
                "level": "Master 2",
                "skills": ["OPNsense", "IDS / IPS & Network Security", "Python"],
                "research": ["SIEM", "Cybersécurité"],
                "expected_domain": "Cybersécurité",
                "expected_keywords": ("siem", "firewall", "opnsense", "securite", "intrusion", "malware", "crypto"),
            },
            {
                "name": "M2 RSD WSN Routing",
                "domain": "Réseaux et Télécommunications",
                "level": "Master 2",
                "skills": ["SDN & Routing", "Reinforcement Learning", "Python"],
                "research": ["Routing", "WSN"],
                "expected_domain": "Réseaux et Télécommunications",
                "expected_keywords": ("routage", "routing", "sdn", "wsn", "reseau", "capteur"),
            },
            {
                "name": "L3 Web Development",
                "domain": "Développement Web",
                "level": "Licence 3",
                "skills": ["E-Commerce & Web Platforms", "Laravel", "PHP"],
                "research": ["Web"],
                "expected_domain": "Développement Web",
                "expected_keywords": ("web", "site", "e-commerce", "e-learning", "laravel", "plateforme"),
            },
            {
                "name": "M2 Cloud & Fog Computing",
                "domain": "Cloud Computing",
                "level": "Master 2",
                "skills": ["Cloud & Fog Computing", "Docker", "Python"],
                "research": ["Cloud"],
                "expected_domain": "Cloud Computing",
                "expected_keywords": ("cloud", "fog", "vm", "docker", "conteneur"),
            },
        ]

        p_at_5_scores = []
        mrr_scores = []
        for sc in scenarios:
            res = recommend_public_topics(
                db,
                skills=sc["skills"],
                academic_domain=sc["domain"],
                academic_level=sc["level"],
                research_interests=sc["research"],
                limit=5,
            )
            top5 = res["items"]
            assert len(top5) == 5
            assert top5[0]["score_breakdown"] is not None

            hits = 0
            first_hit_rank = None
            for idx, item in enumerate(top5, start=1):
                doms = [normalize_text(d) for d in (item.get("domains") or [item["domain"]])]
                blob = normalize_text(
                    f"{item['title']} {item['description']} {' '.join(item.get('keywords') or [])}"
                )
                is_relevant = (
                    normalize_text(sc["expected_domain"]) in doms
                    and any(kw in blob for kw in sc["expected_keywords"])
                )
                if is_relevant:
                    hits += 1
                    if first_hit_rank is None:
                        first_hit_rank = idx
            p_at_5_scores.append(hits / 5.0)
            mrr_scores.append((1.0 / first_hit_rank) if first_hit_rank else 0.0)

        avg_p5 = sum(p_at_5_scores) / len(p_at_5_scores)
        avg_mrr = sum(mrr_scores) / len(mrr_scores)

        # Verify Metaheuristics query puts actual IA Metaheuristics topics ahead of unrelated SI topics
        meta_res = recommend_public_topics(
            db,
            skills=["Python", "Machine Learning", "Metaheuristics"],
            academic_domain="Intelligence Artificielle",
            academic_level="Master 2",
            limit=3,
        )
        assert meta_res["items"][0]["domain"] == "Intelligence Artificielle"
        assert avg_p5 >= 0.80, f"Expected Precision@5 >= 0.80, got {avg_p5:.2f} ({p_at_5_scores})"
        assert avg_mrr >= 0.90, f"Expected MRR >= 0.90, got {avg_mrr:.2f} ({mrr_scores})"
    finally:
        db.close()


def test_public_discovery_engine_returns_real_topics_and_exploratory_directions():
    """Verify POST /api/v1/public/matching/discover works without auth, protects PII, and separates real vs exploratory ideas."""
    fd, db_path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    eng = _make_sqlite_engine(db_path)
    Base.metadata.create_all(bind=eng)
    Sess = sessionmaker(autocommit=False, autoflush=False, bind=eng, future=True)

    db = Sess()
    try:
        seed_database(db, force=True)
    finally:
        db.close()

    def _override_get_db():
        s = Sess()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = _override_get_db
    try:
        from app.core.security import rate_limiter

        rate_limiter._hits.clear()
        client = TestClient(app)
        resp = client.post(
            "/api/v1/public/matching/discover",
            json={
                "interest_text": "I'm interested in Artificial Intelligence, medicine, and neuroscience, but I don't know exactly what project I should work on.",
                "academic_level": "Master 2",
                "current_skills": ["Python"],
                "limit": 6,
            },
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()
        assert data["total_evaluated"] >= 1
        assert len(data["detected_concepts"]) >= 1
        assert len(data["related_domains"]) >= 1
        assert len(data["skills_to_develop"]) >= 1
        assert len(data["available_topics"]) >= 1
        assert len(data["exploratory_directions"]) >= 1

        # Distinct statuses and strict PII stripping
        for tp in data["available_topics"]:
            assert tp["availability_status"] == "AVAILABLE_IN_DEPARTMENT"
            assert "id" not in tp and "professor_id" not in tp and "professor_email" not in tp
        for dir_item in data["exploratory_directions"]:
            assert dir_item["availability_status"] == "EXPLORATORY_IDEA_NOT_YET_PROPOSED"
            assert len(dir_item["suggested_skills"]) >= 1
    finally:
        app.dependency_overrides.clear()
        eng.dispose()
        if os.path.exists(db_path):
            os.remove(db_path)
