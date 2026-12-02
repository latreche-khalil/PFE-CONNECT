"""Add structured metadata columns and multi-domain M:N table to project_topics.

Revision ID: 0004_structured_project_topics
Revises: 0003_postgres_readiness_shared_indexes
Create Date: 2026-12-02
"""
from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision: str = "0004_structured_project_topics"
down_revision: Union[str, None] = "0003_postgres_readiness_shared_indexes"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

JSONB_TYPE = sa.JSON().with_variant(JSONB(), "postgresql")

NEW_COLUMNS = (
    "code",
    "problem_statement",
    "preferred_skills",
    "keywords",
    "expected_deliverables",
    "min_team_size",
    "max_team_size",
)


def upgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    tables = set(insp.get_table_names())

    if "project_topic_domains" not in tables:
        op.create_table(
            "project_topic_domains",
            sa.Column("topic_id", sa.Integer(), sa.ForeignKey("project_topics.id", ondelete="CASCADE"), primary_key=True),
            sa.Column("domain_id", sa.Integer(), sa.ForeignKey("academic_domains.id", ondelete="CASCADE"), primary_key=True),
        )

    if "project_topics" in tables:
        existing_cols = {c["name"] for c in insp.get_columns("project_topics")}
        existing_idx = {idx["name"] for idx in insp.get_indexes("project_topics")}
        existing_cks = {ck["name"] for ck in insp.get_check_constraints("project_topics") if ck.get("name")}
        json_empty = sa.text("'[]'::jsonb") if bind.dialect.name == "postgresql" else sa.text("'[]'")

        needs_alter = (
            any(col not in existing_cols for col in NEW_COLUMNS)
            or "ix_project_topics_code" not in existing_idx
            or "ck_topic_min_team_pos" not in existing_cks
            or "ck_topic_max_ge_min" not in existing_cks
        )
        if needs_alter:
            with op.batch_alter_table("project_topics") as batch_op:
                if "code" not in existing_cols:
                    batch_op.add_column(sa.Column("code", sa.String(length=48), nullable=True))
                if "problem_statement" not in existing_cols:
                    batch_op.add_column(
                        sa.Column("problem_statement", sa.Text(), nullable=False, server_default=sa.text("''"))
                    )
                if "preferred_skills" not in existing_cols:
                    batch_op.add_column(
                        sa.Column("preferred_skills", JSONB_TYPE, nullable=False, server_default=json_empty)
                    )
                if "keywords" not in existing_cols:
                    batch_op.add_column(
                        sa.Column("keywords", JSONB_TYPE, nullable=False, server_default=json_empty)
                    )
                if "expected_deliverables" not in existing_cols:
                    batch_op.add_column(
                        sa.Column("expected_deliverables", JSONB_TYPE, nullable=False, server_default=json_empty)
                    )
                if "min_team_size" not in existing_cols:
                    batch_op.add_column(
                        sa.Column("min_team_size", sa.Integer(), nullable=False, server_default=sa.text("1"))
                    )
                if "max_team_size" not in existing_cols:
                    batch_op.add_column(
                        sa.Column("max_team_size", sa.Integer(), nullable=False, server_default=sa.text("2"))
                    )
                if "ix_project_topics_code" not in existing_idx:
                    batch_op.create_index("ix_project_topics_code", ["code"], unique=False)
                if "ck_topic_min_team_pos" not in existing_cks:
                    batch_op.create_check_constraint("ck_topic_min_team_pos", "min_team_size >= 1")
                if "ck_topic_max_ge_min" not in existing_cks:
                    batch_op.create_check_constraint("ck_topic_max_ge_min", "max_team_size >= min_team_size")

        # Backfill primary domain_id into project_topic_domains for existing topics
        bind.execute(
            sa.text(
                """
                INSERT INTO project_topic_domains (topic_id, domain_id)
                SELECT id, domain_id
                FROM project_topics
                WHERE domain_id IS NOT NULL
                ON CONFLICT (topic_id, domain_id) DO NOTHING
                """
            )
        )


def downgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    tables = set(insp.get_table_names())

    if "project_topics" in tables:
        existing_cols = {c["name"] for c in insp.get_columns("project_topics")}
        existing_idx = {idx["name"] for idx in insp.get_indexes("project_topics")}
        existing_cks = {ck["name"] for ck in insp.get_check_constraints("project_topics") if ck.get("name")}
        if any(col in existing_cols for col in NEW_COLUMNS) or "ix_project_topics_code" in existing_idx:
            with op.batch_alter_table("project_topics") as batch_op:
                if "ck_topic_max_ge_min" in existing_cks:
                    batch_op.drop_constraint("ck_topic_max_ge_min", type_="check")
                if "ck_topic_min_team_pos" in existing_cks:
                    batch_op.drop_constraint("ck_topic_min_team_pos", type_="check")
                if "ix_project_topics_code" in existing_idx:
                    batch_op.drop_index("ix_project_topics_code")
                for col in reversed(NEW_COLUMNS):
                    if col in existing_cols:
                        batch_op.drop_column(col)

    if "project_topic_domains" in tables:
        op.drop_table("project_topic_domains")
