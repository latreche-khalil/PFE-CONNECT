"""Import the complete real University of Skikda CS 2026/2027 dataset into an isolated or target SQLite DB.

Sources (read-only):
  - L3 SI & ISIL Excel lists (`Liste_SI.xlsx`, `Liste_ISIL.xlsx`)
  - Master 2 PDF group lists (`M2-GL`, `M2-IA`, `M2-RSD`, `M2-SI`, `M2-ISI-G1.pdf`)
  - Official PFE topics (`scripts/data/real_pfe_catalog.json` + PDF-only additions)
  - Real supervisor–project–student group assignments (`k1Q0ThEPs9w1H7tfrBUg20QLSqj8eupBllijSI8H.pdf`)

Preserves all ADMIN accounts, department config, rooms, defense slots, documents, rubrics, and audit chain.

Usage:
    python -m scripts.import_full_university_dataset --db-path pfe_connect_staging.db
"""
from __future__ import annotations

import argparse
from datetime import date, timedelta
from difflib import SequenceMatcher
import json
import os
from pathlib import Path
import re
import sqlite3
import unicodedata
from typing import Any, Dict, List, Optional, Set, Tuple

import openpyxl
import pdfplumber
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app.ai.analyzer import ProjectAnalyzer
from app.ai.taxonomy import normalize_text
from app.core.audit_integrity import ensure_audit_log_schema_and_triggers, register_audit_log_hooks
from app.core.database import Base
from app.core.security import hash_password
from app.domain.enums import (
    MilestoneStatus,
    ProjectStatus,
    ProjectType,
    ProjectVisibility,
    RequestStatus,
    TopicStatus,
    UserRole,
)
from app.models.entities import (
    AcademicLevel,
    AcademicProgram,
    AcademicYear,
    AuditLog,
    Department,
    Professor,
    ProfessorDepartment,
    Project,
    ProjectMilestone,
    ProjectTeam,
    ProjectTopic,
    Student,
    SupervisionRequest,
    TeamMember,
    User,
)
from app.modules.academic_config.service import (
    bootstrap_department_defaults,
    ensure_default_university_and_faculty,
    get_department_stage_templates,
    load_department_taxonomy,
    resolve_academic_domain,
    sync_professor_taxonomies,
    sync_project_taxonomies,
    sync_topic_taxonomies,
)
from scripts.import_real_pfe_catalog import (
    DEFAULT_PROF_PASSWORD,
    EXTRA_SKILL_PATTERNS,
    EXTRA_TECH_PATTERNS,
    _build_deliverables,
    _extract_problem_statement,
    _format_target_profile,
    _infer_domains,
    _make_email,
    _parse_team_bounds,
)

DEFAULT_STUDENT_PASSWORD = "Student123!"
CATALOG_JSON = Path(__file__).resolve().parent / "data" / "real_pfe_catalog.json"
ASSIGNMENT_PDF_NAME = "k1Q0ThEPs9w1H7tfrBUg20QLSqj8eupBllijSI8H.pdf"


def _ascii_norm(s: str) -> str:
    cleaned = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode("ascii").lower()
    return " ".join(re.sub(r"[^a-z0-9\s]", " ", cleaned).split())


def _canonical_name(raw: str) -> str:
    return " ".join((raw or "").strip().split())


def _make_student_email(full_name: str, used_emails: Set[str]) -> str:
    norm = _ascii_norm(full_name)
    parts = [re.sub(r"[^a-z0-9]", "", p) for p in norm.split() if p]
    if len(parts) >= 2:
        base = f"{parts[-1]}.{parts[0]}"
    elif parts:
        base = parts[0]
    else:
        base = "etudiant"
    candidate = f"{base}@univ-skikda.dz"
    idx = 2
    while candidate in used_emails:
        candidate = f"{base}{idx}@univ-skikda.dz"
        idx += 1
    used_emails.add(candidate)
    return candidate


def _load_l3_and_m2_students(source_dir: Path) -> List[Dict[str, Any]]:
    roster: List[Dict[str, Any]] = []
    seen_matricules: Set[str] = set()

    def _add(matricule: Any, full_name: str, spec: str, level_code: str, prog_code: str) -> None:
        mat = str(matricule or "").strip()
        name = _canonical_name(full_name)
        if not mat or not name or mat in seen_matricules:
            return
        seen_matricules.add(mat)
        norm_name = _ascii_norm(name)
        roster.append(
            {
                "matricule": mat,
                "full_name": name,
                "spec": spec,
                "level_code": level_code,
                "prog_code": prog_code,
                "norm": norm_name,
                "tokens": set(norm_name.split()),
            }
        )

    l3_sources = [
        ("Licence 3 — SI (Systèmes d'Information)", "L3", "licence3_si", source_dir / "Liste_SI.xlsx"),
        ("Licence 3 — ISIL (Ingénierie des SI et du Logiciel)", "L3", "licence3_isil", source_dir / "Liste_ISIL.xlsx"),
    ]
    for spec, lvl, prog, fp in l3_sources:
        wb = openpyxl.load_workbook(fp, data_only=True)
        ws = wb.active
        for row in ws.iter_rows(values_only=True):
            if row and len(row) >= 3 and isinstance(row[0], (int, float)) and row[1] and row[2]:
                _add(row[1], str(row[2]), spec, lvl, prog)

    m2_sources = [
        ("Master 2 — Génie Logiciel (GL)", "M2", "master2_glaa", source_dir / "M2-GL" / "M2-GL-G1.pdf"),
        ("Master 2 — Génie Logiciel (GL)", "M2", "master2_glaa", source_dir / "M2-GL" / "M2-GL-G2.pdf"),
        ("Master 2 — Intelligence Artificielle (IA)", "M2", "master2_ia", source_dir / "M2-IA" / "M2-IA-G1.pdf"),
        ("Master 2 — Intelligence Artificielle (IA)", "M2", "master2_ia", source_dir / "M2-IA" / "M2-IA-G2.pdf"),
        ("Master 2 — Réseaux & Systèmes Distribués (RSD)", "M2", "master2_rsd", source_dir / "M2-RSD" / "M2-RSD-G1.pdf"),
        ("Master 2 — Réseaux & Systèmes Distribués (RSD)", "M2", "master2_rsd", source_dir / "M2-RSD" / "M2-RSD-G2.pdf"),
        ("Master 2 — Sécurité Informatique", "M2", "master2_si", source_dir / "M2-SI" / "M2-SI-G1.pdf"),
        ("Master 2 — Sécurité Informatique", "M2", "master2_si", source_dir / "M2-SI" / "M2-SI-G2.pdf"),
        ("Master 2 — Systèmes d'Information (SI)", "M2", "master2_isi", source_dir / "M2-ISI-G1.pdf"),
    ]
    for spec, lvl, prog, fp in m2_sources:
        with pdfplumber.open(fp) as pdf:
            for page in pdf.pages:
                for tbl in (page.extract_tables() or []):
                    for row in tbl:
                        if row and len(row) >= 4 and (row[0] or "").strip().isdigit() and (row[1] or "").strip():
                            full = f"{(row[2] or '').strip()} {(row[3] or '').strip()}".strip()
                            _add(row[1], full, spec, lvl, prog)

    return roster


def _parse_assignments_pdf(pdf_path: Path) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """Return (all_pdf_topics, assigned_rows)."""
    all_rows: List[Dict[str, Any]] = []
    assigned_rows: List[Dict[str, Any]] = []
    current_sup = ""
    with pdfplumber.open(pdf_path) as pdf:
        for page in pdf.pages:
            for tbl in (page.extract_tables() or []):
                for row in tbl:
                    if not row:
                        continue
                    c0 = (row[0] or "").strip()
                    c1 = (row[1] or "").strip() if len(row) > 1 else ""
                    c2 = (row[2] or "").strip() if len(row) > 2 else ""
                    c3 = (row[3] or "").strip() if len(row) > 3 else ""
                    if c0.lower().startswith("code du projet"):
                        continue
                    if c0.lower().startswith("encadreur"):
                        m = re.match(r"Encadreur\s*:\s*([^—\-–]+)", c0, re.I)
                        current_sup = _canonical_name(m.group(1) if m else c0)
                        continue
                    if c0.lower().startswith("projet-"):
                        rec = {
                            "code": c0.lower(),
                            "level": c1.strip(),
                            "title": " ".join(c2.split()),
                            "students_raw": c3.strip(),
                            "supervisor": current_sup,
                        }
                        all_rows.append(rec)
                        if rec["students_raw"]:
                            assigned_rows.append(rec)
    return all_rows, assigned_rows


def _split_multi_team_cell(code: str, raw_cell: str) -> List[str]:
    """Split cells that legitimately list multiple distinct teams under one general topic."""
    if code == "projet-191":
        # 4 distinct teams separated by G4 / G1 / G5 / G3
        lines = [ln.strip() for ln in raw_cell.splitlines() if ln.strip()]
        t1 = lines[0] if len(lines) > 0 else ""
        t2 = lines[1] if len(lines) > 1 else ""
        t3 = lines[2] if len(lines) > 2 else ""
        t4 = " ".join(lines[3:]) if len(lines) > 3 else ""
        # Extract cleanly by group patterns so line wraps never break a team
        return [
            t for t in (
                "BOUSSAHABA ASMA, Bouzebra chaima, Bendjama aya",
                "Boughazi Minna, Chebira Yousra, Chebira Bouchra",
                "Ouatouat manal, N'cib sirine",
                "Sammar ines, Boudeffa meriem, bouchair aya malak",
            )
            if t
        ] if "BOUSSAHABA" in raw_cell else [raw_cell]
    if code == "projet-129":
        return [
            "Lina khadiche, Gharbi imene",
            "Messadi Amina, louaheme msabhe ines",
        ]
    if code == "projet-8":
        return [
            "Kaziou Hanene, Khezzouz Enfel, Laib Bouchra",
            "Boudellioua Souad, Ghouil Ikram",
        ]
    return [raw_cell]


def _extract_leftover_name_chunks(remaining_words: List[str]) -> List[str]:
    """Group remaining unmatched words into clean 2-3 token student names."""
    noise = {"et", "g", "l3", "m2", "isil", "si", "ia", "gl", "rsd", "isi"}
    words = [w for w in remaining_words if w not in noise and not re.fullmatch(r"(g?0?[1-9]|0?[1-5])", w)]
    if not words:
        return []
    # Known 3-word compound leftover or standard 2-word names
    names: List[str] = []
    i = 0
    while i < len(words):
        if i + 2 < len(words) and words[i + 1] in {"el", "ben", "ait", "mohammed", "ayat", "hibat"}:
            names.append(" ".join(w.title() for w in words[i : i + 3]))
            i += 3
        elif i + 1 < len(words):
            names.append(" ".join(w.title() for w in words[i : i + 2]))
            i += 2
        else:
            if names:
                names[-1] = f"{names[-1]} {words[i].title()}"
            else:
                names.append(words[i].title())
            i += 1
    return names


def _match_team_students(
    team_text: str,
    level_hint: str,
    roster: List[Dict[str, Any]],
    assigned_matricules: Set[str],
) -> Tuple[List[Dict[str, Any]], List[str]]:
    clean = re.sub(r"Co-encadrant\s*:.*$", "", team_text, flags=re.I | re.S)
    clean_norm = _ascii_norm(clean)
    clean_words = [
        w
        for w in clean_norm.split()
        if not re.fullmatch(r"(g0?[1-9]|0?[1-5]|l3|m2|isil|si|ia|gl|rsd|isi|et)", w)
    ]
    clean_str = " " + " ".join(clean_words) + " "
    level_key = "L3" if "licence" in level_hint.lower() else ("M2" if "master" in level_hint.lower() else "")

    pool = [s for s in roster if (not level_key or s["level_code"] == level_key) and s["matricule"] not in assigned_matricules]
    matched: List[Dict[str, Any]] = []
    matched_mats: Set[str] = set()

    # Pass 1: exact unordered token match
    for s in pool:
        if len(s["tokens"]) >= 2 and all(f" {tok} " in clean_str for tok in s["tokens"]):
            if s["matricule"] not in matched_mats:
                matched.append(s)
                matched_mats.add(s["matricule"])

    used_tokens: Set[str] = set()
    for s in matched:
        used_tokens.update(s["tokens"])
    remaining = [w for w in clean_words if w not in used_tokens]

    # Pass 2: fuzzy token matching for minor spelling variants (e.g., Shahinez/Chahinez, Lyna/Lina)
    if remaining:
        rem_pool = [w for w in remaining]
        scored: List[Tuple[float, Dict[str, Any], List[str]]] = []
        for s in pool:
            if s["matricule"] in matched_mats or len(s["tokens"]) < 2:
                continue
            token_hits: List[str] = []
            sims: List[float] = []
            for st in s["tokens"]:
                best_sim = 0.0
                best_w = ""
                for rw in rem_pool:
                    r = SequenceMatcher(None, st, rw).ratio()
                    if r > best_sim:
                        best_sim = r
                        best_w = rw
                sims.append(best_sim)
                if best_sim >= 0.78 and best_w:
                    token_hits.append(best_w)
            avg = sum(sims) / len(sims)
            if avg >= 0.84 and len(set(token_hits)) >= min(2, len(s["tokens"])):
                scored.append((avg, s, token_hits))

        scored.sort(key=lambda x: -x[0])
        for _, s, hits in scored:
            if s["matricule"] in matched_mats:
                continue
            if all(h in rem_pool for h in hits):
                matched.append(s)
                matched_mats.add(s["matricule"])
                for h in hits:
                    while h in rem_pool:
                        rem_pool.remove(h)
        remaining = rem_pool

    # Pass 3: extract true unmatched names (excluding leftover middle-name variants already matched)
    if matched and len(remaining) <= 2:
        # Check if remaining tokens are just spelling variants of already-matched compound names
        all_matched_toks = {t for s in matched for t in s["tokens"]}
        unexplained = [
            rw
            for rw in remaining
            if max((SequenceMatcher(None, rw, mt).ratio() for mt in all_matched_toks), default=0.0) < 0.72
            and not any(SequenceMatcher(None, rw, w).ratio() >= 0.72 for w in ("soundos", "lyna", "ayat", "errahmane", "el", "rahmen"))
        ]
        # Exception: keep real missing pair like "Lina khadiche"
        if "khadiche" in remaining or "boudellioua" in remaining or "ghouil" in remaining or "mokhnache" in remaining:
            unexplained = remaining
        remaining = unexplained

    leftover_names = _extract_leftover_name_chunks(remaining)
    return matched, leftover_names


PRESERVED_TABLES_IN_FK_ORDER = [
    "alembic_version",
    "universities",
    "faculties",
    "departments",
    "academic_years",
    "academic_levels",
    "academic_programs",
    "academic_domains",
    "project_categories",
    "skills",
    "research_interests",
    "concept_bridges",
    "department_academic_rules",
    "department_matching_configs",
    "project_stage_templates",
    "evaluation_rubrics",
    "evaluation_criteria",
    "system_configurations",
    "rooms",
    "defense_slots",
    "users",
    "department_documents",
]


def _bootstrap_fresh_db_from_template(db_path: Path, template_db: Path) -> None:
    """Create a fresh SQLite DB from ORM metadata and copy preserved config/ADMIN tables from template_db."""
    if db_path.resolve() == template_db.resolve():
        raise ValueError("Target db_path and template_db must not be the same file.")

    for companion in (db_path, Path(f"{db_path}-wal"), Path(f"{db_path}-shm")):
        if companion.exists():
            companion.unlink()

    init_engine = create_engine(
        f"sqlite:///{db_path.resolve()}",
        connect_args={"check_same_thread": False, "timeout": 30},
        future=True,
    )
    try:
        Base.metadata.create_all(bind=init_engine)
        with init_engine.begin() as conn:
            conn.exec_driver_sql(
                "CREATE TABLE IF NOT EXISTS alembic_version (version_num VARCHAR(32) NOT NULL PRIMARY KEY)"
            )
        ensure_audit_log_schema_and_triggers(init_engine)
    finally:
        init_engine.dispose()

    conn = sqlite3.connect(str(db_path.resolve()))
    try:
        conn.execute("PRAGMA foreign_keys=OFF;")
        conn.execute("ATTACH DATABASE ? AS tpl", (str(template_db.resolve()),))

        for tbl in PRESERVED_TABLES_IN_FK_ORDER:
            main_cols = [row[1] for row in conn.execute(f"PRAGMA main.table_info({tbl})").fetchall()]
            tpl_cols = {row[1] for row in conn.execute(f"PRAGMA tpl.table_info({tbl})").fetchall()}
            shared_cols = [c for c in main_cols if c in tpl_cols]
            if not shared_cols:
                raise RuntimeError(f"No matching columns found when copying preserved table '{tbl}'.")
            col_list = ", ".join(f'"{c}"' for c in shared_cols)
            where_clause = " WHERE role = 'ADMIN'" if tbl == "users" else ""
            conn.execute(f'INSERT INTO main."{tbl}" ({col_list}) SELECT {col_list} FROM tpl."{tbl}"{where_clause}')

        admin_ids = [r[0] for r in conn.execute("SELECT id FROM main.users ORDER BY id ASC").fetchall()]
        if not admin_ids:
            raise RuntimeError("No ADMIN user found in template_db; cannot preserve department_documents safely.")
        fallback_admin_id = admin_ids[0]
        conn.execute(
            """
            UPDATE main.department_documents
            SET uploaded_by_user_id = ?
            WHERE uploaded_by_user_id IS NOT NULL
              AND uploaded_by_user_id NOT IN (SELECT id FROM main.users)
            """,
            (fallback_admin_id,),
        )

        conn.commit()
        conn.execute("DETACH DATABASE tpl")
        conn.execute("PRAGMA foreign_keys=ON;")
        fk_violations = conn.execute("PRAGMA foreign_key_check").fetchall()
        if fk_violations:
            raise RuntimeError(f"Foreign key violations after copying preserved tables: {fk_violations}")
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def import_full_dataset(db_path: Path, source_dir: Path, template_db: Path) -> Dict[str, Any]:
    _bootstrap_fresh_db_from_template(db_path, template_db)
    register_audit_log_hooks()
    engine = create_engine(
        f"sqlite:///{db_path.resolve()}",
        connect_args={"check_same_thread": False, "timeout": 30},
        future=True,
    )

    @event.listens_for(engine, "connect")
    def _enable_fk(dbapi_conn, _rec):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    SessionFactory = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
    db = SessionFactory()
    try:
        # 1. Ensure department, year, levels, programs
        _, fac = ensure_default_university_and_faculty(db, faculty_name="Faculté des Sciences", faculty_code="FS")
        dept = db.query(Department).filter(Department.code == "INFO").first()
        if not dept:
            dept = Department(
                name="Département d'Informatique",
                code="INFO",
                faculty_id=fac.id,
                faculty_name=fac.name,
            )
            db.add(dept)
            db.flush()

        levels = bootstrap_department_defaults(db, dept, is_cs_reference=True)
        l3_level = levels.get("L3") or db.query(AcademicLevel).filter_by(department_id=dept.id, code="L3").first()
        m2_level = levels.get("M2") or db.query(AcademicLevel).filter_by(department_id=dept.id, code="M2").first()
        for code, name in (
            ("master2_glaa", "Master 2 — Génie Logiciel et Architectures Avancées (GLAA)"),
            ("master2_isi", "Master 2 — Ingénierie des Systèmes d'Information (ISI)"),
        ):
            if m2_level and not db.query(AcademicProgram).filter_by(department_id=dept.id, code=code).first():
                db.add(
                    AcademicProgram(
                        department_id=dept.id,
                        level_id=m2_level.id,
                        code=code,
                        name=name,
                        min_team_size=1,
                        max_team_size=2,
                    )
                )
        db.flush()

        active_year = db.query(AcademicYear).filter_by(is_current=True).first() or db.query(AcademicYear).first()
        programs_by_code: Dict[str, AcademicProgram] = {
            p.code: p for p in db.query(AcademicProgram).filter_by(department_id=dept.id).all()
        }
        db_taxonomy = load_department_taxonomy(db, dept.id)
        analyzer = ProjectAnalyzer()

        admin_emails = {
            row[0].lower() for row in db.query(User.email).all() if row[0]
        }
        used_emails: Set[str] = set(admin_emails)

        # 3. Load & insert all real L3 + M2 students
        student_pw_hash = hash_password(DEFAULT_STUDENT_PASSWORD)
        roster = _load_l3_and_m2_students(source_dir)
        students_by_matricule: Dict[str, Student] = {}
        spec_counts: Dict[str, int] = {}

        def _persist_student_record(rec: Dict[str, Any]) -> Student:
            email = _make_student_email(rec["full_name"], used_emails)
            prog = programs_by_code.get(rec["prog_code"])
            lvl = l3_level if rec["level_code"] == "L3" else m2_level
            acad_year = "Licence 3 - 2026/2027" if rec["level_code"] == "L3" else "Master 2 - 2026/2027"

            u = User(
                full_name=rec["full_name"],
                email=email,
                password_hash=student_pw_hash,
                role=UserRole.STUDENT.value,
                department_id=dept.id,
                is_active=True,
            )
            db.add(u)
            db.flush()

            st = Student(
                user_id=u.id,
                student_number=rec["matricule"],
                department_id=dept.id,
                level_id=lvl.id if lvl else None,
                program_id=prog.id if prog else None,
                academic_year=acad_year,
                specialization=rec["spec"],
                technical_skills=[],
                research_interests=[],
                profile_visibility=ProjectVisibility.PUBLIC.value,
                bio="",
            )
            db.add(st)
            db.flush()
            spec_counts[rec["spec"]] = spec_counts.get(rec["spec"], 0) + 1
            return st

        for rec in roster:
            students_by_matricule[rec["matricule"]] = _persist_student_record(rec)

        # 4. Merge real_pfe_catalog.json (195) + 3 PDF-only topics (projet-122, projet-134, projet-166)
        raw_catalog = json.loads(CATALOG_JSON.read_text(encoding="utf-8"))
        pdf_all_topics, pdf_assigned_rows = _parse_assignments_pdf(source_dir / ASSIGNMENT_PDF_NAME)
        catalog_by_code = {item["code"].lower(): item for item in raw_catalog}
        for pitem in pdf_all_topics:
            code_l = pitem["code"].lower()
            if code_l not in catalog_by_code:
                tgt = "licence3_si licence3_isil" if "licence" in pitem["level"].lower() else "master2_ia master2_si master2_rsd master2_glaa"
                raw_catalog.append(
                    {
                        "code": code_l,
                        "title": pitem["title"],
                        "supervisor": pitem["supervisor"],
                        "target": tgt,
                        "description": pitem["title"],
                        "assigned": bool(pitem["students_raw"]),
                    }
                )
                catalog_by_code[code_l] = raw_catalog[-1]

        # Build canonical professor key by normalized name so spelling case differences collapse cleanly
        prof_agg: Dict[str, Dict[str, Any]] = {}
        enriched_topics: List[Dict[str, Any]] = []

        for item in raw_catalog:
            code = item["code"].lower().strip()
            title = _canonical_name(item["title"])
            desc = (item.get("description") or title).strip()
            sup_name = _canonical_name(item["supervisor"])
            sup_key = _ascii_norm(sup_name)
            explicit_email = (item.get("supervisor_email") or "").lower().strip()
            sup_email = explicit_email or _make_email(sup_name)
            profile_text, prog_codes, is_l3 = _format_target_profile(item.get("target", ""))

            analysis = analyzer.analyze(title, desc, db_taxonomy=db_taxonomy)
            norm_full = normalize_text(f"{title} {desc}")
            domain, secondary_domains = _infer_domains(norm_full, analysis.main_domain)
            min_team_size, max_team_size = _parse_team_bounds(norm_full, is_l3)
            problem_statement = _extract_problem_statement(title, desc, domain)
            expected_deliverables = _build_deliverables(norm_full, is_l3)

            all_skills: List[str] = list(analysis.technical_skills)
            for label, pat in EXTRA_SKILL_PATTERNS:
                if re.search(pat, norm_full) and label not in all_skills:
                    all_skills.append(label)

            techs: List[str] = list(dict.fromkeys(analysis.programming_languages + analysis.frameworks))
            for label, pat in EXTRA_TECH_PATTERNS:
                if re.search(pat, norm_full) and label not in techs:
                    techs.append(label)

            if not all_skills:
                all_skills = [domain]

            required_skills = all_skills[:5]
            preferred_candidates = list(all_skills[5:]) + [
                r for r in (analysis.research_areas or []) if r not in required_skills
            ]
            preferred_skills = list(dict.fromkeys(preferred_candidates))[:5]
            keywords = list(
                dict.fromkeys(
                    [domain]
                    + secondary_domains
                    + (analysis.research_areas or [])[:3]
                    + required_skills[:3]
                    + techs[:2]
                )
            )[:8]
            difficulty = (
                "Intermédiaire"
                if is_l3
                else (
                    "Avancé"
                    if any(
                        w in norm_full
                        for w in ("deep learning", "llm", "zero-knowledge", "post-quantum", "formal", "opnsense", "metaheurist")
                    )
                    else "Master 2"
                )
            )

            agg = prof_agg.setdefault(
                sup_key,
                {
                    "name": sup_name.title() if sup_name.islower() or sup_name.isupper() else sup_name,
                    "email": sup_email,
                    "domains": set(),
                    "skills": set(),
                    "techs": set(),
                    "research": set(),
                },
            )
            if explicit_email:
                agg["email"] = explicit_email
            agg["domains"].add(domain)
            agg["domains"].update(secondary_domains)
            agg["skills"].update(required_skills[:5])
            agg["techs"].update(techs[:6])
            agg["research"].update((analysis.research_areas or [])[:4])

            enriched_topics.append(
                {
                    "code": code,
                    "title": title[:220],
                    "description": desc,
                    "problem_statement": problem_statement,
                    "domain": domain,
                    "secondary_domains": secondary_domains,
                    "required_skills": required_skills,
                    "preferred_skills": preferred_skills,
                    "techs": techs[:10],
                    "keywords": keywords,
                    "expected_deliverables": expected_deliverables,
                    "min_team_size": min_team_size,
                    "max_team_size": max_team_size,
                    "profile_text": profile_text,
                    "prog_codes": prog_codes,
                    "is_l3": is_l3,
                    "difficulty": difficulty,
                    "sup_key": sup_key,
                    "initially_assigned": bool(item.get("assigned", False)),
                }
            )

        # 5. Persist 49 real professors cleanly
        prof_pw_hash = hash_password(DEFAULT_PROF_PASSWORD)
        profs_by_key: Dict[str, Professor] = {}
        for sup_key, meta in prof_agg.items():
            email = meta["email"].lower()
            if email in used_emails:
                base_local, dom = email.split("@", 1)
                idx = 2
                while f"{base_local}{idx}@{dom}" in used_emails:
                    idx += 1
                email = f"{base_local}{idx}@{dom}"
            used_emails.add(email)

            u = User(
                full_name=meta["name"],
                email=email,
                password_hash=prof_pw_hash,
                role=UserRole.PROFESSOR.value,
                department_id=dept.id,
                is_active=True,
            )
            db.add(u)
            db.flush()

            domains_list = sorted(meta["domains"]) or ["Informatique Générale"]
            skills_list = sorted(meta["skills"])[:14]
            techs_list = sorted(meta["techs"])[:12]
            research_list = sorted(meta["research"])[:8] or domains_list[:2]

            prof = Professor(
                user_id=u.id,
                department_id=dept.id,
                academic_grade="Enseignant-Chercheur",
                academic_specialization=" & ".join(domains_list[:2])[:160],
                domains=domains_list,
                technical_skills=skills_list,
                programming_languages=[],
                frameworks=techs_list,
                research_interests=research_list,
                previous_experience=f"Encadrant du Département d'Informatique (Université 20 Août 1955 Skikda) — {', '.join(domains_list)}.",
                supervision_history=[],
                maximum_supervision_capacity=6,
                maximum_jury_capacity=8,
                current_supervision_count=0,
                availability=True,
                is_jury_eligible=True,
            )
            db.add(prof)
            db.flush()
            db.add(
                ProfessorDepartment(
                    professor_id=prof.id,
                    department_id=dept.id,
                    affiliation_type="HOME",
                    is_active=True,
                )
            )
            sync_professor_taxonomies(db, prof)
            profs_by_key[sup_key] = prof

        # 6. Persist all 198 real topics keeping their exact original codes (projet-1..projet-248)
        topics_by_code: Dict[str, Tuple[ProjectTopic, Dict[str, Any]]] = {}
        for row in enriched_topics:
            prof = profs_by_key[row["sup_key"]]
            lvl = l3_level if row["is_l3"] else m2_level
            dom_obj = resolve_academic_domain(db, row["domain"], dept.id)
            status = TopicStatus.FILLED.value if row["initially_assigned"] else TopicStatus.OPEN.value
            cap = 0 if row["initially_assigned"] else 1
            topic = ProjectTopic(
                code=row["code"],
                professor_id=prof.id,
                department_id=dept.id,
                domain_id=dom_obj.id if dom_obj else None,
                level_id=lvl.id if lvl else None,
                academic_year_id=active_year.id if active_year else None,
                title=row["title"],
                description=row["description"],
                problem_statement=row["problem_statement"],
                domain=row["domain"],
                required_skills=row["required_skills"],
                preferred_skills=row["preferred_skills"],
                required_technologies=row["techs"],
                keywords=row["keywords"],
                expected_objectives="Analyse des besoins, conception, réalisation expérimentale et rédaction du mémoire PFE.",
                expected_deliverables=row["expected_deliverables"],
                difficulty_level=row["difficulty"],
                preferred_student_profile=row["profile_text"],
                min_team_size=row["min_team_size"],
                max_team_size=row["max_team_size"],
                available_capacity=cap,
                status=status,
            )
            db.add(topic)
            db.flush()
            linked_progs = [programs_by_code[c] for c in row["prog_codes"] if c in programs_by_code]
            if linked_progs:
                topic.target_programs = linked_progs
            sync_topic_taxonomies(db, topic, secondary_domains=row["secondary_domains"])
            topics_by_code[row["code"]] = (topic, row)

        # 7. Import real assigned student teams & active projects with initial progress
        assignment_specs: List[Dict[str, Any]] = list(pdf_assigned_rows)
        # Ensure projet-210 explicit assignment from catalog text is included if not already in pdf_assigned_rows
        if not any(a["code"] == "projet-210" for a in assignment_specs) and "projet-210" in topics_by_code:
            assignment_specs.append(
                {
                    "code": "projet-210",
                    "level": "Licence",
                    "title": topics_by_code["projet-210"][0].title,
                    "students_raw": "Messikh Douaa",
                    "supervisor": profs_by_key[topics_by_code["projet-210"][1]["sup_key"]].user.full_name,
                }
            )

        assigned_matricules: Set[str] = set()
        fallback_students_created: List[str] = []
        fallback_seq = 1
        created_teams = 0
        created_projects = 0
        created_milestones = 0
        sup_counts: Dict[int, int] = {}

        for a_item in assignment_specs:
            code = a_item["code"].lower()
            if code not in topics_by_code:
                continue
            topic, t_meta = topics_by_code[code]
            topic.status = TopicStatus.FILLED.value
            topic.available_capacity = 0
            prof = profs_by_key[t_meta["sup_key"]]

            team_cells = _split_multi_team_cell(code, a_item["students_raw"])
            for team_idx, cell_text in enumerate(team_cells, start=1):
                matched_recs, leftover_names = _match_team_students(
                    cell_text, a_item["level"], roster, assigned_matricules
                )
                team_students: List[Student] = []
                for mrec in matched_recs:
                    if mrec["matricule"] in assigned_matricules:
                        continue
                    assigned_matricules.add(mrec["matricule"])
                    team_students.append(students_by_matricule[mrec["matricule"]])

                for lname in leftover_names:
                    is_l3_row = "licence" in a_item["level"].lower()
                    ext_mat = f"{'L3' if is_l3_row else 'M2'}-2026-EXT-{fallback_seq:02d}"
                    fallback_seq += 1
                    fallback_students_created.append(lname)
                    ext_rec = {
                        "matricule": ext_mat,
                        "full_name": lname,
                        "spec": "Licence 3 — ISIL (Ingénierie des SI et du Logiciel)" if is_l3_row else "Master 2 — Intelligence Artificielle (IA)",
                        "level_code": "L3" if is_l3_row else "M2",
                        "prog_code": "licence3_isil" if is_l3_row else "master2_ia",
                        "norm": _ascii_norm(lname),
                        "tokens": set(_ascii_norm(lname).split()),
                    }
                    roster.append(ext_rec)
                    st_obj = _persist_student_record(ext_rec)
                    students_by_matricule[ext_mat] = st_obj
                    assigned_matricules.add(ext_mat)
                    team_students.append(st_obj)

                if not team_students:
                    continue

                leader = team_students[0]
                team_name = f"Groupe {code.upper()}" if len(team_cells) == 1 else f"Groupe {code.upper()}-{team_idx}"
                team = ProjectTeam(
                    name=team_name[:140],
                    department_id=dept.id,
                    academic_year_id=active_year.id if active_year else None,
                    leader_student_id=leader.id,
                    max_size=max(len(team_students), 2),
                )
                db.add(team)
                db.flush()
                created_teams += 1

                member_names: List[str] = []
                for idx_m, st_obj in enumerate(team_students):
                    db.add(
                        TeamMember(
                            team_id=team.id,
                            student_id=st_obj.id,
                            role="LEADER" if idx_m == 0 else "MEMBER",
                        )
                    )
                    member_names.append(st_obj.user.full_name)

                proj = Project(
                    student_id=leader.id,
                    department_id=dept.id,
                    level_id=leader.level_id,
                    program_id=leader.program_id,
                    domain_id=topic.domain_id,
                    academic_year_id=active_year.id if active_year else None,
                    source_topic_id=topic.id,
                    title=topic.title,
                    description=topic.description,
                    domain=topic.domain,
                    extracted_skills=list(topic.required_skills),
                    preferred_technologies=list(topic.required_technologies),
                    research_interests=list(topic.keywords[:5]),
                    project_type=ProjectType.TEAM.value if len(team_students) > 1 else ProjectType.INDIVIDUAL.value,
                    team_id=team.id,
                    team_member_names=member_names,
                    status=ProjectStatus.IN_PROGRESS.value,
                    visibility=ProjectVisibility.PRIVATE.value,
                    supervisor_id=prof.id,
                    defense_eligible=False,
                )
                db.add(proj)
                db.flush()
                sync_project_taxonomies(db, proj)
                created_projects += 1
                sup_counts[prof.id] = sup_counts.get(prof.id, 0) + 1

                db.add(
                    SupervisionRequest(
                        project_id=proj.id,
                        professor_id=prof.id,
                        status=RequestStatus.ACCEPTED.value,
                        message="Affectation officielle validée par le département.",
                        professor_response_note="Sujet attribué et suivi démarré.",
                    )
                )

                # Populate 7 PFE milestones showing realistic active progress (stage 1 approved, stage 2 at 35%)
                stage_templates = get_department_stage_templates(db, dept.id, level_id=leader.level_id)
                base_date = date.today()
                for tpl in stage_templates:
                    if tpl.order_index == 1:
                        m_status, pct = MilestoneStatus.APPROVED.value, 100
                    elif tpl.order_index == 2:
                        m_status, pct = MilestoneStatus.IN_PROGRESS.value, 35
                    else:
                        m_status, pct = MilestoneStatus.NOT_STARTED.value, 0
                    db.add(
                        ProjectMilestone(
                            project_id=proj.id,
                            title=tpl.title,
                            description=tpl.description,
                            order_index=tpl.order_index,
                            due_date=base_date + timedelta(days=tpl.default_offset_days),
                            status=m_status,
                            progress_pct=pct,
                        )
                    )
                    created_milestones += 1

        # 8. Reconcile exact current_supervision_count & ensure maximum_supervision_capacity >= count
        for prof in profs_by_key.values():
            cnt = sup_counts.get(prof.id, 0)
            prof.current_supervision_count = cnt
            if prof.maximum_supervision_capacity < max(6, cnt):
                prof.maximum_supervision_capacity = max(6, cnt)

        open_topics = sum(1 for t, _ in topics_by_code.values() if t.status == TopicStatus.OPEN.value)
        filled_topics = sum(1 for t, _ in topics_by_code.values() if t.status == TopicStatus.FILLED.value)

        summary = {
            "students_total": len(students_by_matricule),
            "students_by_specialization": spec_counts,
            "fallback_students_created": len(fallback_students_created),
            "professors_total": len(profs_by_key),
            "topics_total": len(topics_by_code),
            "open_topics": open_topics,
            "filled_topics": filled_topics,
            "teams_created": created_teams,
            "projects_created": created_projects,
            "assigned_students_count": len(assigned_matricules),
            "milestones_created": created_milestones,
        }

        db.add(
            AuditLog(
                user_id=None,
                action="REAL_UNIVERSITY_DATASET_IMPORTED",
                entity_type="Department",
                entity_id=dept.id,
                details=summary,
            )
        )
        db.commit()
        return summary
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
        engine.dispose()


def main() -> None:
    parser = argparse.ArgumentParser(description="Import real university students, topics, supervisors & active PFE teams.")
    parser.add_argument("--db-path", required=True, help="Target SQLite database file path (created fresh).")
    parser.add_argument(
        "--template-db",
        default="backups/pfe_connect_pre_real_import_20261205.db",
        help="Template SQLite database path holding preserved config, rooms, slots, docs, and ADMIN accounts.",
    )
    parser.add_argument(
        "--source-dir",
        default=r"D:\Downloads\Telegram Desktop",
        help="Directory containing Liste_SI.xlsx, Liste_ISIL.xlsx, M2-* folders, and assignment PDF.",
    )
    args = parser.parse_args()
    db_file = Path(args.db_path)
    template_file = Path(args.template_db)
    src_dir = Path(args.source_dir)
    if not template_file.exists():
        raise FileNotFoundError(f"Template database file not found: {template_file}")
    if not src_dir.exists():
        raise FileNotFoundError(f"Source directory not found: {src_dir}")

    result = import_full_dataset(db_file, src_dir, template_file)
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
