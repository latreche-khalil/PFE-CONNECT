"""Add score constraints (0-20 range)

Revision ID: 001_score_constraints
Revises: 0004_structured_project_topics
Create Date: 2024-12-04

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "001_score_constraints"
down_revision = "0004_structured_project_topics"
branch_labels = None
depends_on = None


def _existing_check_names(inspector: sa.Inspector, table_name: str) -> set[str]:
    return {c["name"] for c in inspector.get_check_constraints(table_name) if c.get("name")}


def upgrade():
    """Add CHECK constraints for score validation (SQLite & PostgreSQL safe)."""
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())

    if "jury_evaluations" in tables:
        cols = {c["name"] for c in inspector.get_columns("jury_evaluations")}
        checks = _existing_check_names(inspector, "jury_evaluations")
        if "weighted_score" in cols and "ck_jury_eval_score_valid" not in checks:
            with op.batch_alter_table("jury_evaluations") as batch_op:
                batch_op.create_check_constraint(
                    "ck_jury_eval_score_valid",
                    sa.text("weighted_score >= 0 AND weighted_score <= 20"),
                )

    if "defense_results" in tables:
        cols = {c["name"] for c in inspector.get_columns("defense_results")}
        checks = _existing_check_names(inspector, "defense_results")
        if "final_score" in cols and "ck_defense_result_score_valid" not in checks:
            with op.batch_alter_table("defense_results") as batch_op:
                batch_op.create_check_constraint(
                    "ck_defense_result_score_valid",
                    sa.text("final_score >= 0 AND final_score <= 20"),
                )


def downgrade():
    """Remove CHECK constraints."""
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())

    if "defense_results" in tables and "ck_defense_result_score_valid" in _existing_check_names(inspector, "defense_results"):
        with op.batch_alter_table("defense_results") as batch_op:
            batch_op.drop_constraint("ck_defense_result_score_valid", type_="check")

    if "jury_evaluations" in tables and "ck_jury_eval_score_valid" in _existing_check_names(inspector, "jury_evaluations"):
        with op.batch_alter_table("jury_evaluations") as batch_op:
            batch_op.drop_constraint("ck_jury_eval_score_valid", type_="check")
