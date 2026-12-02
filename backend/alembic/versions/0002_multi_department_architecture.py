"""Data-driven multi-department architecture for Faculté des Sciences & university scaling.

Revision ID: 0002_multi_department_architecture
Revises: 0001_initial_schema
Create Date: 2026-12-02

Safely introduces:
- Organizational hierarchy: universities, faculties, academic_levels, academic_programs
- Database-managed taxonomies: academic_domains, project_categories, skills,
  research_interests, concept_bridges + normalized M:N association tables
- Department-specific configuration tables: department_matching_configs,
  department_academic_rules, project_stage_templates, evaluation_rubrics,
  evaluation_criteria, department_campaign_phases
- Scoped FKs on existing tables (departments, users, students, projects, project_topics,
  rooms, defense_slots, system_configurations, department_documents)
- Lossless CS (INFO) backfill + Faculté des Sciences 5-department provisioning
  (INFO, MATH, SM, BIO, AGRO) without touching historical audit_logs rows.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.orm import Session

from app.modules.academic_config.service import backfill_cs_department_data

revision: str = "0002_multi_department_architecture"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _table_exists(insp: sa.Inspector, name: str) -> bool:
    return name in insp.get_table_names()


def _column_exists(insp: sa.Inspector, table: str, col: str) -> bool:
    if not _table_exists(insp, table):
        return False
    return any(c["name"] == col for c in insp.get_columns(table))


def _index_exists(insp: sa.Inspector, table: str, idx_name: str) -> bool:
    if not _table_exists(insp, table):
        return False
    return any(i["name"] == idx_name for i in insp.get_indexes(table))


def _fk_exists(insp: sa.Inspector, table: str, fk_name: str) -> bool:
    if not _table_exists(insp, table):
        return False
    return any(fk.get("name") == fk_name for fk in insp.get_foreign_keys(table))


def _uq_exists(insp: sa.Inspector, table: str, uq_name: str) -> bool:
    if not _table_exists(insp, table):
        return False
    return any(u.get("name") == uq_name for u in insp.get_unique_constraints(table))


def upgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    now_iso = datetime.now(timezone.utc)

    # ------------------------------------------------------------------
    # 1. Organizational Hierarchy Tables
    # ------------------------------------------------------------------
    if not _table_exists(insp, "universities"):
        op.create_table(
            "universities",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("name", sa.String(180), nullable=False, unique=True),
            sa.Column("code", sa.String(24), nullable=False, unique=True),
            sa.Column("country_system", sa.String(60), nullable=False, server_default="LMD"),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index("ix_universities_id", "universities", ["id"])

    if not _table_exists(insp, "faculties"):
        op.create_table(
            "faculties",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("university_id", sa.Integer(), sa.ForeignKey("universities.id", ondelete="RESTRICT"), nullable=False),
            sa.Column("name", sa.String(180), nullable=False, unique=True),
            sa.Column("code", sa.String(24), nullable=False, unique=True),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index("ix_faculties_id", "faculties", ["id"])
        op.create_index("ix_faculties_university_id", "faculties", ["university_id"])

    # Ensure root University & Faculté des Sciences exist BEFORE adding FK on departments
    univ_row = bind.execute(sa.text("SELECT id FROM universities ORDER BY id LIMIT 1")).fetchone()
    if not univ_row:
        bind.execute(
            sa.text(
                "INSERT INTO universities (name, code, country_system, is_active, created_at) "
                "VALUES (:name, :code, :sys, :active, :ts)"
            ),
            {"name": "Université PFE CONNECT", "code": "UNIV-PFE", "sys": "LMD", "active": True, "ts": now_iso},
        )
        univ_row = bind.execute(sa.text("SELECT id FROM universities ORDER BY id LIMIT 1")).fetchone()
    univ_id = univ_row[0]

    fac_row = bind.execute(sa.text("SELECT id FROM faculties WHERE code = 'FS' LIMIT 1")).fetchone()
    if not fac_row:
        fac_row = bind.execute(sa.text("SELECT id FROM faculties ORDER BY id LIMIT 1")).fetchone()
    if not fac_row:
        bind.execute(
            sa.text(
                "INSERT INTO faculties (university_id, name, code, is_active, created_at) "
                "VALUES (:uid, :name, :code, :active, :ts)"
            ),
            {"uid": univ_id, "name": "Faculté des Sciences", "code": "FS", "active": True, "ts": now_iso},
        )
        fac_row = bind.execute(sa.text("SELECT id FROM faculties WHERE code = 'FS' LIMIT 1")).fetchone()
    fac_id = fac_row[0]

    # Point existing departments to Faculté des Sciences before creating FK constraint
    if _table_exists(insp, "departments"):
        bind.execute(
            sa.text(
                "UPDATE departments SET faculty_id = :fid, faculty_name = :fname "
                "WHERE faculty_id IS NULL OR faculty_id NOT IN (SELECT id FROM faculties)"
            ),
            {"fid": fac_id, "fname": "Faculté des Sciences"},
        )
        insp = sa.inspect(bind)
        need_dept_active = not _column_exists(insp, "departments", "is_active")
        need_dept_fk = not _fk_exists(insp, "departments", "fk_departments_faculty_id")
        if need_dept_active or need_dept_fk:
            with op.batch_alter_table("departments") as batch_op:
                if need_dept_active:
                    batch_op.add_column(sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()))
                if need_dept_fk:
                    batch_op.create_foreign_key(
                        "fk_departments_faculty_id",
                        "faculties",
                        ["faculty_id"],
                        ["id"],
                        ondelete="RESTRICT",
                    )

    insp = sa.inspect(bind)
    if not _table_exists(insp, "academic_levels"):
        op.create_table(
            "academic_levels",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("department_id", sa.Integer(), sa.ForeignKey("departments.id", ondelete="CASCADE"), nullable=False),
            sa.Column("code", sa.String(24), nullable=False),
            sa.Column("label", sa.String(80), nullable=False),
            sa.Column("default_evaluators_count", sa.Integer(), nullable=False, server_default="2"),
            sa.Column("display_order", sa.Integer(), nullable=False, server_default="1"),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.UniqueConstraint("department_id", "code", name="uq_academic_level_dept_code"),
            sa.CheckConstraint("default_evaluators_count >= 1", name="ck_level_eval_count_pos"),
        )
        op.create_index("ix_academic_levels_department_id", "academic_levels", ["department_id"])

    if not _table_exists(insp, "academic_programs"):
        op.create_table(
            "academic_programs",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("department_id", sa.Integer(), sa.ForeignKey("departments.id", ondelete="CASCADE"), nullable=False),
            sa.Column("level_id", sa.Integer(), sa.ForeignKey("academic_levels.id", ondelete="RESTRICT"), nullable=False),
            sa.Column("code", sa.String(48), nullable=False),
            sa.Column("name", sa.String(160), nullable=False),
            sa.Column("min_team_size", sa.Integer(), nullable=False, server_default="1"),
            sa.Column("max_team_size", sa.Integer(), nullable=False, server_default="3"),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.UniqueConstraint("department_id", "code", name="uq_academic_program_dept_code"),
            sa.CheckConstraint("min_team_size >= 1", name="ck_program_min_team_pos"),
            sa.CheckConstraint("max_team_size >= min_team_size", name="ck_program_max_ge_min"),
        )
        op.create_index("ix_academic_programs_department_id", "academic_programs", ["department_id"])
        op.create_index("ix_academic_programs_level_id", "academic_programs", ["level_id"])

    # ------------------------------------------------------------------
    # 2. Data-Driven Academic Taxonomy Tables
    # ------------------------------------------------------------------
    if not _table_exists(insp, "academic_domains"):
        op.create_table(
            "academic_domains",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("department_id", sa.Integer(), sa.ForeignKey("departments.id", ondelete="CASCADE"), nullable=True),
            sa.Column("name", sa.String(120), nullable=False),
            sa.Column("slug", sa.String(80), nullable=False),
            sa.Column("keywords", sa.JSON(), nullable=False),
            sa.Column("subdomain_rules", sa.JSON(), nullable=False),
            sa.Column("related_domains", sa.JSON(), nullable=False),
            sa.Column("is_default", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.UniqueConstraint("department_id", "name", name="uq_academic_domain_dept_name"),
        )
        op.create_index("ix_academic_domains_department_id", "academic_domains", ["department_id"])
        op.create_index("ix_academic_domains_name", "academic_domains", ["name"])
        op.create_index("ix_academic_domains_slug", "academic_domains", ["slug"])

    if not _table_exists(insp, "project_categories"):
        op.create_table(
            "project_categories",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("department_id", sa.Integer(), sa.ForeignKey("departments.id", ondelete="CASCADE"), nullable=True),
            sa.Column("domain_id", sa.Integer(), sa.ForeignKey("academic_domains.id", ondelete="SET NULL"), nullable=True),
            sa.Column("code", sa.String(48), nullable=False),
            sa.Column("name", sa.String(120), nullable=False),
            sa.Column("description", sa.Text(), nullable=False, server_default=""),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.UniqueConstraint("department_id", "code", name="uq_project_category_dept_code"),
        )
        op.create_index("ix_project_categories_department_id", "project_categories", ["department_id"])

    if not _table_exists(insp, "skills"):
        op.create_table(
            "skills",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("department_id", sa.Integer(), sa.ForeignKey("departments.id", ondelete="CASCADE"), nullable=True),
            sa.Column("name", sa.String(120), nullable=False),
            sa.Column("normalized_name", sa.String(120), nullable=False),
            sa.Column("category", sa.String(32), nullable=False, server_default="COMPETENCY"),
            sa.Column("aliases", sa.JSON(), nullable=False),
            sa.Column("patterns", sa.JSON(), nullable=False),
            sa.Column("related_domains", sa.JSON(), nullable=False),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.UniqueConstraint("department_id", "normalized_name", name="uq_skill_dept_norm"),
        )
        op.create_index("ix_skills_department_id", "skills", ["department_id"])
        op.create_index("ix_skills_normalized_name", "skills", ["normalized_name"])

    if not _table_exists(insp, "research_interests"):
        op.create_table(
            "research_interests",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("department_id", sa.Integer(), sa.ForeignKey("departments.id", ondelete="CASCADE"), nullable=True),
            sa.Column("name", sa.String(140), nullable=False),
            sa.Column("normalized_name", sa.String(140), nullable=False),
            sa.Column("aliases", sa.JSON(), nullable=False),
            sa.Column("patterns", sa.JSON(), nullable=False),
            sa.Column("related_domains", sa.JSON(), nullable=False),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.UniqueConstraint("department_id", "normalized_name", name="uq_research_interest_dept_norm"),
        )
        op.create_index("ix_research_interests_department_id", "research_interests", ["department_id"])
        op.create_index("ix_research_interests_normalized_name", "research_interests", ["normalized_name"])

    if not _table_exists(insp, "concept_bridges"):
        op.create_table(
            "concept_bridges",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("department_id", sa.Integer(), sa.ForeignKey("departments.id", ondelete="CASCADE"), nullable=True),
            sa.Column("source_term", sa.String(100), nullable=False),
            sa.Column("target_term", sa.String(100), nullable=False),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.UniqueConstraint("department_id", "source_term", "target_term", name="uq_concept_bridge_terms"),
        )
        op.create_index("ix_concept_bridges_department_id", "concept_bridges", ["department_id"])

    # ------------------------------------------------------------------
    # 3. Department-Specific Configuration Tables
    # ------------------------------------------------------------------
    if not _table_exists(insp, "department_matching_configs"):
        op.create_table(
            "department_matching_configs",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("department_id", sa.Integer(), sa.ForeignKey("departments.id", ondelete="CASCADE"), nullable=False, unique=True),
            sa.Column("weight_skills", sa.Float(), nullable=False, server_default="0.45"),
            sa.Column("weight_semantic", sa.Float(), nullable=False, server_default="0.25"),
            sa.Column("weight_domain", sa.Float(), nullable=False, server_default="0.20"),
            sa.Column("weight_research", sa.Float(), nullable=False, server_default="0.10"),
            sa.Column("topic_weight_skills", sa.Float(), nullable=False, server_default="0.38"),
            sa.Column("topic_weight_semantic", sa.Float(), nullable=False, server_default="0.32"),
            sa.Column("topic_weight_domain", sa.Float(), nullable=False, server_default="0.20"),
            sa.Column("topic_weight_research", sa.Float(), nullable=False, server_default="0.10"),
            sa.Column("allow_cross_department_supervisors", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("cross_department_penalty", sa.Float(), nullable=False, server_default="0.15"),
            sa.Column("default_domain_name", sa.String(120), nullable=False, server_default="Général"),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.CheckConstraint("weight_skills >= 0.0 AND weight_skills <= 1.0", name="ck_dmc_w_skills"),
            sa.CheckConstraint("weight_semantic >= 0.0 AND weight_semantic <= 1.0", name="ck_dmc_w_semantic"),
            sa.CheckConstraint("weight_domain >= 0.0 AND weight_domain <= 1.0", name="ck_dmc_w_domain"),
            sa.CheckConstraint("weight_research >= 0.0 AND weight_research <= 1.0", name="ck_dmc_w_research"),
            sa.CheckConstraint("topic_weight_skills >= 0.0 AND topic_weight_skills <= 1.0", name="ck_dmc_tw_skills"),
            sa.CheckConstraint("topic_weight_semantic >= 0.0 AND topic_weight_semantic <= 1.0", name="ck_dmc_tw_semantic"),
            sa.CheckConstraint("topic_weight_domain >= 0.0 AND topic_weight_domain <= 1.0", name="ck_dmc_tw_domain"),
            sa.CheckConstraint("topic_weight_research >= 0.0 AND topic_weight_research <= 1.0", name="ck_dmc_tw_research"),
            sa.CheckConstraint("cross_department_penalty >= 0.0 AND cross_department_penalty <= 1.0", name="ck_dmc_cross_pen"),
        )

    if not _table_exists(insp, "department_academic_rules"):
        op.create_table(
            "department_academic_rules",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("department_id", sa.Integer(), sa.ForeignKey("departments.id", ondelete="CASCADE"), nullable=False, unique=True),
            sa.Column("academic_year_label", sa.String(40), nullable=False, server_default="2026/2027"),
            sa.Column("team_cohort_policy", sa.String(32), nullable=False, server_default="SAME_PROGRAM"),
            sa.Column("min_team_size", sa.Integer(), nullable=False, server_default="1"),
            sa.Column("max_team_size", sa.Integer(), nullable=False, server_default="3"),
            sa.Column("allow_external_co_supervisor", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("president_eligible_grades", sa.JSON(), nullable=False),
            sa.Column("jury_required_roles", sa.JSON(), nullable=False),
            sa.Column("enforce_department_jury_match", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("default_professor_supervision_capacity", sa.Integer(), nullable=False, server_default="4"),
            sa.Column("default_professor_jury_capacity", sa.Integer(), nullable=False, server_default="5"),
            sa.Column("allowed_deliverable_types", sa.JSON(), nullable=False),
            sa.Column("allowed_file_extensions", sa.JSON(), nullable=False),
            sa.Column("grading_scale_max", sa.Float(), nullable=False, server_default="20.0"),
            sa.Column("mention_thresholds", sa.JSON(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.CheckConstraint("min_team_size >= 1", name="ck_dar_min_team"),
            sa.CheckConstraint("max_team_size >= min_team_size", name="ck_dar_max_team"),
            sa.CheckConstraint("default_professor_supervision_capacity >= 0", name="ck_dar_prof_sup_cap"),
            sa.CheckConstraint("default_professor_jury_capacity >= 0", name="ck_dar_prof_jury_cap"),
            sa.CheckConstraint("grading_scale_max > 0.0", name="ck_dar_grade_max"),
        )

    if not _table_exists(insp, "project_stage_templates"):
        op.create_table(
            "project_stage_templates",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("department_id", sa.Integer(), sa.ForeignKey("departments.id", ondelete="CASCADE"), nullable=False),
            sa.Column("level_id", sa.Integer(), sa.ForeignKey("academic_levels.id", ondelete="CASCADE"), nullable=True),
            sa.Column("order_index", sa.Integer(), nullable=False),
            sa.Column("code", sa.String(48), nullable=False),
            sa.Column("title", sa.String(160), nullable=False),
            sa.Column("description", sa.Text(), nullable=False, server_default=""),
            sa.Column("default_offset_days", sa.Integer(), nullable=False, server_default="30"),
            sa.Column("is_required", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.UniqueConstraint("department_id", "level_id", "order_index", name="uq_stage_tpl_dept_level_order"),
            sa.CheckConstraint("order_index >= 1", name="ck_stage_order_pos"),
        )
        op.create_index("ix_project_stage_templates_department_id", "project_stage_templates", ["department_id"])

    if not _table_exists(insp, "evaluation_rubrics"):
        op.create_table(
            "evaluation_rubrics",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("department_id", sa.Integer(), sa.ForeignKey("departments.id", ondelete="CASCADE"), nullable=False),
            sa.Column("level_id", sa.Integer(), sa.ForeignKey("academic_levels.id", ondelete="CASCADE"), nullable=True),
            sa.Column("name", sa.String(120), nullable=False),
            sa.Column("max_score", sa.Float(), nullable=False, server_default="20.0"),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.UniqueConstraint("department_id", "level_id", "name", name="uq_eval_rubric_dept_level_name"),
            sa.CheckConstraint("max_score > 0.0", name="ck_eval_rubric_max_pos"),
        )
        op.create_index("ix_evaluation_rubrics_department_id", "evaluation_rubrics", ["department_id"])

    if not _table_exists(insp, "evaluation_criteria"):
        op.create_table(
            "evaluation_criteria",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("rubric_id", sa.Integer(), sa.ForeignKey("evaluation_rubrics.id", ondelete="CASCADE"), nullable=False),
            sa.Column("code", sa.String(60), nullable=False),
            sa.Column("label", sa.String(160), nullable=False),
            sa.Column("weight", sa.Float(), nullable=False),
            sa.Column("order_index", sa.Integer(), nullable=False, server_default="1"),
            sa.UniqueConstraint("rubric_id", "code", name="uq_eval_criterion_rubric_code"),
            sa.CheckConstraint("weight >= 0.0 AND weight <= 100.0", name="ck_eval_criterion_weight"),
        )
        op.create_index("ix_evaluation_criteria_rubric_id", "evaluation_criteria", ["rubric_id"])

    if not _table_exists(insp, "department_campaign_phases"):
        op.create_table(
            "department_campaign_phases",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("department_id", sa.Integer(), sa.ForeignKey("departments.id", ondelete="CASCADE"), nullable=False),
            sa.Column("level_id", sa.Integer(), sa.ForeignKey("academic_levels.id", ondelete="CASCADE"), nullable=True),
            sa.Column("phase_key", sa.String(60), nullable=False),
            sa.Column("label", sa.String(160), nullable=False),
            sa.Column("start_date", sa.Date(), nullable=True),
            sa.Column("end_date", sa.Date(), nullable=True),
            sa.Column("strict_mode", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("order_index", sa.Integer(), nullable=False, server_default="1"),
            sa.UniqueConstraint("department_id", "level_id", "phase_key", name="uq_campaign_dept_level_phase"),
        )
        op.create_index("ix_department_campaign_phases_department_id", "department_campaign_phases", ["department_id"])

    # ------------------------------------------------------------------
    # 4. Many-to-Many Association Tables
    # ------------------------------------------------------------------
    m2m_specs = [
        ("student_skills", "student_id", "students.id", "skill_id", "skills.id"),
        ("professor_skills", "professor_id", "professors.id", "skill_id", "skills.id"),
        ("project_skills", "project_id", "projects.id", "skill_id", "skills.id"),
        ("project_topic_skills", "topic_id", "project_topics.id", "skill_id", "skills.id"),
        ("student_research_interests", "student_id", "students.id", "research_interest_id", "research_interests.id"),
        ("professor_research_interests", "professor_id", "professors.id", "research_interest_id", "research_interests.id"),
        ("project_research_interests", "project_id", "projects.id", "research_interest_id", "research_interests.id"),
        ("project_topic_research_interests", "topic_id", "project_topics.id", "research_interest_id", "research_interests.id"),
        ("professor_academic_domains", "professor_id", "professors.id", "domain_id", "academic_domains.id"),
        ("project_topic_programs", "topic_id", "project_topics.id", "program_id", "academic_programs.id"),
    ]
    for tbl, c1, ref1, c2, ref2 in m2m_specs:
        if not _table_exists(insp, tbl):
            op.create_table(
                tbl,
                sa.Column(c1, sa.Integer(), sa.ForeignKey(ref1, ondelete="CASCADE"), primary_key=True),
                sa.Column(c2, sa.Integer(), sa.ForeignKey(ref2, ondelete="CASCADE"), primary_key=True),
            )

    # ------------------------------------------------------------------
    # 5. Extend Existing Tables Safely (batch_alter_table for SQLite/PG)
    # ------------------------------------------------------------------
    insp = sa.inspect(bind)
    if _table_exists(insp, "users"):
        need_u_dept = not _column_exists(insp, "users", "department_id")
        need_u_super = not _column_exists(insp, "users", "is_super_admin")
        if need_u_dept or need_u_super:
            with op.batch_alter_table("users") as batch_op:
                if need_u_dept:
                    batch_op.add_column(sa.Column("department_id", sa.Integer(), nullable=True))
                    batch_op.create_foreign_key("fk_users_department_id", "departments", ["department_id"], ["id"], ondelete="SET NULL")
                    batch_op.create_index("ix_users_department_id", ["department_id"])
                if need_u_super:
                    batch_op.add_column(sa.Column("is_super_admin", sa.Boolean(), nullable=False, server_default=sa.false()))

    if _table_exists(insp, "students"):
        need_s_lvl = not _column_exists(insp, "students", "level_id")
        need_s_prog = not _column_exists(insp, "students", "program_id")
        if need_s_lvl or need_s_prog:
            with op.batch_alter_table("students") as batch_op:
                if need_s_lvl:
                    batch_op.add_column(sa.Column("level_id", sa.Integer(), nullable=True))
                    batch_op.create_foreign_key("fk_students_level_id", "academic_levels", ["level_id"], ["id"], ondelete="SET NULL")
                    batch_op.create_index("ix_students_level_id", ["level_id"])
                if need_s_prog:
                    batch_op.add_column(sa.Column("program_id", sa.Integer(), nullable=True))
                    batch_op.create_foreign_key("fk_students_program_id", "academic_programs", ["program_id"], ["id"], ondelete="SET NULL")
                    batch_op.create_index("ix_students_program_id", ["program_id"])

    if _table_exists(insp, "projects"):
        cols = [
            ("department_id", "departments", "fk_projects_department_id", "RESTRICT"),
            ("level_id", "academic_levels", "fk_projects_level_id", "SET NULL"),
            ("program_id", "academic_programs", "fk_projects_program_id", "SET NULL"),
            ("domain_id", "academic_domains", "fk_projects_domain_id", "SET NULL"),
            ("category_id", "project_categories", "fk_projects_category_id", "SET NULL"),
        ]
        missing = [c for c in cols if not _column_exists(insp, "projects", c[0])]
        if missing:
            with op.batch_alter_table("projects") as batch_op:
                for col_name, ref_tbl, fk_name, ondel in missing:
                    batch_op.add_column(sa.Column(col_name, sa.Integer(), nullable=True))
                    batch_op.create_foreign_key(fk_name, ref_tbl, [col_name], ["id"], ondelete=ondel)
                    batch_op.create_index(f"ix_projects_{col_name}", [col_name])

    if _table_exists(insp, "project_topics"):
        cols = [
            ("department_id", "departments", "fk_project_topics_department_id", "RESTRICT"),
            ("domain_id", "academic_domains", "fk_project_topics_domain_id", "SET NULL"),
            ("category_id", "project_categories", "fk_project_topics_category_id", "SET NULL"),
        ]
        missing = [c for c in cols if not _column_exists(insp, "project_topics", c[0])]
        if missing:
            with op.batch_alter_table("project_topics") as batch_op:
                for col_name, ref_tbl, fk_name, ondel in missing:
                    batch_op.add_column(sa.Column(col_name, sa.Integer(), nullable=True))
                    batch_op.create_foreign_key(fk_name, ref_tbl, [col_name], ["id"], ondelete=ondel)
                    batch_op.create_index(f"ix_project_topics_{col_name}", [col_name])

    if _table_exists(insp, "rooms"):
        need_r_fac = not _column_exists(insp, "rooms", "faculty_id")
        need_r_dept = not _column_exists(insp, "rooms", "department_id")
        if need_r_fac or need_r_dept:
            with op.batch_alter_table("rooms") as batch_op:
                if need_r_fac:
                    batch_op.add_column(sa.Column("faculty_id", sa.Integer(), nullable=True))
                    batch_op.create_foreign_key("fk_rooms_faculty_id", "faculties", ["faculty_id"], ["id"], ondelete="SET NULL")
                    batch_op.create_index("ix_rooms_faculty_id", ["faculty_id"])
                if need_r_dept:
                    batch_op.add_column(sa.Column("department_id", sa.Integer(), nullable=True))
                    batch_op.create_foreign_key("fk_rooms_department_id", "departments", ["department_id"], ["id"], ondelete="SET NULL")
                    batch_op.create_index("ix_rooms_department_id", ["department_id"])

    if _table_exists(insp, "defense_slots"):
        need_ds_fac = not _column_exists(insp, "defense_slots", "faculty_id")
        need_ds_dept = not _column_exists(insp, "defense_slots", "department_id")
        has_old_uq = _uq_exists(insp, "defense_slots", "uq_defense_slot_datetime")
        has_new_uq = _uq_exists(insp, "defense_slots", "uq_defense_slot_dept_datetime")
        if need_ds_fac or need_ds_dept or has_old_uq or not has_new_uq:
            with op.batch_alter_table("defense_slots") as batch_op:
                if has_old_uq:
                    batch_op.drop_constraint("uq_defense_slot_datetime", type_="unique")
                if need_ds_fac:
                    batch_op.add_column(sa.Column("faculty_id", sa.Integer(), nullable=True))
                    batch_op.create_foreign_key("fk_defense_slots_faculty_id", "faculties", ["faculty_id"], ["id"], ondelete="SET NULL")
                    batch_op.create_index("ix_defense_slots_faculty_id", ["faculty_id"])
                if need_ds_dept:
                    batch_op.add_column(sa.Column("department_id", sa.Integer(), nullable=True))
                    batch_op.create_foreign_key("fk_defense_slots_department_id", "departments", ["department_id"], ["id"], ondelete="SET NULL")
                    batch_op.create_index("ix_defense_slots_department_id", ["department_id"])
                if not has_new_uq:
                    batch_op.create_unique_constraint(
                        "uq_defense_slot_dept_datetime", ["department_id", "date", "start_time", "end_time"]
                    )

    if _table_exists(insp, "system_configurations"):
        need_sc_dept = not _column_exists(insp, "system_configurations", "department_id")
        need_sc_lvl = not _column_exists(insp, "system_configurations", "level_id")
        has_new_uq = _uq_exists(insp, "system_configurations", "uq_syscfg_dept_level_key")
        key_idx = next((i for i in insp.get_indexes("system_configurations") if i["name"] == "ix_system_configurations_key"), None)
        if need_sc_dept or need_sc_lvl or not has_new_uq or (key_idx and key_idx.get("unique")):
            with op.batch_alter_table("system_configurations") as batch_op:
                if key_idx and key_idx.get("unique"):
                    batch_op.drop_index("ix_system_configurations_key")
                if need_sc_dept:
                    batch_op.add_column(sa.Column("department_id", sa.Integer(), nullable=True))
                    batch_op.create_foreign_key("fk_syscfg_department_id", "departments", ["department_id"], ["id"], ondelete="CASCADE")
                    batch_op.create_index("ix_system_configurations_department_id", ["department_id"])
                if need_sc_lvl:
                    batch_op.add_column(sa.Column("level_id", sa.Integer(), nullable=True))
                    batch_op.create_foreign_key("fk_syscfg_level_id", "academic_levels", ["level_id"], ["id"], ondelete="CASCADE")
                    batch_op.create_index("ix_system_configurations_level_id", ["level_id"])
                if key_idx and key_idx.get("unique"):
                    batch_op.create_index("ix_system_configurations_key", ["key"], unique=False)
                if not has_new_uq:
                    batch_op.create_unique_constraint(
                        "uq_syscfg_dept_level_key", ["department_id", "level_id", "key"]
                    )

    if _table_exists(insp, "department_documents"):
        if not _column_exists(insp, "department_documents", "department_id"):
            with op.batch_alter_table("department_documents") as batch_op:
                batch_op.add_column(sa.Column("department_id", sa.Integer(), nullable=True))
                batch_op.create_foreign_key(
                    "fk_department_documents_department_id", "departments", ["department_id"], ["id"], ondelete="CASCADE"
                )
                batch_op.create_index("ix_department_documents_department_id", ["department_id"])

    # ------------------------------------------------------------------
    # 6. Lossless CS Backfill + Faculté des Sciences 5-Department Setup
    # ------------------------------------------------------------------
    orm_session = Session(bind=bind)
    try:
        backfill_cs_department_data(orm_session, include_science_departments=True)
    finally:
        orm_session.close()


def downgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)

    # 1. Remove added columns/FKs on existing tables (preserving all existing CS rows)
    if _table_exists(insp, "department_documents") and _column_exists(insp, "department_documents", "department_id"):
        with op.batch_alter_table("department_documents") as batch_op:
            if _index_exists(insp, "department_documents", "ix_department_documents_department_id"):
                batch_op.drop_index("ix_department_documents_department_id")
            if _fk_exists(insp, "department_documents", "fk_department_documents_department_id"):
                batch_op.drop_constraint("fk_department_documents_department_id", type_="foreignkey")
            batch_op.drop_column("department_id")

    if _table_exists(insp, "system_configurations"):
        has_dept = _column_exists(insp, "system_configurations", "department_id")
        has_lvl = _column_exists(insp, "system_configurations", "level_id")
        has_new_uq = _uq_exists(insp, "system_configurations", "uq_syscfg_dept_level_key")
        if has_dept or has_lvl or has_new_uq:
            # Keep only first row per key before restoring unique index on key
            bind.execute(
                sa.text(
                    "DELETE FROM system_configurations WHERE id NOT IN ("
                    "SELECT MIN(id) FROM system_configurations GROUP BY key)"
                )
            )
            with op.batch_alter_table("system_configurations") as batch_op:
                if has_new_uq:
                    batch_op.drop_constraint("uq_syscfg_dept_level_key", type_="unique")
                if _index_exists(insp, "system_configurations", "ix_system_configurations_key"):
                    batch_op.drop_index("ix_system_configurations_key")
                if _index_exists(insp, "system_configurations", "ix_system_configurations_department_id"):
                    batch_op.drop_index("ix_system_configurations_department_id")
                if _index_exists(insp, "system_configurations", "ix_system_configurations_level_id"):
                    batch_op.drop_index("ix_system_configurations_level_id")
                if _fk_exists(insp, "system_configurations", "fk_syscfg_department_id"):
                    batch_op.drop_constraint("fk_syscfg_department_id", type_="foreignkey")
                if _fk_exists(insp, "system_configurations", "fk_syscfg_level_id"):
                    batch_op.drop_constraint("fk_syscfg_level_id", type_="foreignkey")
                if has_dept:
                    batch_op.drop_column("department_id")
                if has_lvl:
                    batch_op.drop_column("level_id")
                batch_op.create_index("ix_system_configurations_key", ["key"], unique=True)

    if _table_exists(insp, "defense_slots"):
        has_fac = _column_exists(insp, "defense_slots", "faculty_id")
        has_dept = _column_exists(insp, "defense_slots", "department_id")
        has_new_uq = _uq_exists(insp, "defense_slots", "uq_defense_slot_dept_datetime")
        if has_fac or has_dept or has_new_uq:
            with op.batch_alter_table("defense_slots") as batch_op:
                if has_new_uq:
                    batch_op.drop_constraint("uq_defense_slot_dept_datetime", type_="unique")
                if _index_exists(insp, "defense_slots", "ix_defense_slots_faculty_id"):
                    batch_op.drop_index("ix_defense_slots_faculty_id")
                if _index_exists(insp, "defense_slots", "ix_defense_slots_department_id"):
                    batch_op.drop_index("ix_defense_slots_department_id")
                if _fk_exists(insp, "defense_slots", "fk_defense_slots_faculty_id"):
                    batch_op.drop_constraint("fk_defense_slots_faculty_id", type_="foreignkey")
                if _fk_exists(insp, "defense_slots", "fk_defense_slots_department_id"):
                    batch_op.drop_constraint("fk_defense_slots_department_id", type_="foreignkey")
                if has_fac:
                    batch_op.drop_column("faculty_id")
                if has_dept:
                    batch_op.drop_column("department_id")
                batch_op.create_unique_constraint("uq_defense_slot_datetime", ["date", "start_time", "end_time"])

    if _table_exists(insp, "rooms"):
        has_fac = _column_exists(insp, "rooms", "faculty_id")
        has_dept = _column_exists(insp, "rooms", "department_id")
        if has_fac or has_dept:
            with op.batch_alter_table("rooms") as batch_op:
                if _index_exists(insp, "rooms", "ix_rooms_faculty_id"):
                    batch_op.drop_index("ix_rooms_faculty_id")
                if _index_exists(insp, "rooms", "ix_rooms_department_id"):
                    batch_op.drop_index("ix_rooms_department_id")
                if _fk_exists(insp, "rooms", "fk_rooms_faculty_id"):
                    batch_op.drop_constraint("fk_rooms_faculty_id", type_="foreignkey")
                if _fk_exists(insp, "rooms", "fk_rooms_department_id"):
                    batch_op.drop_constraint("fk_rooms_department_id", type_="foreignkey")
                if has_fac:
                    batch_op.drop_column("faculty_id")
                if has_dept:
                    batch_op.drop_column("department_id")

    if _table_exists(insp, "project_topics"):
        present = [c for c in ("department_id", "domain_id", "category_id") if _column_exists(insp, "project_topics", c)]
        if present:
            with op.batch_alter_table("project_topics") as batch_op:
                for col_name in present:
                    if _index_exists(insp, "project_topics", f"ix_project_topics_{col_name}"):
                        batch_op.drop_index(f"ix_project_topics_{col_name}")
                    if _fk_exists(insp, "project_topics", f"fk_project_topics_{col_name}"):
                        batch_op.drop_constraint(f"fk_project_topics_{col_name}", type_="foreignkey")
                    batch_op.drop_column(col_name)

    if _table_exists(insp, "projects"):
        present = [
            c for c in ("department_id", "level_id", "program_id", "domain_id", "category_id")
            if _column_exists(insp, "projects", c)
        ]
        if present:
            with op.batch_alter_table("projects") as batch_op:
                for col_name in present:
                    if _index_exists(insp, "projects", f"ix_projects_{col_name}"):
                        batch_op.drop_index(f"ix_projects_{col_name}")
                    if _fk_exists(insp, "projects", f"fk_projects_{col_name}"):
                        batch_op.drop_constraint(f"fk_projects_{col_name}", type_="foreignkey")
                    batch_op.drop_column(col_name)

    if _table_exists(insp, "students"):
        present = [c for c in ("level_id", "program_id") if _column_exists(insp, "students", c)]
        if present:
            with op.batch_alter_table("students") as batch_op:
                for col_name in present:
                    if _index_exists(insp, "students", f"ix_students_{col_name}"):
                        batch_op.drop_index(f"ix_students_{col_name}")
                    if _fk_exists(insp, "students", f"fk_students_{col_name}"):
                        batch_op.drop_constraint(f"fk_students_{col_name}", type_="foreignkey")
                    batch_op.drop_column(col_name)

    if _table_exists(insp, "users"):
        has_dept = _column_exists(insp, "users", "department_id")
        has_super = _column_exists(insp, "users", "is_super_admin")
        if has_dept or has_super:
            with op.batch_alter_table("users") as batch_op:
                if _index_exists(insp, "users", "ix_users_department_id"):
                    batch_op.drop_index("ix_users_department_id")
                if _fk_exists(insp, "users", "fk_users_department_id"):
                    batch_op.drop_constraint("fk_users_department_id", type_="foreignkey")
                if has_dept:
                    batch_op.drop_column("department_id")
                if has_super:
                    batch_op.drop_column("is_super_admin")

    # 2. Drop new M:N, config, taxonomy, program, level tables in FK-safe reverse order
    drop_order = [
        "project_topic_programs",
        "professor_academic_domains",
        "project_topic_research_interests",
        "project_research_interests",
        "professor_research_interests",
        "student_research_interests",
        "project_topic_skills",
        "project_skills",
        "professor_skills",
        "student_skills",
        "department_campaign_phases",
        "evaluation_criteria",
        "evaluation_rubrics",
        "project_stage_templates",
        "department_academic_rules",
        "department_matching_configs",
        "concept_bridges",
        "research_interests",
        "skills",
        "project_categories",
        "academic_domains",
        "academic_programs",
        "academic_levels",
    ]
    insp = sa.inspect(bind)
    for tbl in drop_order:
        if _table_exists(insp, tbl):
            op.drop_table(tbl)

    # 3. Clean up empty sibling departments created during upgrade (leave INFO and any populated dept intact)
    if _table_exists(insp, "departments"):
        bind.execute(
            sa.text(
                "DELETE FROM departments WHERE code IN ('MATH', 'SM', 'BIO', 'AGRO') "
                "AND id NOT IN (SELECT department_id FROM students) "
                "AND id NOT IN (SELECT department_id FROM professors)"
            )
        )
        insp = sa.inspect(bind)
        has_active = _column_exists(insp, "departments", "is_active")
        has_fk = _fk_exists(insp, "departments", "fk_departments_faculty_id")
        if has_active or has_fk:
            with op.batch_alter_table("departments") as batch_op:
                if has_fk:
                    batch_op.drop_constraint("fk_departments_faculty_id", type_="foreignkey")
                if has_active:
                    batch_op.drop_column("is_active")

    insp = sa.inspect(bind)
    if _table_exists(insp, "faculties"):
        op.drop_table("faculties")
    if _table_exists(insp, "universities"):
        op.drop_table("universities")
