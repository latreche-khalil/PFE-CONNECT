"""Add partial unique indexes for shared taxonomies (SQLite & PostgreSQL) and PostgreSQL audit triggers.

Revision ID: 0003_postgres_readiness_shared_indexes
Revises: 0002_multi_department_architecture
Create Date: 2026-12-02
"""
from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0003_postgres_readiness_shared_indexes"
down_revision: Union[str, None] = "0002_multi_department_architecture"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

PARTIAL_INDEX_SPECS = [
    ("academic_domains", "uq_academic_domain_shared_name", ["name"]),
    ("project_categories", "uq_project_category_shared_code", ["code"]),
    ("skills", "uq_skill_shared_norm", ["normalized_name"]),
    ("research_interests", "uq_research_interest_shared_norm", ["normalized_name"]),
]


def _index_exists(insp: sa.Inspector, table: str, name: str) -> bool:
    if table not in insp.get_table_names():
        return False
    return any(idx["name"] == name for idx in insp.get_indexes(table))


def upgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    where_clause = sa.text("department_id IS NULL")

    for table, idx_name, cols in PARTIAL_INDEX_SPECS:
        if table in insp.get_table_names() and not _index_exists(insp, table, idx_name):
            op.create_index(
                idx_name,
                table,
                cols,
                unique=True,
                sqlite_where=where_clause,
                postgresql_where=where_clause,
            )

    if bind.dialect.name == "postgresql" and "audit_logs" in insp.get_table_names():
        bind.execute(
            sa.text(
                """
                CREATE OR REPLACE FUNCTION fn_audit_logs_append_only()
                RETURNS trigger AS $$
                BEGIN
                    RAISE EXCEPTION 'audit_logs is append-only: % forbidden', TG_OP;
                END;
                $$ LANGUAGE plpgsql;
                """
            )
        )
        bind.execute(sa.text("DROP TRIGGER IF EXISTS trg_audit_logs_no_update ON audit_logs"))
        bind.execute(
            sa.text(
                """
                CREATE TRIGGER trg_audit_logs_no_update
                BEFORE UPDATE ON audit_logs
                FOR EACH ROW EXECUTE FUNCTION fn_audit_logs_append_only();
                """
            )
        )
        bind.execute(sa.text("DROP TRIGGER IF EXISTS trg_audit_logs_no_delete ON audit_logs"))
        bind.execute(
            sa.text(
                """
                CREATE TRIGGER trg_audit_logs_no_delete
                BEFORE DELETE ON audit_logs
                FOR EACH ROW EXECUTE FUNCTION fn_audit_logs_append_only();
                """
            )
        )


def downgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)

    if bind.dialect.name == "postgresql" and "audit_logs" in insp.get_table_names():
        bind.execute(sa.text("DROP TRIGGER IF EXISTS trg_audit_logs_no_update ON audit_logs"))
        bind.execute(sa.text("DROP TRIGGER IF EXISTS trg_audit_logs_no_delete ON audit_logs"))
        bind.execute(sa.text("DROP FUNCTION IF EXISTS fn_audit_logs_append_only()"))

    for table, idx_name, _cols in reversed(PARTIAL_INDEX_SPECS):
        if _index_exists(insp, table, idx_name):
            op.drop_index(idx_name, table_name=table)

