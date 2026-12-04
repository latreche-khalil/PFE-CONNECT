"""CS-focused database cleanup, academic year cohort, multi-dept readiness & PG indexes.

Revision ID: 0006_cs_cleanup_and_expansion_ready
Revises: 001_score_constraints
Create Date: 2026-12-04
"""
from __future__ import annotations

from datetime import date, datetime, timezone

from alembic import op
import sqlalchemy as sa


revision = "0006_cs_cleanup_and_expansion_ready"
down_revision = "001_score_constraints"
branch_labels = None
depends_on = None


def _tables(bind) -> set[str]:
    return set(sa.inspect(bind).get_table_names())


def _cols(bind, table: str) -> set[str]:
    return {c["name"] for c in sa.inspect(bind).get_columns(table)}


def _indexes(bind, table: str) -> set[str]:
    return {i["name"] for i in sa.inspect(bind).get_indexes(table) if i.get("name")}


def _uniques(bind, table: str) -> set[str]:
    return {u["name"] for u in sa.inspect(bind).get_unique_constraints(table) if u.get("name")}


def _create_index_if_missing(bind, name: str, table: str, cols: list[str], *, unique: bool = False, where: str | None = None) -> None:
    if table not in _tables(bind):
        return
    if name in _indexes(bind, table):
        return
    if not set(cols).issubset(_cols(bind, table)):
        return
    if where:
        op.execute(sa.text(f'CREATE {"UNIQUE " if unique else ""}INDEX IF NOT EXISTS "{name}" ON "{table}" ({", ".join(cols)}) WHERE {where}'))
    else:
        op.create_index(name, table, cols, unique=unique)


def _drop_index_if_exists(bind, name: str, table: str) -> None:
    if table in _tables(bind) and name in _indexes(bind, table):
        op.drop_index(name, table_name=table)


def upgrade() -> None:
    bind = op.get_bind()
    tables = _tables(bind)
    now = datetime.now(timezone.utc)

    # 1. Create academic_years (cohort tracking for CS pilot + multi-year history)
    if "academic_years" not in tables:
        op.create_table(
            "academic_years",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("code", sa.String(length=24), nullable=False, unique=True),
            sa.Column("label", sa.String(length=80), nullable=False),
            sa.Column("start_date", sa.Date(), nullable=True),
            sa.Column("end_date", sa.Date(), nullable=True),
            sa.Column("is_current", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index("ix_academic_years_is_current", "academic_years", ["is_current"], unique=False)
        bind.execute(
            sa.text(
                "INSERT INTO academic_years (code, label, start_date, end_date, is_current, created_at) "
                "VALUES (:code, :label, :s, :e, :cur, :ts)"
            ),
            {
                "code": "2026/2027",
                "label": "Année Universitaire 2026/2027",
                "s": date(2026, 9, 15),
                "e": date(2027, 7, 15),
                "cur": True,
                "ts": now,
            },
        )

    # 2. Create professor_departments (multi-department affiliation readiness)
    if "professor_departments" not in tables and "professors" in tables and "departments" in tables:
        op.create_table(
            "professor_departments",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("professor_id", sa.Integer(), sa.ForeignKey("professors.id", ondelete="CASCADE"), nullable=False),
            sa.Column("department_id", sa.Integer(), sa.ForeignKey("departments.id", ondelete="CASCADE"), nullable=False),
            sa.Column("affiliation_type", sa.String(length=24), nullable=False, server_default="HOME"),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.UniqueConstraint("professor_id", "department_id", name="uq_prof_dept_affiliation"),
        )
        op.create_index("ix_professor_departments_professor_id", "professor_departments", ["professor_id"], unique=False)
        op.create_index("ix_professor_departments_department_id", "professor_departments", ["department_id"], unique=False)
        # Backfill HOME affiliation for all existing professors (PostgreSQL & SQLite boolean-safe)
        bind.execute(
            sa.text(
                "INSERT INTO professor_departments (professor_id, department_id, affiliation_type, is_active, created_at) "
                "SELECT id, department_id, 'HOME', :active, :ts FROM professors WHERE department_id IS NOT NULL"
            ),
            {"active": True, "ts": now},
        )

    # 3. Drop dormant embedding_cache (0 rows, 0 references anywhere)
    if "embedding_cache" in tables:
        op.drop_table("embedding_cache")

    # 4. Additive expansion-ready columns on core tables
    if "projects" in tables:
        pcols = _cols(bind, "projects")
        with op.batch_alter_table("projects") as batch_op:
            if "academic_year_id" not in pcols:
                batch_op.add_column(sa.Column("academic_year_id", sa.Integer(), nullable=True))
                batch_op.create_foreign_key("fk_projects_academic_year", "academic_years", ["academic_year_id"], ["id"], ondelete="SET NULL")
                batch_op.create_index("ix_projects_academic_year_id", ["academic_year_id"], unique=False)
            if "source_topic_id" not in pcols and "project_topics" in tables:
                batch_op.add_column(sa.Column("source_topic_id", sa.Integer(), nullable=True))
                batch_op.create_foreign_key("fk_projects_source_topic", "project_topics", ["source_topic_id"], ["id"], ondelete="SET NULL")
                batch_op.create_index("ix_projects_source_topic_id", ["source_topic_id"], unique=False)

    if "project_topics" in tables:
        tcols = _cols(bind, "project_topics")
        with op.batch_alter_table("project_topics") as batch_op:
            if "level_id" not in tcols and "academic_levels" in tables:
                batch_op.add_column(sa.Column("level_id", sa.Integer(), nullable=True))
                batch_op.create_foreign_key("fk_project_topics_level", "academic_levels", ["level_id"], ["id"], ondelete="SET NULL")
                batch_op.create_index("ix_project_topics_level_id", ["level_id"], unique=False)
            if "academic_year_id" not in tcols:
                batch_op.add_column(sa.Column("academic_year_id", sa.Integer(), nullable=True))
                batch_op.create_foreign_key("fk_project_topics_academic_year", "academic_years", ["academic_year_id"], ["id"], ondelete="SET NULL")
                batch_op.create_index("ix_project_topics_academic_year_id", ["academic_year_id"], unique=False)

    if "project_teams" in tables:
        tmcols = _cols(bind, "project_teams")
        with op.batch_alter_table("project_teams") as batch_op:
            if "department_id" not in tmcols and "departments" in tables:
                batch_op.add_column(sa.Column("department_id", sa.Integer(), nullable=True))
                batch_op.create_foreign_key("fk_project_teams_department", "departments", ["department_id"], ["id"], ondelete="SET NULL")
                batch_op.create_index("ix_project_teams_department_id", ["department_id"], unique=False)
            if "academic_year_id" not in tmcols:
                batch_op.add_column(sa.Column("academic_year_id", sa.Integer(), nullable=True))
                batch_op.create_foreign_key("fk_project_teams_academic_year", "academic_years", ["academic_year_id"], ["id"], ondelete="SET NULL")
                batch_op.create_index("ix_project_teams_academic_year_id", ["academic_year_id"], unique=False)

    if "defense_slots" in tables:
        dscols = _cols(bind, "defense_slots")
        if "academic_year_id" not in dscols:
            with op.batch_alter_table("defense_slots") as batch_op:
                batch_op.add_column(sa.Column("academic_year_id", sa.Integer(), nullable=True))
                batch_op.create_foreign_key("fk_defense_slots_academic_year", "academic_years", ["academic_year_id"], ["id"], ondelete="SET NULL")
                batch_op.create_index("ix_defense_slots_academic_year_id", ["academic_year_id"], unique=False)

    if "optimization_jobs" in tables and "departments" in tables:
        ojcols = _cols(bind, "optimization_jobs")
        if "department_id" not in ojcols:
            with op.batch_alter_table("optimization_jobs") as batch_op:
                batch_op.add_column(sa.Column("department_id", sa.Integer(), nullable=True))
                batch_op.create_foreign_key("fk_optimization_jobs_department", "departments", ["department_id"], ["id"], ondelete="SET NULL")
                batch_op.create_index("ix_optimization_jobs_department_id", ["department_id"], unique=False)

    if "jury_evaluations" in tables and "evaluation_rubrics" in tables:
        jecols = _cols(bind, "jury_evaluations")
        if "rubric_id" not in jecols:
            with op.batch_alter_table("jury_evaluations") as batch_op:
                batch_op.add_column(sa.Column("rubric_id", sa.Integer(), nullable=True))
                batch_op.create_foreign_key("fk_jury_evaluations_rubric", "evaluation_rubrics", ["rubric_id"], ["id"], ondelete="SET NULL")
                batch_op.create_index("ix_jury_evaluations_rubric_id", ["rubric_id"], unique=False)

    # 5. Professor defense double-booking constraint on jury_assignments
    if "jury_assignments" in tables and "uq_jury_prof_slot" not in _uniques(bind, "jury_assignments"):
        _create_index_if_missing(bind, "uq_jury_prof_slot", "jury_assignments", ["professor_id", "defense_slot_id"], unique=True)

    # 6. PostgreSQL-ready reverse M:N indexes, inbox index, and NULL/PENDING partial unique indexes
    reverse_indexes = [
        ("ix_student_skills_skill_id", "student_skills", ["skill_id"]),
        ("ix_student_ri_ri_id", "student_research_interests", ["research_interest_id"]),
        ("ix_prof_skills_skill_id", "professor_skills", ["skill_id"]),
        ("ix_prof_ri_ri_id", "professor_research_interests", ["research_interest_id"]),
        ("ix_prof_domains_domain_id", "professor_academic_domains", ["domain_id"]),
        ("ix_project_skills_skill_id", "project_skills", ["skill_id"]),
        ("ix_project_ri_ri_id", "project_research_interests", ["research_interest_id"]),
        ("ix_topic_skills_skill_id", "project_topic_skills", ["skill_id"]),
        ("ix_topic_ri_ri_id", "project_topic_research_interests", ["research_interest_id"]),
        ("ix_topic_domains_domain_id", "project_topic_domains", ["domain_id"]),
        ("ix_topic_programs_program_id", "project_topic_programs", ["program_id"]),
        ("ix_notifications_user_unread_created", "notifications", ["user_id", "is_read", "created_at"]),
    ]
    for idx_name, tbl, cols in reverse_indexes:
        _create_index_if_missing(bind, idx_name, tbl, cols)

    _create_index_if_missing(
        bind,
        "uq_supervision_req_pending",
        "supervision_requests",
        ["project_id", "professor_id"],
        unique=True,
        where="status = 'PENDING'",
    )
    _create_index_if_missing(
        bind,
        "uq_team_inv_pending",
        "team_invitations",
        ["team_id", "invited_student_id"],
        unique=True,
        where="status = 'PENDING'",
    )
    _create_index_if_missing(
        bind,
        "uq_concept_bridges_shared_pair",
        "concept_bridges",
        ["source_term", "target_term"],
        unique=True,
        where="department_id IS NULL",
    )
    _create_index_if_missing(
        bind,
        "uq_system_cfg_global_key",
        "system_configurations",
        ["key"],
        unique=True,
        where="department_id IS NULL AND level_id IS NULL",
    )

    # 7. Backfill academic_year_id on existing records safely (PostgreSQL & SQLite boolean-safe)
    cur_yr = bind.execute(
        sa.text("SELECT id FROM academic_years WHERE is_current = :cur ORDER BY id LIMIT 1"),
        {"cur": True},
    ).fetchone()
    if cur_yr:
        yr_id = cur_yr[0]
        for tbl in ("projects", "project_topics", "project_teams", "defense_slots"):
            if tbl in _tables(bind) and "academic_year_id" in _cols(bind, tbl):
                bind.execute(sa.text(f'UPDATE "{tbl}" SET academic_year_id = :yr WHERE academic_year_id IS NULL'), {"yr": yr_id})


def downgrade() -> None:
    bind = op.get_bind()
    tables = _tables(bind)

    for idx_name, tbl in [
        ("uq_system_cfg_global_key", "system_configurations"),
        ("uq_concept_bridges_shared_pair", "concept_bridges"),
        ("uq_team_inv_pending", "team_invitations"),
        ("uq_supervision_req_pending", "supervision_requests"),
        ("uq_jury_prof_slot", "jury_assignments"),
        ("ix_notifications_user_unread_created", "notifications"),
        ("ix_topic_programs_program_id", "project_topic_programs"),
        ("ix_topic_domains_domain_id", "project_topic_domains"),
        ("ix_topic_ri_ri_id", "project_topic_research_interests"),
        ("ix_topic_skills_skill_id", "project_topic_skills"),
        ("ix_project_ri_ri_id", "project_research_interests"),
        ("ix_project_skills_skill_id", "project_skills"),
        ("ix_prof_domains_domain_id", "professor_academic_domains"),
        ("ix_prof_ri_ri_id", "professor_research_interests"),
        ("ix_prof_skills_skill_id", "professor_skills"),
        ("ix_student_ri_ri_id", "student_research_interests"),
        ("ix_student_skills_skill_id", "student_skills"),
    ]:
        _drop_index_if_exists(bind, idx_name, tbl)

    if "jury_evaluations" in tables and "rubric_id" in _cols(bind, "jury_evaluations"):
        with op.batch_alter_table("jury_evaluations") as batch_op:
            batch_op.drop_index("ix_jury_evaluations_rubric_id")
            batch_op.drop_constraint("fk_jury_evaluations_rubric", type_="foreignkey")
            batch_op.drop_column("rubric_id")

    if "optimization_jobs" in tables and "department_id" in _cols(bind, "optimization_jobs"):
        with op.batch_alter_table("optimization_jobs") as batch_op:
            batch_op.drop_index("ix_optimization_jobs_department_id")
            batch_op.drop_constraint("fk_optimization_jobs_department", type_="foreignkey")
            batch_op.drop_column("department_id")

    if "defense_slots" in tables and "academic_year_id" in _cols(bind, "defense_slots"):
        with op.batch_alter_table("defense_slots") as batch_op:
            batch_op.drop_index("ix_defense_slots_academic_year_id")
            batch_op.drop_constraint("fk_defense_slots_academic_year", type_="foreignkey")
            batch_op.drop_column("academic_year_id")

    if "project_teams" in tables:
        tmcols = _cols(bind, "project_teams")
        with op.batch_alter_table("project_teams") as batch_op:
            if "academic_year_id" in tmcols:
                batch_op.drop_index("ix_project_teams_academic_year_id")
                batch_op.drop_constraint("fk_project_teams_academic_year", type_="foreignkey")
                batch_op.drop_column("academic_year_id")
            if "department_id" in tmcols:
                batch_op.drop_index("ix_project_teams_department_id")
                batch_op.drop_constraint("fk_project_teams_department", type_="foreignkey")
                batch_op.drop_column("department_id")

    if "project_topics" in tables:
        tcols = _cols(bind, "project_topics")
        with op.batch_alter_table("project_topics") as batch_op:
            if "academic_year_id" in tcols:
                batch_op.drop_index("ix_project_topics_academic_year_id")
                batch_op.drop_constraint("fk_project_topics_academic_year", type_="foreignkey")
                batch_op.drop_column("academic_year_id")
            if "level_id" in tcols:
                batch_op.drop_index("ix_project_topics_level_id")
                batch_op.drop_constraint("fk_project_topics_level", type_="foreignkey")
                batch_op.drop_column("level_id")

    if "projects" in tables:
        pcols = _cols(bind, "projects")
        with op.batch_alter_table("projects") as batch_op:
            if "source_topic_id" in pcols:
                batch_op.drop_index("ix_projects_source_topic_id")
                batch_op.drop_constraint("fk_projects_source_topic", type_="foreignkey")
                batch_op.drop_column("source_topic_id")
            if "academic_year_id" in pcols:
                batch_op.drop_index("ix_projects_academic_year_id")
                batch_op.drop_constraint("fk_projects_academic_year", type_="foreignkey")
                batch_op.drop_column("academic_year_id")

    if "professor_departments" in tables:
        op.drop_table("professor_departments")

    if "academic_years" in tables:
        op.drop_table("academic_years")

    if "embedding_cache" not in _tables(bind):
        op.create_table(
            "embedding_cache",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("entity_type", sa.String(length=40), nullable=False),
            sa.Column("entity_id", sa.Integer(), nullable=False),
            sa.Column("model_name", sa.String(length=160), nullable=False),
            sa.Column("content_hash", sa.String(length=64), nullable=False),
            sa.Column("vector", sa.JSON(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.UniqueConstraint("entity_type", "entity_id", "model_name", name="uq_embedding_entity_model"),
        )
