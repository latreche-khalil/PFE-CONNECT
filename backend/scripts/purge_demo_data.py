"""Purge old fictional/demo professors, students, and demo activity from the active database.

Preserves:
- Admin account(s) (e.g. admin@univ-pfe.dz)
- All real department professors (non-@univ-pfe.dz emails) and their 195 real PFE topics
- Any manually registered real student accounts (non-@univ-pfe.dz emails)
- All Faculté des Sciences organizational data, taxonomies, rubrics, rooms, slots, documents
- The entire append-only SHA-256 AuditLog hash chain (never modifies or bypasses audit_logs triggers)

Usage:
    python -m scripts.purge_demo_data
"""
from __future__ import annotations

import json

from sqlalchemy import text

from app.core.audit_integrity import register_audit_log_hooks, verify_audit_log_chain
from app.core.database import SessionLocal
from app.domain.enums import UserRole
from app.models.entities import (
    AuditLog,
    Notification,
    OptimizationJob,
    Professor,
    Project,
    ProjectTopic,
    Student,
    User,
)


def purge_demo_data() -> dict:
    register_audit_log_hooks()
    db = SessionLocal()
    try:
        audit_user_ids = {
            row[0]
            for row in db.query(AuditLog.user_id).filter(AuditLog.user_id.isnot(None)).distinct().all()
        }

        demo_users = (
            db.query(User)
            .filter(
                User.role.in_([UserRole.PROFESSOR.value, UserRole.STUDENT.value]),
                User.email.like("%@univ-pfe.dz"),
            )
            .all()
        )
        demo_prof_count = sum(1 for u in demo_users if u.role == UserRole.PROFESSOR.value)
        demo_student_count = sum(1 for u in demo_users if u.role == UserRole.STUDENT.value)
        deleted_user_rows = 0
        archived_audit_users = 0

        # 1. Delete all demo Professor & Student profiles first (cascades projects, teams, requests, juries, slots)
        demo_user_ids = [u.id for u in demo_users]
        if demo_user_ids:
            for st in db.query(Student).filter(Student.user_id.in_(demo_user_ids)).all():
                db.delete(st)
            for prof in db.query(Professor).filter(Professor.user_id.in_(demo_user_ids)).all():
                db.delete(prof)
            db.flush()

        # 2. Delete demo User rows that have no immutable AuditLog reference; deactivate any referenced by AuditLog
        for u in demo_users:
            if u.id in audit_user_ids:
                u.is_active = False
                archived_audit_users += 1
            else:
                db.delete(u)
                deleted_user_rows += 1
        db.flush()

        # 3. Clear stale demo optimization runs and notifications
        deleted_jobs = db.query(OptimizationJob).delete(synchronize_session=False)
        deleted_notifs = db.query(Notification).delete(synchronize_session=False)

        # 4. Recalculate real professors' active supervision counts cleanly
        for prof in db.query(Professor).all():
            active_cnt = db.query(Project).filter(Project.supervisor_id == prof.id).count()
            prof.current_supervision_count = active_cnt

        remaining_profs = db.query(Professor).count()
        remaining_topics = db.query(ProjectTopic).count()
        remaining_students = db.query(Student).count()
        remaining_projects = db.query(Project).count()

        db.add(
            AuditLog(
                user_id=None,
                action="DEMO_DATA_PURGED",
                entity_type="System",
                details={
                    "purged_demo_professors": demo_prof_count,
                    "purged_demo_students": demo_student_count,
                    "deleted_user_rows": deleted_user_rows,
                    "deactivated_audit_referenced_users": archived_audit_users,
                    "deleted_optimization_jobs": deleted_jobs,
                    "deleted_notifications": deleted_notifs,
                    "remaining_real_professors": remaining_profs,
                    "remaining_real_topics": remaining_topics,
                    "remaining_students": remaining_students,
                    "remaining_projects": remaining_projects,
                },
            )
        )
        db.commit()

        fk_issues = db.execute(text("PRAGMA foreign_key_check")).fetchall()
        audit_check = verify_audit_log_chain(db)

        return {
            "purged_demo_professors": demo_prof_count,
            "purged_demo_students": demo_student_count,
            "deleted_user_rows": deleted_user_rows,
            "deactivated_audit_referenced_users": archived_audit_users,
            "deleted_optimization_jobs": deleted_jobs,
            "deleted_notifications": deleted_notifs,
            "remaining_real_professors": remaining_profs,
            "remaining_real_topics": remaining_topics,
            "remaining_students": remaining_students,
            "remaining_projects": remaining_projects,
            "fk_issues": [list(r) for r in fk_issues],
            "audit_chain_valid": audit_check["is_valid"],
            "audit_entries": audit_check["total_entries"],
        }
    finally:
        db.close()


if __name__ == "__main__":
    result = purge_demo_data()
    print("Nettoyage des données fictives terminé :", json.dumps(result, ensure_ascii=False, indent=2))
