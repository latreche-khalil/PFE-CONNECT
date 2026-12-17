"""Append-Only Tamper-Evident Audit Log Engine (SHA-256 Hash Chain + SQLite Triggers).

Design principles:
- Every AuditLog entry is cryptographically linked to the previous entry via SHA-256.
- ORM before_flush hooks automatically populate previous_hash & entry_hash and block ORM UPDATE/DELETE.
- SQLite BEFORE UPDATE / BEFORE DELETE triggers enforce append-only immutability at the database layer.
- Independent verification recomputes the entire hash chain to detect any out-of-band tampering.
"""
from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from sqlalchemy import event, inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.models.entities import AuditLog

GENESIS_HASH = "0" * 64
_HOOKS_REGISTERED = False


def _canonical_ts(dt: Optional[datetime]) -> str:
    if dt is None:
        dt = datetime.now(timezone.utc)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    else:
        dt = dt.astimezone(timezone.utc)
    return dt.replace(microsecond=0).isoformat()


def compute_audit_hash(
    previous_hash: str,
    user_id: Optional[int],
    action: str,
    entity_type: str,
    entity_id: Optional[int],
    details: Optional[Dict[str, Any]],
    created_at: Optional[datetime],
) -> str:
    payload = {
        "previous_hash": previous_hash or GENESIS_HASH,
        "user_id": user_id,
        "action": action,
        "entity_type": entity_type,
        "entity_id": entity_id,
        "details": details if details is not None else {},
        "created_at": _canonical_ts(created_at),
    }
    encoded = json.dumps(payload, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def register_audit_log_hooks() -> None:
    """Register global SQLAlchemy Session hooks for automatic SHA-256 chaining & append-only enforcement."""
    global _HOOKS_REGISTERED
    if _HOOKS_REGISTERED:
        return

    @event.listens_for(Session, "before_flush")
    def _audit_before_flush(session: Session, _flush_context, _instances) -> None:
        for obj in session.deleted:
            if isinstance(obj, AuditLog):
                raise ValueError("Le journal d'audit (AuditLog) est en mode ajout seul (suppression interdite).")
        for obj in session.dirty:
            if isinstance(obj, AuditLog) and session.is_modified(obj, include_collections=False):
                raise ValueError("Le journal d'audit (AuditLog) est en mode ajout seul (modification interdite).")

        new_audits = [obj for obj in session.new if isinstance(obj, AuditLog)]
        if not new_audits:
            return

        # Serialize concurrent PostgreSQL audit inserts so SHA-256 chain cannot fork
        with session.no_autoflush:
            bind = session.get_bind()
            if bind is not None and bind.dialect.name == "postgresql":
                session.execute(text("SELECT pg_advisory_xact_lock(734219801)"))
            last_row = (
                session.query(AuditLog.entry_hash)
                .order_by(AuditLog.id.desc())
                .first()
            )
        prev_hash = (last_row[0] if last_row and last_row[0] else GENESIS_HASH)

        for entry in new_audits:
            if entry.created_at is None:
                entry.created_at = datetime.now(timezone.utc)
            entry.previous_hash = prev_hash
            entry.entry_hash = compute_audit_hash(
                previous_hash=prev_hash,
                user_id=entry.user_id,
                action=entry.action,
                entity_type=entry.entity_type,
                entity_id=entry.entity_id,
                details=entry.details,
                created_at=entry.created_at,
            )
            prev_hash = entry.entry_hash

    _HOOKS_REGISTERED = True


def ensure_audit_log_schema_and_triggers(engine: Engine) -> None:
    """Migrate existing SQLite audit_logs table, backfill missing hashes, and install append-only triggers."""
    inspector = inspect(engine)
    if "audit_logs" not in inspector.get_table_names():
        return

    cols = {c["name"] for c in inspector.get_columns("audit_logs")}
    is_sqlite = engine.dialect.name == "sqlite"
    is_postgres = engine.dialect.name == "postgresql"

    with engine.begin() as conn:
        if "previous_hash" not in cols:
            conn.execute(text("ALTER TABLE audit_logs ADD COLUMN previous_hash VARCHAR(64)"))
        if "entry_hash" not in cols:
            conn.execute(text("ALTER TABLE audit_logs ADD COLUMN entry_hash VARCHAR(64)"))

        # Temporarily drop triggers if we need to backfill legacy rows without entry_hash
        missing = conn.execute(
            text("SELECT COUNT(*) FROM audit_logs WHERE entry_hash IS NULL OR entry_hash = ''")
        ).scalar()

        if missing and missing > 0:
            if is_sqlite:
                conn.execute(text("DROP TRIGGER IF EXISTS trg_audit_logs_no_update"))
                conn.execute(text("DROP TRIGGER IF EXISTS trg_audit_logs_no_delete"))
            elif is_postgres:
                conn.execute(text("DROP TRIGGER IF EXISTS trg_audit_logs_no_update ON audit_logs"))
                conn.execute(text("DROP TRIGGER IF EXISTS trg_audit_logs_no_delete ON audit_logs"))

            rows = conn.execute(
                text(
                    "SELECT id, user_id, action, entity_type, entity_id, details, created_at "
                    "FROM audit_logs ORDER BY id ASC"
                )
            ).fetchall()

            prev_hash = GENESIS_HASH
            for row in rows:
                r_id, user_id, action, entity_type, entity_id, raw_details, raw_created = row
                parsed_details = raw_details
                if isinstance(raw_details, str):
                    try:
                        parsed_details = json.loads(raw_details)
                    except Exception:
                        parsed_details = {}
                dt_val = None
                if isinstance(raw_created, datetime):
                    dt_val = raw_created
                elif isinstance(raw_created, str) and raw_created:
                    try:
                        dt_val = datetime.fromisoformat(raw_created.replace("Z", "+00:00"))
                    except Exception:
                        dt_val = None

                h = compute_audit_hash(
                    previous_hash=prev_hash,
                    user_id=user_id,
                    action=action,
                    entity_type=entity_type,
                    entity_id=entity_id,
                    details=parsed_details,
                    created_at=dt_val,
                )
                conn.execute(
                    text("UPDATE audit_logs SET previous_hash = :ph, entry_hash = :eh WHERE id = :id"),
                    {"ph": prev_hash, "eh": h, "id": r_id},
                )
                prev_hash = h

        if is_sqlite:
            conn.execute(
                text(
                    """
                    CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_update
                    BEFORE UPDATE ON audit_logs
                    BEGIN
                        SELECT RAISE(ABORT, 'audit_logs is append-only: UPDATE forbidden');
                    END;
                    """
                )
            )
            conn.execute(
                text(
                    """
                    CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_delete
                    BEFORE DELETE ON audit_logs
                    BEGIN
                        SELECT RAISE(ABORT, 'audit_logs is append-only: DELETE forbidden');
                    END;
                    """
                )
            )
        elif is_postgres:
            conn.execute(
                text(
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
            conn.execute(text("DROP TRIGGER IF EXISTS trg_audit_logs_no_update ON audit_logs"))
            conn.execute(
                text(
                    """
                    CREATE TRIGGER trg_audit_logs_no_update
                    BEFORE UPDATE ON audit_logs
                    FOR EACH ROW EXECUTE FUNCTION fn_audit_logs_append_only();
                    """
                )
            )
            conn.execute(text("DROP TRIGGER IF EXISTS trg_audit_logs_no_delete ON audit_logs"))
            conn.execute(
                text(
                    """
                    CREATE TRIGGER trg_audit_logs_no_delete
                    BEFORE DELETE ON audit_logs
                    FOR EACH ROW EXECUTE FUNCTION fn_audit_logs_append_only();
                    """
                )
            )


def verify_audit_log_chain(db: Session) -> dict:
    """Recompute and verify the SHA-256 hash chain across all AuditLog rows."""
    rows = db.query(AuditLog).order_by(AuditLog.id.asc()).all()
    total = len(rows)
    if total == 0:
        return {
            "is_valid": True,
            "total_entries": 0,
            "verified_entries": 0,
            "first_tampered_id": None,
            "message": "Journal d'audit vide (chaîne intègre).",
        }

    prev_hash = GENESIS_HASH
    verified = 0
    for row in rows:
        expected = compute_audit_hash(
            previous_hash=prev_hash,
            user_id=row.user_id,
            action=row.action,
            entity_type=row.entity_type,
            entity_id=row.entity_id,
            details=row.details,
            created_at=row.created_at,
        )
        if row.previous_hash != prev_hash or row.entry_hash != expected:
            return {
                "is_valid": False,
                "total_entries": total,
                "verified_entries": verified,
                "first_tampered_id": row.id,
                "message": f"Anomalie d'intégrité détectée sur l'entrée d'audit #{row.id} (rupture de chaîne SHA-256).",
            }
        prev_hash = row.entry_hash
        verified += 1

    return {
        "is_valid": True,
        "total_entries": total,
        "verified_entries": verified,
        "first_tampered_id": None,
        "message": f"Chaîne SHA-256 intègre ({verified}/{total} entrées vérifiées, mode Append-Only actif).",
    }
