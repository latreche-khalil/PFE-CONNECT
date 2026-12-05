"""
Academic Reporting Module - Exports, Imports & Analytics

This comprehensive module provides complete reporting functionality for PFE CONNECT:

📊 **CSV Exports** (Excel-compatible):
   - Defense schedules with jury assignments
   - Supervision summaries and workload
   - Official grade reports (Procès-Verbal)
   - Complete project listings (L3 & M2)

📈 **Excel Exports** (Styled .xlsx):
   - Multi-sheet workbooks with university branding
   - Defense schedules with auto-filters
   - Professor workload breakdown with formulas
   - Official grade documents

📥 **CSV Imports** (Bulk data import):
   - Students with skills and profiles
   - Professors with specializations
   - Project topics with requirements
   - Rooms and defense slots
   - Complete project groups with assignments

📋 **Templates**:
   - Downloadable CSV/Excel import templates
   - Pre-filled examples and instructions
   - Field validation helpers

**Note:** This is a large module (~2300 lines) handling multiple export formats and import workflows.
The module is organized into logical sections marked with separator comments.
Future refactoring may split this into: csv_exports.py, xlsx_exports.py, csv_imports.py, templates.py

**Utilities:** Helper functions extracted to csv_utils.py and excel_utils.py for reusability.
"""
from __future__ import annotations

import csv
import io
import re
from typing import List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import update
from sqlalchemy.orm import Session, joinedload

from app.ai.analyzer import ProjectAnalyzer
from app.core.database import get_db
from app.core.security import hash_password, require_roles
from app.domain.enums import ProjectStatus, ProjectType, ProjectVisibility, TopicStatus, UserRole
from app.models.entities import (
    AcademicLevel,
    AuditLog,
    AvailabilitySlot,
    DefenseResult,
    DefenseSlot,
    Department,
    DepartmentMatchingConfig,
    JuryAssignment,
    Professor,
    Project,
    ProjectTeam,
    ProjectTopic,
    Room,
    Student,
    TeamMember,
    User,
)
from app.modules.academic_config.service import (
    load_department_taxonomy,
    resolve_student_program_and_level,
    sync_professor_taxonomies,
    sync_project_taxonomies,
    sync_student_taxonomies,
)
from app.modules.teams.router import get_student_active_project
from app.modules.jury_management.service import get_persisted_schedule
from app.modules.reporting.csv_utils import clean_name, parse_csv_rows, split_list_field
from app.modules.reporting.excel_utils import style_xlsx_sheet

router = APIRouter(prefix="/reporting", tags=["Rapports, Exports & Intégration CSV"])
_import_analyzer = ProjectAnalyzer()


# =============================================================================
# SCHEMAS & MODELS
# =============================================================================

class CsvImportPayload(BaseModel):
    """Payload for CSV import operations."""
    filename: str = Field(default="import.csv", max_length=200)
    csv_content: str = Field(min_length=5)


# =============================================================================
# HELPER FUNCTIONS (Legacy - moved to utils)
# =============================================================================

def _parse_csv_rows(raw_text: str) -> List[dict]:
    """Legacy wrapper for parse_csv_rows utility."""
    return parse_csv_rows(raw_text)


def _split_list(val: str) -> List[str]:
    """Legacy wrapper for split_list_field utility."""
    return split_list_field(val)


def _clean_name(name: Optional[str]) -> str:
    """Legacy wrapper for clean_name utility."""
    return clean_name(name)




# =============================================================================
# CSV EXPORT ENDPOINTS
# =============================================================================

@router.get("/schedule.csv")
def export_defense_schedule_csv(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> StreamingResponse:
    """Export defense schedule as CSV (Excel-compatible with UTF-8 BOM).
    
    Returns:
        CSV file with defense date, time, room, project, student, supervisor, and jury
    """
    schedule_data = get_persisted_schedule(db)
    output = io.StringIO()
    # UTF-8 BOM for clean French accents in Excel
    output.write("\ufeff")
    writer = csv.writer(output, delimiter=";")
    writer.writerow(
        [
            "Date",
            "Début",
            "Fin",
            "Salle",
            "ID Projet",
            "Titre du Projet",
            "Étudiant",
            "Domaine",
            "Encadrant",
            "Membres du Jury",
        ]
    )
    for item in schedule_data["scheduled_defenses"]:
        jury_str = " | ".join(
            f"{m['role']}: {m['professor_name']} ({m['compatibility_score']}%)"
            for m in item["jury_members"]
        )
        writer.writerow(
            [
                item["date"],
                item["start_time"],
                item["end_time"],
                item["room_name"],
                item["project_id"],
                item["project_title"],
                item["student_name"],
                item["domain"],
                item["supervisor_name"] or "Non assigné",
                jury_str,
            ]
        )
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="planning_soutenances_pfe.csv"'},
    )




@router.get("/supervision-summary.csv")
def export_supervision_summary_csv(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> StreamingResponse:
    """Export supervision summary showing all projects and their supervisors.
    
    Returns:
        CSV with project info, students, supervisors, and defense eligibility
    """
    projects = (
        db.query(Project)
        .options(
            joinedload(Project.student).joinedload(Student.user),
            joinedload(Project.supervisor).joinedload(Professor.user),
        )
        .order_by(Project.id)
        .all()
    )
    output = io.StringIO()
    output.write("\ufeff")
    writer = csv.writer(output, delimiter=";")
    writer.writerow(
        [
            "ID Projet",
            "Titre",
            "Domaine",
            "Étudiant",
            "Matricule",
            "Encadrant",
            "Statut",
            "Éligible Soutenance",
        ]
    )
    for p in projects:
        writer.writerow(
            [
                p.id,
                p.title,
                p.domain,
                p.student.user.full_name,
                p.student.student_number,
                p.supervisor.user.full_name if p.supervisor else "En attente",
                p.status,
                "Oui" if p.defense_eligible else "Non",
            ]
        )
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="synthese_encadrements_pfe.csv"'},
    )


def _clean_name(name: Optional[str]) -> str:
    return (name or "").replace(" [Fictif]", "").strip()


def _detect_level(student: Optional[Student]) -> str:
    if not student:
        return "Master 2"
    text = f"{student.academic_year or ''} {student.specialization or ''}".lower()
    if "licence" in text or "l3" in text:
        return "Licence 3"
    return "Master 2"


@router.get("/all-projects-complete.csv")
def export_all_projects_complete_csv(
    level: str = Query(default="ALL", pattern="^(ALL|L3|M2)$"),
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> StreamingResponse:
    """Export one complete Excel-ready CSV with ALL Licence 3 & Master 2 projects (code, level,
    specialization, student/group names, supervisor, progress, status) + complete per-professor
    project count breakdown (L3, M2, total / capacity, and project codes)."""
    projects = (
        db.query(Project)
        .options(
            joinedload(Project.student).joinedload(Student.user),
            joinedload(Project.supervisor).joinedload(Professor.user),
            joinedload(Project.milestones),
        )
        .order_by(Project.id)
        .all()
    )
    professors = (
        db.query(Professor)
        .options(joinedload(Professor.user))
        .order_by(Professor.id)
        .all()
    )
    team_members_by_team: dict[int, list[TeamMember]] = {}
    for tm in (
        db.query(TeamMember)
        .options(joinedload(TeamMember.student).joinedload(Student.user))
        .order_by(TeamMember.joined_at)
        .all()
    ):
        team_members_by_team.setdefault(tm.team_id, []).append(tm)

    status_fr = {
        "DRAFT": "Brouillon",
        "SUBMITTED": "Soumis",
        "SUPERVISED": "Encadré",
        "IN_PROGRESS": "En cours",
        "READY_FOR_DEFENSE": "Prêt soutenance",
        "SCHEDULED": "Soutenance planifiée",
        "DEFENDED": "Soutenu",
        "ARCHIVED": "Archivé",
    }

    # Build enriched project rows + per-professor tallies
    prof_l3_counts: dict[int, int] = {pr.id: 0 for pr in professors}
    prof_m2_counts: dict[int, int] = {pr.id: 0 for pr in professors}
    prof_codes: dict[int, list[str]] = {pr.id: [] for pr in professors}

    enriched_rows = []
    for p in projects:
        lvl = _detect_level(p.student)
        lvl_tag = "L3" if lvl == "Licence 3" else "M2"
        code = f"PFE-{lvl_tag}-{p.id:03d}"

        if p.supervisor_id is not None:
            if lvl_tag == "L3":
                prof_l3_counts[p.supervisor_id] = prof_l3_counts.get(p.supervisor_id, 0) + 1
            else:
                prof_m2_counts[p.supervisor_id] = prof_m2_counts.get(p.supervisor_id, 0) + 1
            prof_codes.setdefault(p.supervisor_id, []).append(code)

        if level == "L3" and lvl_tag != "L3":
            continue
        if level == "M2" and lvl_tag != "M2":
            continue

        if p.team_id and p.team_id in team_members_by_team:
            members = team_members_by_team[p.team_id]
            student_names = " / ".join(_clean_name(m.student.user.full_name) for m in members)
            matricules = " / ".join(m.student.student_number for m in members)
            proj_type_label = f"Groupe ({len(members)})"
        else:
            student_names = _clean_name(p.student.user.full_name) if p.student else ""
            matricules = p.student.student_number if p.student else ""
            proj_type_label = "Individuel"

        avg_pct = (
            round(sum((m.progress_pct or 0) for m in p.milestones) / len(p.milestones))
            if p.milestones
            else 0
        )
        sup_name = _clean_name(p.supervisor.user.full_name) if p.supervisor else "En attente"
        sup_load = (
            f"{p.supervisor.current_supervision_count} / {p.supervisor.maximum_supervision_capacity}"
            if p.supervisor
            else "—"
        )
        enriched_rows.append(
            {
                "sort_key": (0 if lvl_tag == "L3" else 1, (p.student.specialization if p.student else ""), p.id),
                "code": code,
                "level": lvl,
                "specialization": p.student.specialization if p.student else "",
                "title": p.title,
                "domain": p.domain,
                "students": student_names,
                "matricules": matricules,
                "type": proj_type_label,
                "supervisor": sup_name,
                "sup_load": sup_load,
                "progress": f"{avg_pct}%",
                "status": status_fr.get(p.status, p.status),
                "eligible": "Oui" if p.defense_eligible else "Non",
            }
        )

    enriched_rows.sort(key=lambda r: r["sort_key"])

    output = io.StringIO()
    output.write("\ufeff")
    writer = csv.writer(output, delimiter=";")

    # Section 1: All Projects (Licence 3 & Master 2)
    section_label = (
        "LICENCE 3 UNIQUEMENT"
        if level == "L3"
        else "MASTER 2 UNIQUEMENT"
        if level == "M2"
        else "LICENCE 3 & MASTER 2"
    )
    writer.writerow([f"=== LISTE COMPLÈTE DES PROJETS PFE ({section_label}) — TOTAL: {len(enriched_rows)} ==="])
    writer.writerow(
        [
            "Code Projet",
            "Niveau",
            "Spécialité",
            "Titre du Projet",
            "Domaine",
            "Étudiant(s) / Groupe",
            "Matricule(s)",
            "Type",
            "Encadrant",
            "Charge Encadrant (Projets/Max)",
            "Avancement (%)",
            "Statut",
            "Éligible Soutenance",
        ]
    )
    for r in enriched_rows:
        writer.writerow(
            [
                r["code"],
                r["level"],
                r["specialization"],
                r["title"],
                r["domain"],
                r["students"],
                r["matricules"],
                r["type"],
                r["supervisor"],
                r["sup_load"],
                r["progress"],
                r["status"],
                r["eligible"],
            ]
        )

    # Section 2: Complete per-professor project counts (L3, M2, Total / Max Capacity, Codes)
    writer.writerow([])
    writer.writerow([f"=== RÉCAPITULATIF PAR ENSEIGNANT — NOMBRE DE PROJETS ENCADRÉS ({len(professors)} ENSEIGNANTS) ==="])
    writer.writerow(
        [
            "Enseignant",
            "Grade",
            "Spécialisation",
            "Projets Licence 3",
            "Projets Master 2",
            "Total Projets Encadrés",
            "Capacité Max",
            "Places Libres",
            "Codes Projets Encadrés",
            "Disponible",
        ]
    )
    sorted_profs = sorted(
        professors,
        key=lambda pr: (-(prof_l3_counts.get(pr.id, 0) + prof_m2_counts.get(pr.id, 0)), _clean_name(pr.user.full_name)),
    )
    for pr in sorted_profs:
        c_l3 = prof_l3_counts.get(pr.id, 0)
        c_m2 = prof_m2_counts.get(pr.id, 0)
        tot = c_l3 + c_m2
        rem = max(0, pr.maximum_supervision_capacity - tot)
        codes_str = ", ".join(prof_codes.get(pr.id, [])) or "Aucun"
        writer.writerow(
            [
                _clean_name(pr.user.full_name),
                pr.academic_grade,
                pr.academic_specialization,
                c_l3,
                c_m2,
                tot,
                pr.maximum_supervision_capacity,
                rem,
                codes_str,
                "Oui" if pr.availability else "Non",
            ]
        )

    db.add(
        AuditLog(
            user_id=admin.id,
            action="COMPLETE_PROJECTS_EXPORTED",
            entity_type="Report",
            entity_id=None,
            details={"level": level, "projects_count": len(enriched_rows), "professors_count": len(professors)},
        )
    )
    db.commit()

    fname_suffix = "_L3" if level == "L3" else "_M2" if level == "M2" else "_complet_L3_M2"
    filename = f"etat_projets_pfe{fname_suffix}.csv"
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )




# =============================================================================
# EXCEL/XLSX EXPORT ENDPOINTS
# =============================================================================

def _style_xlsx_sheet(
    ws,
    title_text: str,
    subtitle_text: str,
    headers: List[str],
    rows: List[List],
    col_widths: List[int],
    center_cols: Optional[set] = None,
    totals_row: Optional[List] = None,
) -> None:
    """Legacy wrapper for excel_utils.style_xlsx_sheet.
    
    TODO: Replace all calls with direct import from excel_utils.
    """
    return style_xlsx_sheet(
        ws, title_text, subtitle_text, headers, rows, col_widths, center_cols, totals_row
    )


@router.get("/all-projects-complete.xlsx")
def export_all_projects_complete_xlsx(
    level: str = Query(default="ALL", pattern="^(ALL|L3|M2)$"),
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> StreamingResponse:
    """Native multi-sheet styled Excel (.xlsx) workbook with:
    - Sheet 1: Complete list of Licence 3 & Master 2 PFE projects (code, level, specialization, students, supervisor, progress, status)
    - Sheet 2: Complete per-professor project count breakdown (L3, M2, Total / Max Capacity, Codes) with live Excel SUM formulas.
    """
    from openpyxl import Workbook

    projects = (
        db.query(Project)
        .options(
            joinedload(Project.student).joinedload(Student.user),
            joinedload(Project.supervisor).joinedload(Professor.user),
            joinedload(Project.milestones),
        )
        .order_by(Project.id)
        .all()
    )
    professors = (
        db.query(Professor)
        .options(joinedload(Professor.user))
        .order_by(Professor.id)
        .all()
    )
    team_members_by_team: dict[int, list[TeamMember]] = {}
    for tm in (
        db.query(TeamMember)
        .options(joinedload(TeamMember.student).joinedload(Student.user))
        .order_by(TeamMember.joined_at)
        .all()
    ):
        team_members_by_team.setdefault(tm.team_id, []).append(tm)

    status_fr = {
        "DRAFT": "Brouillon",
        "SUBMITTED": "Soumis",
        "SUPERVISED": "Encadré",
        "IN_PROGRESS": "En cours",
        "READY_FOR_DEFENSE": "Prêt soutenance",
        "SCHEDULED": "Soutenance planifiée",
        "DEFENDED": "Soutenu",
        "ARCHIVED": "Archivé",
    }

    prof_l3_counts: dict[int, int] = {pr.id: 0 for pr in professors}
    prof_m2_counts: dict[int, int] = {pr.id: 0 for pr in professors}
    prof_codes: dict[int, list[str]] = {pr.id: [] for pr in professors}

    enriched_rows = []
    l3_total = 0
    m2_total = 0
    for p in projects:
        lvl = _detect_level(p.student)
        lvl_tag = "L3" if lvl == "Licence 3" else "M2"
        code = f"PFE-{lvl_tag}-{p.id:03d}"

        if p.supervisor_id is not None:
            if lvl_tag == "L3":
                prof_l3_counts[p.supervisor_id] = prof_l3_counts.get(p.supervisor_id, 0) + 1
            else:
                prof_m2_counts[p.supervisor_id] = prof_m2_counts.get(p.supervisor_id, 0) + 1
            prof_codes.setdefault(p.supervisor_id, []).append(code)

        if level == "L3" and lvl_tag != "L3":
            continue
        if level == "M2" and lvl_tag != "M2":
            continue

        if lvl_tag == "L3":
            l3_total += 1
        else:
            m2_total += 1

        if p.team_id and p.team_id in team_members_by_team:
            members = team_members_by_team[p.team_id]
            student_names = " / ".join(_clean_name(m.student.user.full_name) for m in members)
            matricules = " / ".join(m.student.student_number for m in members)
            proj_type_label = f"Groupe ({len(members)})"
        else:
            student_names = _clean_name(p.student.user.full_name) if p.student else ""
            matricules = p.student.student_number if p.student else ""
            proj_type_label = "Individuel"

        avg_pct = (
            round(sum((m.progress_pct or 0) for m in p.milestones) / len(p.milestones))
            if p.milestones
            else 0
        )
        sup_name = _clean_name(p.supervisor.user.full_name) if p.supervisor else "En attente"
        sup_load = (
            f"{p.supervisor.current_supervision_count} / {p.supervisor.maximum_supervision_capacity}"
            if p.supervisor
            else "—"
        )
        enriched_rows.append(
            (
                (0 if lvl_tag == "L3" else 1, (p.student.specialization if p.student else ""), p.id),
                [
                    code,
                    lvl,
                    p.student.specialization if p.student else "",
                    p.title,
                    p.domain,
                    student_names,
                    matricules,
                    proj_type_label,
                    sup_name,
                    sup_load,
                    f"{avg_pct}%",
                    status_fr.get(p.status, p.status),
                    "Oui" if p.defense_eligible else "Non",
                ],
            )
        )

    enriched_rows.sort(key=lambda x: x[0])
    proj_table_rows = [r[1] for r in enriched_rows]

    wb = Workbook()
    ws1 = wb.active
    ws1.title = "Projets PFE (L3 & M2)"
    lvl_title = (
        "LICENCE 3 UNIQUEMENT"
        if level == "L3"
        else "MASTER 2 UNIQUEMENT"
        if level == "M2"
        else "LICENCE 3 & MASTER 2"
    )
    _style_xlsx_sheet(
        ws1,
        title_text=f"PFE CONNECT — ÉTAT COMPLET DES PROJETS PFE ({lvl_title})",
        subtitle_text=f"Total affiché : {len(proj_table_rows)} projet(s)  |  Licence 3 : {l3_total}  |  Master 2 : {m2_total}  |  Enseignants du département : {len(professors)}",
        headers=[
            "Code Projet",
            "Niveau",
            "Spécialité",
            "Titre du Projet",
            "Domaine",
            "Étudiant(s) / Groupe",
            "Matricule(s)",
            "Type",
            "Encadrant",
            "Charge Encadrant",
            "Avancement",
            "Statut",
            "Éligible Soutenance",
        ],
        rows=proj_table_rows,
        col_widths=[15, 13, 32, 46, 26, 28, 18, 14, 24, 17, 13, 20, 17],
        center_cols={1, 2, 7, 8, 10, 11, 12, 13},
    )

    # Sheet 2: Complete Per-Professor Workload Breakdown
    ws2 = wb.create_sheet(title="Charge Enseignants")
    sorted_profs = sorted(
        professors,
        key=lambda pr: (-(prof_l3_counts.get(pr.id, 0) + prof_m2_counts.get(pr.id, 0)), _clean_name(pr.user.full_name)),
    )
    prof_rows = []
    for pr in sorted_profs:
        c_l3 = prof_l3_counts.get(pr.id, 0)
        c_m2 = prof_m2_counts.get(pr.id, 0)
        tot = c_l3 + c_m2
        rem = max(0, pr.maximum_supervision_capacity - tot)
        codes_str = ", ".join(prof_codes.get(pr.id, [])) or "Aucun"
        prof_rows.append(
            [
                _clean_name(pr.user.full_name),
                pr.academic_grade,
                pr.academic_specialization,
                c_l3,
                c_m2,
                tot,
                pr.maximum_supervision_capacity,
                rem,
                codes_str,
                "Oui" if pr.availability else "Non",
            ]
        )

    last_prof_row = 3 + len(prof_rows)
    totals = [
        "TOTAL DÉPARTEMENT",
        f"{len(prof_rows)} enseignants",
        "",
        f"=SUM(D4:D{last_prof_row})",
        f"=SUM(E4:E{last_prof_row})",
        f"=SUM(F4:F{last_prof_row})",
        f"=SUM(G4:G{last_prof_row})",
        f"=SUM(H4:H{last_prof_row})",
        "",
        "",
    ]
    _style_xlsx_sheet(
        ws2,
        title_text="PFE CONNECT — RÉCAPITULATIF DES PROJETS PAR ENSEIGNANT",
        subtitle_text="Nombre exact de projets encadrés en Licence 3, Master 2, total, capacité maximale et codes projets attribués",
        headers=[
            "Enseignant",
            "Grade",
            "Spécialisation",
            "Projets L3",
            "Projets M2",
            "Total Projets",
            "Capacité Max",
            "Places Libres",
            "Codes Projets Encadrés",
            "Disponible",
        ],
        rows=prof_rows,
        col_widths=[26, 25, 42, 13, 13, 14, 14, 14, 34, 13],
        center_cols={4, 5, 6, 7, 8, 10},
        totals_row=totals,
    )

    db.add(
        AuditLog(
            user_id=admin.id,
            action="COMPLETE_PROJECTS_XLSX_EXPORTED",
            entity_type="Report",
            entity_id=None,
            details={"level": level, "projects_count": len(proj_table_rows), "professors_count": len(prof_rows)},
        )
    )
    db.commit()

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    fname_suffix = "_L3" if level == "L3" else "_M2" if level == "M2" else "_complet_L3_M2"
    filename = f"etat_projets_pfe{fname_suffix}.xlsx"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/schedule.xlsx")
def export_defense_schedule_xlsx(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> StreamingResponse:
    """Styled native Excel (.xlsx) export of the defense schedule."""
    from openpyxl import Workbook

    schedule_data = get_persisted_schedule(db)
    rows = []
    for item in schedule_data["scheduled_defenses"]:
        jury_str = " | ".join(
            f"{m['role']}: {_clean_name(m['professor_name'])} ({m['compatibility_score']}%)"
            for m in item["jury_members"]
        )
        rows.append(
            [
                item["date"],
                f"{item['start_time']} - {item['end_time']}",
                item["room_name"],
                f"PFE-{item['project_id']:03d}",
                item["project_title"],
                _clean_name(item["student_name"]),
                item["domain"],
                _clean_name(item["supervisor_name"]) or "Non assigné",
                jury_str,
            ]
        )
    wb = Workbook()
    ws = wb.active
    ws.title = "Planning Soutenances"
    _style_xlsx_sheet(
        ws,
        title_text="PFE CONNECT — PLANNING OFFICIEL DES SOUTENANCES & JURYS",
        subtitle_text=f"Total soutenances planifiées : {len(rows)}",
        headers=[
            "Date",
            "Créneau",
            "Salle",
            "Code Projet",
            "Titre du Projet",
            "Étudiant",
            "Domaine",
            "Encadrant",
            "Commission du Jury",
        ],
        rows=rows,
        col_widths=[14, 16, 18, 14, 42, 24, 24, 24, 46],
        center_cols={1, 2, 3, 4},
    )
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="planning_soutenances_pfe.xlsx"'},
    )


@router.get("/grades.xlsx")
def export_official_grades_pv_xlsx(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> StreamingResponse:
    """Styled native Excel (.xlsx) Procès-Verbal of defense grades and mentions."""
    from openpyxl import Workbook

    results = (
        db.query(DefenseResult)
        .options(
            joinedload(DefenseResult.project).joinedload(Project.student).joinedload(Student.user),
            joinedload(DefenseResult.project).joinedload(Project.supervisor).joinedload(Professor.user),
        )
        .order_by(DefenseResult.project_id)
        .all()
    )
    rows = []
    for r in results:
        p = r.project
        rows.append(
            [
                f"PFE-{p.id:03d}",
                p.title,
                _clean_name(p.student.user.full_name) if p.student else "",
                p.student.student_number if p.student else "",
                p.student.specialization if p.student else "",
                _clean_name(p.supervisor.user.full_name) if p.supervisor else "—",
                round(r.final_score, 2),
                r.mention,
                "Validé & Publié" if r.status == "APPROVED" else "Provisoire",
            ]
        )
    wb = Workbook()
    ws = wb.active
    ws.title = "PV Notes Soutenances"
    _style_xlsx_sheet(
        ws,
        title_text="PFE CONNECT — PROCÈS-VERBAL DES NOTES DE SOUTENANCES",
        subtitle_text=f"Total dossiers évalués : {len(rows)}",
        headers=[
            "Code Projet",
            "Titre du Projet",
            "Étudiant",
            "Matricule",
            "Spécialité",
            "Encadrant",
            "Note Finale (/20)",
            "Mention",
            "Statut",
        ],
        rows=rows,
        col_widths=[14, 42, 24, 16, 30, 24, 16, 18, 18],
        center_cols={1, 4, 7, 8, 9},
    )
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="pv_notes_soutenances_pfe.xlsx"'},
    )


@router.get("/students.xlsx")
def export_students_xlsx(
    level: str = Query(default="ALL", pattern="^(ALL|L3|M2)$"),
    supervision: str = Query(default="ALL", pattern="^(ALL|SUPERVISED|UNSUPERVISED)$"),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> StreamingResponse:
    """Styled native Excel (.xlsx) export of enrolled students with specialization & supervision status."""
    from openpyxl import Workbook

    students = (
        db.query(Student)
        .options(joinedload(Student.user))
        .order_by(Student.specialization.asc(), Student.student_number.asc())
        .all()
    )
    projects = (
        db.query(Project)
        .options(joinedload(Project.supervisor).joinedload(Professor.user))
        .all()
    )
    team_members = db.query(TeamMember).all()

    proj_by_team: dict[int, Project] = {}
    proj_by_student: dict[int, Project] = {}
    for p in projects:
        proj_by_student[p.student_id] = p
        if p.team_id is not None:
            proj_by_team[p.team_id] = p
    for tm in team_members:
        if tm.team_id in proj_by_team and tm.student_id not in proj_by_student:
            proj_by_student[tm.student_id] = proj_by_team[tm.team_id]

    rows = []
    for st in students:
        spec_txt = f"{st.academic_year or ''} {st.specialization or ''}".lower()
        st_level = "L3" if ("licence" in spec_txt or "l3" in spec_txt) else "M2"
        if level != "ALL" and st_level != level:
            continue
        proj = proj_by_student.get(st.id)
        has_sup = bool(proj and proj.supervisor_id)
        if supervision == "SUPERVISED" and not has_sup:
            continue
        if supervision == "UNSUPERVISED" and has_sup:
            continue
        sup_name = (
            _clean_name(proj.supervisor.user.full_name)
            if (proj and proj.supervisor and proj.supervisor.user)
            else "—"
        )
        rows.append(
            [
                len(rows) + 1,
                st.student_number or "",
                _clean_name(st.user.full_name) if st.user else "",
                st.user.email if st.user else "",
                "Licence 3" if st_level == "L3" else "Master 2",
                st.specialization or "",
                "Encadré" if has_sup else "En attente",
                proj.title if proj else "—",
                sup_name,
            ]
        )

    wb = Workbook()
    ws = wb.active
    ws.title = "Étudiants PFE"
    filter_desc = f"Niveau : {level} · Filtre encadrement : {supervision} · Total : {len(rows)} étudiant(s)"
    _style_xlsx_sheet(
        ws,
        title_text="PFE CONNECT — LISTE OFFICIELLE DES ÉTUDIANTS INSCRITS",
        subtitle_text=filter_desc,
        headers=[
            "N°",
            "Matricule",
            "Nom & Prénom",
            "E-mail",
            "Niveau",
            "Parcours / Spécialité",
            "Encadrement",
            "Projet PFE",
            "Encadrant",
        ],
        rows=rows,
        col_widths=[7, 18, 28, 30, 13, 36, 15, 42, 24],
        center_cols={1, 2, 5, 7},
    )
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    suffix = f"_{level.lower()}" if level != "ALL" else ""
    if supervision == "UNSUPERVISED":
        suffix += "_sans_encadrant"
    elif supervision == "SUPERVISED":
        suffix += "_encadres"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="liste_etudiants_pfe{suffix}.xlsx"'},
    )


@router.get("/professors.xlsx")
def export_professors_xlsx(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> StreamingResponse:
    """Styled native Excel (.xlsx) export of department professors, supervision capacities, topics & juries."""
    from openpyxl import Workbook

    professors = (
        db.query(Professor)
        .options(joinedload(Professor.user))
        .all()
    )
    professors.sort(key=lambda p: (_clean_name(p.user.full_name).lower() if p.user else ""))

    topic_counts: dict[int, int] = {}
    for (pid,) in db.query(ProjectTopic.professor_id).all():
        topic_counts[pid] = topic_counts.get(pid, 0) + 1

    jury_counts: dict[int, int] = {}
    for (pid,) in db.query(JuryAssignment.professor_id).all():
        jury_counts[pid] = jury_counts.get(pid, 0) + 1

    rows = []
    for idx, prof in enumerate(professors, start=1):
        free_slots = max(0, (prof.maximum_supervision_capacity or 0) - (prof.current_supervision_count or 0))
        rows.append(
            [
                idx,
                _clean_name(prof.user.full_name) if prof.user else "",
                prof.user.email if prof.user else "",
                prof.academic_grade or "",
                prof.academic_specialization or "",
                topic_counts.get(prof.id, 0),
                prof.current_supervision_count or 0,
                prof.maximum_supervision_capacity or 0,
                free_slots,
                f"{jury_counts.get(prof.id, 0)} / {prof.maximum_jury_capacity or 0}",
                "Disponible" if prof.availability else "Indisponible",
                "Oui" if prof.is_jury_eligible else "Non",
            ]
        )

    wb = Workbook()
    ws = wb.active
    ws.title = "Enseignants PFE"
    _style_xlsx_sheet(
        ws,
        title_text="PFE CONNECT — LISTE DES ENSEIGNANTS & CAPACITÉS D'ENCADREMENT",
        subtitle_text=f"Total enseignants : {len(rows)}",
        headers=[
            "N°",
            "Nom & Prénom",
            "E-mail",
            "Grade",
            "Spécialisation",
            "Sujets Proposés",
            "Encadrements Actuels",
            "Capacité Max",
            "Places Libres",
            "Jurys Affectés",
            "Disponibilité",
            "Éligible Jury",
        ],
        rows=rows,
        col_widths=[7, 26, 30, 22, 34, 16, 18, 14, 14, 15, 14, 14],
        center_cols={1, 6, 7, 8, 9, 10, 11, 12},
    )
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="liste_enseignants_pfe.xlsx"'},
    )


@router.get("/topics.xlsx")
def export_topics_xlsx(
    status: str = Query(default="ALL", pattern="^(ALL|OPEN|FILLED|CLOSED)$"),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> StreamingResponse:
    """Styled native Excel (.xlsx) export of proposed PFE topics with codes, supervisors & status."""
    from openpyxl import Workbook

    q = (
        db.query(ProjectTopic)
        .options(
            joinedload(ProjectTopic.professor).joinedload(Professor.user),
            joinedload(ProjectTopic.target_programs),
        )
    )
    if status != "ALL":
        q = q.filter(ProjectTopic.status == status)
    topics = q.all()

    def _code_sort_key(tp: ProjectTopic):
        m = re.search(r"(\d+)", tp.code or "")
        return (int(m.group(1)) if m else 999999, tp.id)

    topics.sort(key=_code_sort_key)

    status_labels = {
        TopicStatus.OPEN.value: "Ouvert",
        TopicStatus.FILLED.value: "Pourvu",
        TopicStatus.CLOSED.value: "Clôturé",
    }

    rows = []
    for tp in topics:
        target_label = (
            tp.preferred_student_profile
            or ", ".join(p.name for p in (tp.target_programs or []))
            or "—"
        )
        team_bounds = (
            f"{tp.min_team_size}"
            if tp.min_team_size == tp.max_team_size
            else f"{tp.min_team_size} à {tp.max_team_size}"
        )
        rows.append(
            [
                tp.code or f"projet-{tp.id}",
                tp.title,
                tp.domain or "",
                _clean_name(tp.professor.user.full_name) if (tp.professor and tp.professor.user) else "—",
                target_label,
                team_bounds,
                status_labels.get(tp.status, tp.status),
                ", ".join((tp.required_skills or [])[:6]),
            ]
        )

    wb = Workbook()
    ws = wb.active
    ws.title = "Sujets Proposés"
    _style_xlsx_sheet(
        ws,
        title_text="PFE CONNECT — CATALOGUE DES SUJETS PFE PROPOSÉS",
        subtitle_text=f"Filtre statut : {status} · Total sujets : {len(rows)}",
        headers=[
            "Code",
            "Titre du Sujet",
            "Domaine",
            "Enseignant",
            "Parcours Ciblés",
            "Équipe",
            "Statut",
            "Compétences Clés",
        ],
        rows=rows,
        col_widths=[14, 48, 26, 24, 34, 12, 13, 36],
        center_cols={1, 6, 7},
    )
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    suffix = f"_{status.lower()}" if status != "ALL" else ""
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="catalogue_sujets_pfe{suffix}.xlsx"'},
    )


@router.get("/grades.csv")
def export_official_grades_pv_csv(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> StreamingResponse:
    """Export official Procès-Verbal (PV) of defense grades and mentions for Excel/department archive."""
    results = (
        db.query(DefenseResult)
        .options(
            joinedload(DefenseResult.project).joinedload(Project.student).joinedload(Student.user),
            joinedload(DefenseResult.project).joinedload(Project.supervisor).joinedload(Professor.user),
        )
        .order_by(DefenseResult.project_id)
        .all()
    )
    assignments = (
        db.query(JuryAssignment)
        .options(joinedload(JuryAssignment.room), joinedload(JuryAssignment.defense_slot))
        .all()
    )
    slot_by_proj = {a.project_id: a for a in assignments}

    output = io.StringIO()
    output.write("\ufeff")
    writer = csv.writer(output, delimiter=";")
    writer.writerow(
        [
            "ID Projet",
            "Titre du Projet",
            "Étudiant(s)",
            "Encadrant",
            "Date Soutenance",
            "Salle",
            "Note Finale (/20)",
            "Mention",
            "Statut Validation",
        ]
    )
    for res in results:
        p = res.project
        assign = slot_by_proj.get(p.id)
        students_str = ", ".join(p.team_member_names) if p.team_member_names else p.student.user.full_name
        writer.writerow(
            [
                p.id,
                p.title,
                students_str,
                p.supervisor.user.full_name if p.supervisor else "—",
                assign.defense_slot.date.isoformat() if assign else "—",
                assign.room.name if assign else "—",
                f"{res.final_score:.2f}",
                res.mention,
                res.status,
            ]
        )
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="pv_notes_soutenances_pfe.csv"'},
    )


@router.get("/templates/{kind}.csv")
def download_import_template_csv(
    kind: str,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> StreamingResponse:
    """Generate CSV import template with comprehensive examples and instructions."""
    output = io.StringIO()
    output.write("\ufeff")  # UTF-8 BOM for Excel compatibility
    writer = csv.writer(output, delimiter=";")
    
    if kind == "topics":
        # Header with field descriptions
        writer.writerow(["# MODÈLE D'IMPORT - SUJETS DE PFE"])
        writer.writerow(["# Consignes : Supprimer les lignes de commentaires (commençant par #) avant l'import"])
        writer.writerow(["# Séparateur : point-virgule (;) | Encodage : UTF-8"])
        writer.writerow([])
        writer.writerow(
            [
                "title",
                "description",
                "domain",
                "professor_email",
                "required_skills",
                "required_technologies",
                "preferred_student_profile",
                "available_capacity",
            ]
        )
        writer.writerow(["# Exemples d'import :"])
        writer.writerow(
            [
                "Système de recommandation intelligent pour e-commerce",
                "Développement d'un moteur de recommandation basé sur le filtrage collaboratif et l'analyse des comportements utilisateurs. Intégration d'algorithmes de Machine Learning pour personnaliser les suggestions.",
                "Intelligence Artificielle",
                "amina.mansouri@univ-pfe.dz",
                "Python, Machine Learning, Pandas, NumPy",
                "Scikit-learn, TensorFlow, Flask, MongoDB",
                "Master 2 — Intelligence Artificielle (IA)",
                "2",
            ]
        )
        writer.writerow(
            [
                "Application mobile de gestion de santé personnelle",
                "Conception et développement d'une application mobile cross-platform permettant le suivi des données de santé (activité physique, nutrition, sommeil). Intégration avec objets connectés.",
                "Génie Logiciel",
                "samira.ouali@univ-pfe.dz",
                "React Native, JavaScript, API REST, UX/UI Design",
                "React Native, Node.js, Express, PostgreSQL",
                "Master 2 — Génie Logiciel (GL)",
                "1",
            ]
        )
        writer.writerow(
            [
                "Plateforme IoT pour agriculture intelligente",
                "Système de surveillance et d'automatisation agricole basé sur l'IoT. Collecte de données environnementales (température, humidité, qualité du sol) et contrôle intelligent de l'irrigation.",
                "Systèmes Embarqués",
                "nabil.khelifi@univ-pfe.dz",
                "IoT, Arduino/Raspberry Pi, Réseaux de capteurs, Python",
                "MQTT, Arduino, Raspberry Pi, InfluxDB, Grafana",
                "Licence 3 — Systèmes d'Information (SI)",
                "3",
            ]
        )
        fname = "modele_import_sujets_pfe.csv"
        
    elif kind == "students":
        writer.writerow(["# MODÈLE D'IMPORT - ÉTUDIANTS"])
        writer.writerow(["# Consignes : Un étudiant par ligne | Mot de passe par défaut : Student123!"])
        writer.writerow(["# Les compétences techniques doivent être séparées par des virgules"])
        writer.writerow([])
        writer.writerow(
            [
                "full_name",
                "email",
                "student_number",
                "academic_year",
                "specialization",
                "technical_skills",
            ]
        )
        writer.writerow(["# Exemples d'import :"])
        writer.writerow(
            [
                "Ahmed Benali",
                "ahmed.benali@univ-pfe.dz",
                "2026INFO001",
                "Master 2 - 2026/2027",
                "Master 2 — Intelligence Artificielle (IA)",
                "Python, Machine Learning, Deep Learning, TensorFlow, PyTorch",
            ]
        )
        writer.writerow(
            [
                "Fatima Zohra Mansouri",
                "fatima.mansouri@univ-pfe.dz",
                "2026INFO002",
                "Master 2 - 2026/2027",
                "Master 2 — Génie Logiciel (GL)",
                "Java, Spring Boot, React, PostgreSQL, Docker, Kubernetes",
            ]
        )
        writer.writerow(
            [
                "Karim Hamidi",
                "karim.hamidi@univ-pfe.dz",
                "2026INFO101",
                "Licence 3 - 2026/2027",
                "Licence 3 — Systèmes d'Information (SI)",
                "JavaScript, Node.js, Express, MongoDB, HTML/CSS",
            ]
        )
        writer.writerow(
            [
                "Amina Khelifi",
                "amina.khelifi@univ-pfe.dz",
                "2026INFO102",
                "Licence 3 - 2026/2027",
                "Licence 3 — ISIL",
                "Python, Django, Flask, SQL, Git",
            ]
        )
        fname = "modele_import_etudiants_pfe.csv"
        
    elif kind == "professors":
        writer.writerow(["# MODÈLE D'IMPORT - ENSEIGNANTS"])
        writer.writerow(["# Consignes : Un enseignant par ligne | Mot de passe par défaut : Prof123!"])
        writer.writerow(["# Les domaines et compétences doivent être séparés par des virgules"])
        writer.writerow([])
        writer.writerow(
            [
                "full_name",
                "email",
                "academic_grade",
                "academic_specialization",
                "domains",
                "technical_skills",
                "maximum_supervision_capacity",
                "maximum_jury_capacity",
            ]
        )
        writer.writerow(["# Exemples d'import :"])
        writer.writerow(
            [
                "Dr. Mohamed Belkacem",
                "mohamed.belkacem@univ-pfe.dz",
                "Maître de Conférences A",
                "Intelligence Artificielle & Machine Learning",
                "Intelligence Artificielle, Data Science, Vision par Ordinateur",
                "Python, TensorFlow, PyTorch, Scikit-learn, OpenCV, Pandas",
                "5",
                "6",
            ]
        )
        writer.writerow(
            [
                "Pr. Sarah Djebbar",
                "sarah.djebbar@univ-pfe.dz",
                "Professeur",
                "Génie Logiciel & Architectures Distribuées",
                "Génie Logiciel, Systèmes Distribués, Cloud Computing",
                "Java, Spring, Microservices, Docker, Kubernetes, AWS",
                "6",
                "8",
            ]
        )
        writer.writerow(
            [
                "Dr. Yacine Messaoudi",
                "yacine.messaoudi@univ-pfe.dz",
                "Maître de Conférences B",
                "Réseaux & Cybersécurité",
                "Réseaux Informatiques, Cybersécurité, Cryptographie",
                "Python, C, Wireshark, Metasploit, Nmap, Linux",
                "4",
                "5",
            ]
        )
        fname = "modele_import_enseignants_pfe.csv"
        
    elif kind == "rooms":
        writer.writerow(["# MODÈLE D'IMPORT - SALLES DE SOUTENANCE"])
        writer.writerow(["# Consignes : Une salle par ligne | La capacité doit être un nombre entier"])
        writer.writerow([])
        writer.writerow(["name", "capacity", "location"])
        writer.writerow(["# Exemples d'import :"])
        writer.writerow(["Amphithéâtre A", "120", "Bloc Central - Rez-de-chaussée"])
        writer.writerow(["Salle C5", "35", "Bloc Informatique - 1er étage"])
        writer.writerow(["Salle D12", "30", "Bloc Informatique - 2ème étage"])
        writer.writerow(["Salle Conseil", "25", "Administration - 1er étage"])
        writer.writerow(["Laboratoire Réseaux", "20", "Bloc Informatique - Sous-sol"])
        fname = "modele_import_salles_pfe.csv"
        
    elif kind == "groups_topics":
        writer.writerow(["# MODÈLE D'IMPORT - GROUPES, PROJETS & ENCADRANTS"])
        writer.writerow(["# Consignes : Un projet par ligne | Les noms des étudiants doivent être séparés par des virgules"])
        writer.writerow(["# Le superviseur doit être le nom complet de l'enseignant (correspondance automatique)"])
        writer.writerow([])
        writer.writerow(
            [
                "project_code",
                "project_title",
                "project_description",
                "supervisor",
                "students",
                "domain",
                "level",
            ]
        )
        writer.writerow(["# Exemples d'import :"])
        writer.writerow(
            [
                "PFE-2027-IA-001",
                "Système de détection précoce des maladies cardiaques par Deep Learning",
                "Application d'algorithmes de Deep Learning (CNN, LSTM) pour l'analyse de données médicales multi-sources (ECG, imagerie, données cliniques) afin de prédire les risques cardiovasculaires. Développement d'une interface web pour les professionnels de santé.",
                "Dr. Amina Mansouri",
                "Yasmine Amrani, Sofiane Boukhari",
                "Intelligence Artificielle",
                "Master 2",
            ]
        )
        writer.writerow(
            [
                "PFE-2027-GL-001",
                "Plateforme collaborative de gestion de projets agiles",
                "Conception et développement d'une plateforme web complète de gestion de projets avec méthodologie Scrum/Kanban. Fonctionnalités : backlog, sprints, burndown charts, collaboration temps réel, intégration Git. Architecture microservices.",
                "Dr. Samira Ouali",
                "Rania Hamdi, Mehdi Khelifi, Amina Zouaoui",
                "Génie Logiciel",
                "Master 2",
            ]
        )
        writer.writerow(
            [
                "PFE-2027-SI-001",
                "Application mobile de gestion de bibliothèque universitaire",
                "Application mobile hybride permettant la recherche de livres, réservations, prolongations, notifications et gestion du compte lecteur. Intégration avec le système de gestion existant via API REST.",
                "Dr. Nabil Khelifi",
                "Omar Benali",
                "Systèmes d'Information",
                "Licence 3",
            ]
        )
        writer.writerow(
            [
                "PFE-2027-CS-001",
                "Système de détection d'intrusions réseau basé sur l'IA",
                "Développement d'un IDS (Intrusion Detection System) utilisant le Machine Learning pour identifier les anomalies et attaques réseau en temps réel. Analyse de trafic, détection de patterns malveillants, alertes automatisées.",
                "Dr. Yacine Messaoudi",
                "Karim Ferhat, Sara Belaid",
                "Cybersécurité",
                "Master 2",
            ]
        )
        fname = "modele_import_groupes_projets_pfe.csv"
        
    else:
        raise HTTPException(
            status_code=404,
            detail="Modèle introuvable (utilisez 'topics', 'students', 'professors', 'rooms' ou 'groups_topics').",
        )
    
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


@router.get("/templates/{kind}.xlsx")
def download_import_template_xlsx(
    kind: str,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> StreamingResponse:
    """Download a clean styled Excel (.xlsx) import template for students, professors, topics, or rooms."""
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.utils import get_column_letter

    specs = {
        "students": (
            "modele_import_etudiants.xlsx",
            ["full_name", "email", "student_number", "academic_year", "specialization", "technical_skills"],
            [
                [
                    "Amine Bouzidi",
                    "amine.bouzidi.new@univ-pfe.dz",
                    "2026INFO901",
                    "Master 2 - 2026/2027",
                    "Master 2 — Intelligence Artificielle (IA)",
                    "Python, PyTorch, SQL",
                ],
                [
                    "Ines Benali",
                    "ines.benali.new@univ-pfe.dz",
                    "2026INFO902",
                    "Licence 3 - 2026/2027",
                    "Licence 3 — ISIL (Ingénierie des SI et du Logiciel)",
                    "React, FastAPI, PostgreSQL",
                ],
            ],
            [24, 30, 16, 22, 42, 30],
        ),
        "professors": (
            "modele_import_enseignants.xlsx",
            [
                "full_name",
                "email",
                "academic_grade",
                "academic_specialization",
                "domains",
                "technical_skills",
                "maximum_supervision_capacity",
                "maximum_jury_capacity",
            ],
            [
                [
                    "Dr. Riadh Mansour",
                    "riadh.mansour@univ-pfe.dz",
                    "Maître de Conférences A",
                    "Systèmes Distribués & Cloud",
                    "Systèmes Distribués, Cloud Computing",
                    "Docker, Kubernetes, Go",
                    4,
                    5,
                ]
            ],
            [24, 28, 24, 32, 30, 28, 16, 16],
        ),
        "topics": (
            "modele_import_sujets.xlsx",
            [
                "title",
                "description",
                "domain",
                "professor_email",
                "required_skills",
                "required_technologies",
                "preferred_student_profile",
                "available_capacity",
            ],
            [
                [
                    "Plateforme d'analyse de documents académiques",
                    "Extraction de mots-clés et recherche sémantique hors-ligne pour les mémoires universitaires.",
                    "Intelligence Artificielle",
                    "amina.mansouri@univ-pfe.dz",
                    "NLP, Machine Learning",
                    "Python, FastAPI, React",
                    "Destiné à : master2_ia",
                    1,
                ]
            ],
            [36, 48, 24, 28, 26, 26, 24, 14],
        ),
        "rooms": (
            "modele_import_salles.xlsx",
            ["name", "capacity", "location"],
            [
                ["Salle C5", 35, "Bloc Informatique"],
                ["Salle de Conférences B2", 60, "Bloc Pédagogique"],
            ],
            [26, 14, 28],
        ),
        "groups_topics": (
            "modele_import_groupes_projets.xlsx",
            [
                "project_code",
                "project_title",
                "project_description",
                "supervisor",
                "students",
                "domain",
                "level",
            ],
            [
                [
                    "PFE-2027-IA-001",
                    "Système de détection précoce des maladies cardiaques par Deep Learning",
                    "Application d'algorithmes de Deep Learning (CNN, LSTM) pour l'analyse de données médicales multi-sources (ECG, imagerie, données cliniques) afin de prédire les risques cardiovasculaires. Développement d'une interface web interactive pour les professionnels de santé.",
                    "Dr. Amina Mansouri",
                    "Yasmine Amrani, Sofiane Boukhari",
                    "Intelligence Artificielle",
                    "Master 2",
                ],
                [
                    "PFE-2027-GL-001",
                    "Plateforme collaborative de gestion de projets agiles",
                    "Conception et développement d'une plateforme web complète de gestion de projets avec méthodologie Scrum/Kanban. Fonctionnalités : backlog, sprints, burndown charts, collaboration temps réel, intégration Git. Architecture microservices avec React et FastAPI.",
                    "Dr. Samira Ouali",
                    "Rania Hamdi, Mehdi Khelifi, Amina Zouaoui",
                    "Génie Logiciel",
                    "Master 2",
                ],
                [
                    "PFE-2027-SI-001",
                    "Application mobile de gestion de bibliothèque universitaire",
                    "Application mobile hybride (React Native) permettant la recherche de livres, réservations, prolongations, notifications push et gestion du compte lecteur. Intégration avec le système de gestion existant via API REST sécurisée.",
                    "Dr. Nabil Khelifi",
                    "Omar Benali",
                    "Systèmes d'Information",
                    "Licence 3",
                ],
                [
                    "PFE-2027-CS-001",
                    "Système de détection d'intrusions réseau basé sur l'Intelligence Artificielle",
                    "Développement d'un IDS (Intrusion Detection System) utilisant le Machine Learning pour identifier les anomalies et attaques réseau en temps réel. Analyse de trafic, détection de patterns malveillants, alertes automatisées et tableau de bord de monitoring.",
                    "Dr. Yacine Messaoudi",
                    "Karim Ferhat, Sara Belaid",
                    "Cybersécurité",
                    "Master 2",
                ],
            ],
            [18, 45, 70, 26, 38, 28, 14],
        ),
    }
    if kind not in specs:
        raise HTTPException(
            status_code=404,
            detail="Modèle introuvable (utilisez 'students', 'professors', 'topics', 'rooms' ou 'groups_topics').",
        )

    fname, headers, sample_rows, widths = specs[kind]
    
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill, Border, Side
    from openpyxl.utils import get_column_letter
    
    wb = Workbook()
    ws = wb.active
    
    # Determine title based on kind
    titles = {
        "students": "MODÈLE D'IMPORT - ÉTUDIANTS (L3 / M2)",
        "professors": "MODÈLE D'IMPORT - ENSEIGNANTS",
        "topics": "MODÈLE D'IMPORT - SUJETS PFE",
        "rooms": "MODÈLE D'IMPORT - SALLES DE SOUTENANCE",
        "groups_topics": "MODÈLE D'IMPORT - GROUPES, PROJETS & ENCADRANTS",
    }
    
    subtitles = {
        "students": "Format : Un étudiant par ligne  |  Mot de passe par défaut : Student123!  |  Encodage : UTF-8",
        "professors": "Format : Un enseignant par ligne  |  Mot de passe par défaut : Prof123!  |  Capacités configurables",
        "topics": "Format : Un sujet PFE par ligne  |  Domaines académiques requis  |  Compétences techniques séparées par virgules",
        "rooms": "Format : Une salle par ligne  |  Capacité en nombre d'étudiants  |  Localisation précise requise",
        "groups_topics": f"Format : Un projet par ligne  |  Étudiants séparés par virgules (1-4 max)  |  {len(sample_rows)} exemples fournis",
    }
    
    ws.title = "Import PFE"
    
    n_cols = len(headers)
    last_col = get_column_letter(n_cols)
    
    # Color scheme (matching the official export reports)
    navy_fill = PatternFill("solid", fgColor="2C4B7C")
    sub_fill = PatternFill("solid", fgColor="EFF6FF")
    head_fill = PatternFill("solid", fgColor="374A67")
    zebra_fill = PatternFill("solid", fgColor="F8FAFC")
    white_fill = PatternFill("solid", fgColor="FFFFFF")
    
    thin_side = Side(style="thin", color="CBD5E1")
    border = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)
    
    # Row 1: Title banner (merged across all columns)
    ws.merge_cells(f"A1:{last_col}1")
    c1 = ws["A1"]
    c1.value = titles.get(kind, "MODÈLE D'IMPORT")
    c1.font = Font(name="Calibri", size=14, bold=True, color="FFFFFF")
    c1.fill = navy_fill
    c1.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[1].height = 32
    
    # Row 2: Subtitle/Instructions (merged across all columns)
    ws.merge_cells(f"A2:{last_col}2")
    c2 = ws["A2"]
    c2.value = subtitles.get(kind, "Modèle d'import pour PFE CONNECT")
    c2.font = Font(name="Calibri", size=10, italic=True, color="1E3A5F")
    c2.fill = sub_fill
    c2.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[2].height = 24
    
    # Row 3: Column headers
    ws.row_dimensions[3].height = 28
    for idx, h in enumerate(headers, 1):
        cell = ws.cell(row=3, column=idx, value=h)
        cell.font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
        cell.fill = head_fill
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = border
        ws.column_dimensions[get_column_letter(idx)].width = widths[idx - 1]
    
    # Data rows with zebra striping (starting from row 4)
    for r_idx, row_vals in enumerate(sample_rows, 4):
        # Alternate row colors
        row_fill = zebra_fill if r_idx % 2 == 0 else white_fill
        
        for c_idx, v in enumerate(row_vals, 1):
            cell = ws.cell(row=r_idx, column=c_idx, value=v)
            cell.font = Font(name="Calibri", size=10, color="1F2937")
            cell.alignment = Alignment(horizontal="left", vertical="top", wrap_text=True)
            cell.fill = row_fill
            cell.border = border
        
        # Adjust row height for groups_topics
        if kind == "groups_topics":
            ws.row_dimensions[r_idx].height = 65
        elif kind in ("topics", "professors"):
            ws.row_dimensions[r_idx].height = 35
        else:
            ws.row_dimensions[r_idx].height = 25
    
    # Freeze panes at row 4 (after title, subtitle, and headers)
    ws.freeze_panes = "A4"
    
    # Add auto-filter to headers
    last_data_row = 3 + len(sample_rows)
    ws.auto_filter.ref = f"A3:{last_col}{last_data_row}"

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


def _normalize_header(h: object) -> str:
    s = str(h or "").strip().lower()
    for a, b in [("é", "e"), ("è", "e"), ("ê", "e"), ("à", "a"), ("ô", "o"), ("î", "i"), ("ù", "u")]:
        s = s.replace(a, b)
    return s.replace("-", "_").replace(" ", "_")


_KNOWN_IMPORT_HEADERS = {
    "full_name",
    "nom_complet",
    "nom",
    "email",
    "e_mail",
    "student_number",
    "matricule",
    "project_code",
    "code",
    "project_title",
    "titre",
    "titre_projet",
    "title",
    "name",
    "nom_salle",
    "capacity",
    "capacite",
    "students",
    "etudiants",
    "student1_name",
    "supervisor",
    "encadrant",
    "domain",
    "domaine",
}


def _find_xlsx_header_row_index(all_rows: List[tuple]) -> int:
    """Locate the actual column-header row in an Excel sheet, skipping merged title/instruction banners."""
    scan_limit = min(len(all_rows), 12)
    fallback_idx: Optional[int] = None
    for idx in range(scan_limit):
        row = all_rows[idx]
        non_empty = [str(c).strip() for c in row if c is not None and str(c).strip()]
        if len(non_empty) < 2:
            continue
        if non_empty[0].startswith("#"):
            continue
        norm_cells = {_normalize_header(c) for c in non_empty}
        if norm_cells & _KNOWN_IMPORT_HEADERS:
            return idx
        if fallback_idx is None:
            fallback_idx = idx
    return fallback_idx if fallback_idx is not None else 0


def _parse_uploaded_tabular_file(filename: str, content: bytes) -> List[dict]:
    ext = (filename or "").lower().rsplit(".", 1)[-1] if "." in (filename or "") else ""
    if ext in ("xlsx", "xlsm"):
        from openpyxl import load_workbook

        wb = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
        ws = wb.active
        all_rows = list(ws.iter_rows(values_only=True))
        if len(all_rows) < 2:
            return []
        header_idx = _find_xlsx_header_row_index(all_rows)
        if header_idx + 1 >= len(all_rows):
            return []
        headers = [_normalize_header(c) for c in all_rows[header_idx]]
        parsed: List[dict] = []
        for raw in all_rows[header_idx + 1 :]:
            first_non_empty = next((str(v).strip() for v in raw if v is not None and str(v).strip()), "")
            if not first_non_empty or first_non_empty.startswith("#"):
                continue
            row_dict = {}
            for i, val in enumerate(raw):
                if i < len(headers) and headers[i]:
                    row_dict[headers[i]] = "" if val is None else str(val).strip()
            if any(row_dict.values()):
                parsed.append(row_dict)
        return parsed
    if ext in ("csv", "txt"):
        try:
            text = content.decode("utf-8-sig")
        except UnicodeDecodeError:
            text = content.decode("latin-1", errors="ignore")
        raw_rows = _parse_csv_rows(text)
        return [{_normalize_header(k): v for k, v in r.items()} for r in raw_rows]
    raise HTTPException(
        status_code=400,
        detail="Format non supporté. Veuillez importer un fichier Excel (.xlsx) ou CSV (.csv).",
    )


def _slug_identifier(text: str, fallback: str = "user") -> str:
    slug = re.sub(r"[^a-z0-9]+", ".", (text or "").lower()).strip(".")
    return slug or fallback


def _normalize_person_name(name: str) -> str:
    cleaned = re.sub(r"^(dr|pr|prof)\.?\s+", "", (name or "").strip().lower())
    return " ".join(cleaned.split())


def _split_student_names(raw: str) -> List[str]:
    if not raw:
        return []
    parts = [p.strip() for p in re.split(r"[,/&|،+\n]+", raw) if p.strip()]
    seen: set[str] = set()
    out: List[str] = []
    for p in parts:
        key = " ".join(p.lower().split())
        if key and key not in seen:
            seen.add(key)
            out.append(p[:120])
        if len(out) >= 4:
            break
    return out


def _normalize_import_level(raw_level: str, raw_spec: str) -> tuple[str, str, str]:
    combined = f"{raw_level} {raw_spec}".lower()
    if "l3" in combined or "licence" in combined or "ليسانس" in combined:
        return (
            "L3",
            "Licence 3 - 2026/2027",
            raw_spec.strip()[:120] or "Licence 3 — Systèmes d'Information (SI)",
        )
    return (
        "M2",
        "Master 2 - 2026/2027",
        raw_spec.strip()[:120] or "Master 2 — Intelligence Artificielle (IA)",
    )


def _pick(row: dict, *keys: str) -> str:
    for k in keys:
        val = row.get(k)
        if val is not None and str(val).strip():
            return str(val).strip()
    return ""


class ConfirmImportPayload(BaseModel):
    filename: str = Field(default="import.xlsx", max_length=200)
    rows: List[dict] = Field(default_factory=list)


@router.post("/import/{kind}/preview")
async def preview_tabular_import(
    kind: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Parse an uploaded .xlsx or .csv file and preview VALID, DUPLICATE, and ERROR rows before import."""
    if kind not in ("students", "professors", "topics", "rooms", "groups_topics"):
        raise HTTPException(status_code=400, detail="Type d'import invalide.")

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Le fichier téléversé est vide.")

    rows = _parse_uploaded_tabular_file(file.filename or "import.xlsx", raw_bytes)
    if not rows:
        raise HTTPException(status_code=400, detail="Aucune ligne de données détectée dans le fichier.")

    preview_rows: List[dict] = []
    valid_count = 0
    dup_count = 0
    err_count = 0

    if kind == "students":
        existing_emails = {e[0].lower() for e in db.query(User.email).all()}
        existing_nums = {s[0].lower() for s in db.query(Student.student_number).all()}
        seen_emails: set[str] = set()
        seen_nums: set[str] = set()

        for idx, r in enumerate(rows, start=2):
            full_name = _pick(r, "full_name", "nom", "nom_complet", "etudiant", "name")
            email = _pick(r, "email", "e_mail", "mail").lower()
            student_number = _pick(r, "student_number", "matricule", "student_id", "id")
            academic_year = _pick(r, "academic_year", "niveau", "annee") or "Master 2 - 2026/2027"
            specialization = _pick(r, "specialization", "specialite", "speciality", "parcours") or "Master 2 — Intelligence Artificielle (IA)"
            skills = _split_list(_pick(r, "technical_skills", "competences", "skills"))
            norm = {
                "full_name": full_name[:120],
                "email": email[:160],
                "student_number": student_number[:40],
                "academic_year": academic_year[:40],
                "specialization": specialization[:120],
                "technical_skills": skills,
            }
            if not full_name or "@" not in email or not student_number:
                status, msg = "ERROR", "Nom, e-mail valide et matricule requis"
                err_count += 1
            elif email in existing_emails or student_number.lower() in existing_nums:
                status, msg = "DUPLICATE", "Déjà existant dans la base"
                dup_count += 1
            elif email in seen_emails or student_number.lower() in seen_nums:
                status, msg = "DUPLICATE", "Doublon dans le fichier"
                dup_count += 1
            else:
                status, msg = "VALID", "Prêt à importer"
                seen_emails.add(email)
                seen_nums.add(student_number.lower())
                valid_count += 1
            preview_rows.append({"row_number": idx, "status": status, "message": msg, "normalized": norm})

    elif kind == "professors":
        existing_emails = {e[0].lower() for e in db.query(User.email).all()}
        seen_emails = set()

        for idx, r in enumerate(rows, start=2):
            full_name = _pick(r, "full_name", "nom", "nom_complet", "enseignant", "name")
            email = _pick(r, "email", "e_mail", "mail").lower()
            grade = _pick(r, "academic_grade", "grade") or "Maître de Conférences B"
            spec = _pick(r, "academic_specialization", "specialization", "specialite") or "Informatique"
            domains = _split_list(_pick(r, "domains", "domaines", "department", "departement")) or ["Informatique"]
            skills = _split_list(_pick(r, "technical_skills", "competences", "skills"))
            try:
                max_sup = max(1, min(12, int(_pick(r, "maximum_supervision_capacity", "capacite") or "4")))
            except ValueError:
                max_sup = 4
            try:
                max_jury = max(1, min(15, int(_pick(r, "maximum_jury_capacity", "capacite_jury") or "5")))
            except ValueError:
                max_jury = 5
            norm = {
                "full_name": full_name[:120],
                "email": email[:160],
                "academic_grade": grade[:80],
                "academic_specialization": spec[:180],
                "domains": domains,
                "technical_skills": skills,
                "maximum_supervision_capacity": max_sup,
                "maximum_jury_capacity": max_jury,
            }
            if not full_name or "@" not in email:
                status, msg = "ERROR", "Nom et e-mail valide requis"
                err_count += 1
            elif email in existing_emails:
                status, msg = "DUPLICATE", "E-mail déjà existant dans la base"
                dup_count += 1
            elif email in seen_emails:
                status, msg = "DUPLICATE", "Doublon dans le fichier"
                dup_count += 1
            else:
                status, msg = "VALID", "Prêt à importer"
                seen_emails.add(email)
                valid_count += 1
            preview_rows.append({"row_number": idx, "status": status, "message": msg, "normalized": norm})

    elif kind == "topics":
        existing_titles = {t[0].strip().lower() for t in db.query(ProjectTopic.title).all()}
        seen_titles: set[str] = set()

        for idx, r in enumerate(rows, start=2):
            title = _pick(r, "title", "titre", "sujet")
            desc = _pick(r, "description", "resume", "details")
            domain = _pick(r, "domain", "domaine") or "Informatique"
            prof_email = _pick(r, "professor_email", "email_encadrant", "email").lower()
            skills = _split_list(_pick(r, "required_skills", "competences"))
            tech = _split_list(_pick(r, "required_technologies", "technologies"))
            profile = _pick(r, "preferred_student_profile", "niveau") or "Destiné à : master2_ia"
            try:
                cap = max(1, min(10, int(_pick(r, "available_capacity", "capacite") or "1")))
            except ValueError:
                cap = 1
            norm = {
                "title": title[:220],
                "description": desc,
                "domain": domain[:120],
                "professor_email": prof_email,
                "required_skills": skills,
                "required_technologies": tech,
                "preferred_student_profile": profile[:200],
                "available_capacity": cap,
            }
            if len(title) < 5 or len(desc) < 10:
                status, msg = "ERROR", "Titre (>= 5 car.) et description (>= 10 car.) requis"
                err_count += 1
            elif title.lower() in existing_titles:
                status, msg = "DUPLICATE", "Sujet déjà existant dans le catalogue"
                dup_count += 1
            elif title.lower() in seen_titles:
                status, msg = "DUPLICATE", "Doublon dans le fichier"
                dup_count += 1
            else:
                status, msg = "VALID", "Prêt à importer"
                seen_titles.add(title.lower())
                valid_count += 1
            preview_rows.append({"row_number": idx, "status": status, "message": msg, "normalized": norm})

    elif kind == "rooms":
        existing_rooms = {rm[0].strip().lower() for rm in db.query(Room.name).all()}
        seen_rooms: set[str] = set()

        for idx, r in enumerate(rows, start=2):
            name = _pick(r, "name", "nom", "salle", "room")
            location = _pick(r, "location", "batiment", "bloc", "localisation") or "Bloc Informatique"
            raw_cap = _pick(r, "capacity", "capacite") or "30"
            try:
                cap = int(raw_cap)
            except ValueError:
                cap = -1
            norm = {"name": name[:100], "capacity": cap, "location": location[:160]}
            if len(name) < 2 or cap < 5 or cap > 500:
                status, msg = "ERROR", "Nom de salle valide et capacité (5–500) requis"
                err_count += 1
            elif name.lower() in existing_rooms:
                status, msg = "DUPLICATE", "Salle déjà existante"
                dup_count += 1
            elif name.lower() in seen_rooms:
                status, msg = "DUPLICATE", "Doublon dans le fichier"
                dup_count += 1
            else:
                status, msg = "VALID", "Prêt à importer"
                seen_rooms.add(name.lower())
                valid_count += 1
            preview_rows.append({"row_number": idx, "status": status, "message": msg, "normalized": norm})

    elif kind == "groups_topics":
        existing_project_titles = {t[0].strip().lower() for t in db.query(Project.title).all()}
        active_student_ids = {p[0] for p in db.query(Project.student_id).all()}
        for tm in db.query(TeamMember.student_id, Project.id).join(Project, Project.team_id == TeamMember.team_id).all():
            active_student_ids.add(tm[0])
        students_by_email = {
            u.email.lower(): st
            for st, u in db.query(Student, User).join(User, Student.user_id == User.id).all()
        }
        seen_titles: set[str] = set()
        seen_emails: set[str] = set()

        for idx, r in enumerate(rows, start=2):
            project_code = _pick(
                r, "project_code", "code", "numero_projet", "num_projet", "id_projet", "رقم_المشروع"
            )
            raw_title = _pick(
                r,
                "project_title",
                "title",
                "titre",
                "sujet",
                "projet",
                "اسم_المشروع",
                "عنوان_المشروع",
            )
            stored_title = (
                f"[{project_code}] {raw_title}"[:220]
                if project_code and f"[{project_code.lower()}]" not in raw_title.lower()
                else raw_title[:220]
            )
            domain = _pick(r, "domain", "domaine", "المجال") or "Informatique"
            desc = _pick(
                r, "project_description", "description", "resume", "وصف_المشروع", "الوصف"
            ) or (f"{raw_title} ({domain})" if raw_title else "")
            skills = _split_list(_pick(r, "skills", "technical_skills", "keywords", "competences"))

            raw_level = _pick(r, "level", "niveau", "academic_year", "annee", "المستوى")
            raw_spec = _pick(r, "specialization", "specialite", "parcours", "التخصص")
            level_code, acad_year, spec = _normalize_import_level(raw_level, raw_spec)

            sup_raw = _pick(
                r,
                "supervisor",
                "supervisor_name",
                "encadrant",
                "nom_encadrant",
                "professeur",
                "professor_name",
                "المشرف",
                "الاستاذ",
                "الأستاذ",
            )
            sup_email = _pick(r, "supervisor_email", "email_encadrant", "encadrant_email", "professor_email").lower()
            if "@" in sup_raw and not sup_email:
                sup_email = sup_raw.lower()
                sup_name = ""
            else:
                sup_name = sup_raw

            # Support unified `students` column (comma/slash/pipe separated) OR legacy student1/student2 columns
            unified_students = _split_student_names(
                _pick(
                    r,
                    "students",
                    "student_names",
                    "etudiants",
                    "membres",
                    "equipe",
                    "الطلاب",
                    "اسماء_الطلاب",
                    "أسماء_الطلاب",
                )
            )
            student_entries: List[dict] = []
            if unified_students:
                for s_idx, s_name in enumerate(unified_students, start=1):
                    auto_num = f"{_slug_identifier(project_code, f'CSV{idx:03d}').upper()}-E{s_idx}"[:40]
                    auto_email = f"{_slug_identifier(s_name)}.{idx}.{s_idx}@univ-pfe.dz"[:160]
                    student_entries.append({"name": s_name, "email": auto_email, "number": auto_num})
            else:
                s1_name = _pick(r, "student1_name", "etudiant1_nom", "etudiant_nom", "etudiant", "student_name", "full_name", "nom")
                s1_num_raw = _pick(r, "student1_number", "etudiant1_matricule", "student_number", "matricule")
                s1_email_raw = _pick(r, "student1_email", "etudiant1_email", "student_email", "email").lower()
                if s1_name:
                    s1_num = s1_num_raw or f"CSV{idx:04d}"
                    s1_email = s1_email_raw or f"{_slug_identifier(s1_name)}.{s1_num.lower()}@univ-pfe.dz"
                    student_entries.append({"name": s1_name[:120], "email": s1_email[:160], "number": s1_num[:40]})
                s2_name = _pick(r, "student2_name", "etudiant2_nom", "coequipier_nom", "coequipier")
                s2_num_raw = _pick(r, "student2_number", "etudiant2_matricule", "coequipier_matricule")
                s2_email_raw = _pick(r, "student2_email", "etudiant2_email", "coequipier_email").lower()
                if s2_name:
                    s2_num = s2_num_raw or f"CSV{idx:04d}B"
                    s2_email = s2_email_raw or f"{_slug_identifier(s2_name)}.{s2_num.lower()}@univ-pfe.dz"
                    student_entries.append({"name": s2_name[:120], "email": s2_email[:160], "number": s2_num[:40]})

            norm = {
                "project_code": project_code[:40],
                "project_title": stored_title,
                "raw_title": raw_title[:200],
                "project_description": desc,
                "supervisor": sup_name[:120] or sup_email[:120],
                "supervisor_name": sup_name[:120],
                "supervisor_email": sup_email[:160],
                "students": ", ".join(s["name"] for s in student_entries),
                "student_entries": student_entries,
                "domain": domain[:120],
                "level": level_code,
                "academic_year": acad_year[:40],
                "specialization": spec[:120],
                "skills": skills,
            }

            dup_student = any(
                (st := students_by_email.get(s["email"])) is not None and st.id in active_student_ids
                for s in student_entries
            )
            file_student_emails = [s["email"] for s in student_entries]
            has_dup_in_file_students = len(set(file_student_emails)) != len(file_student_emails) or any(
                em in seen_emails for em in file_student_emails
            )

            if not student_entries or len(raw_title) < 4 or len(desc) < 5:
                status, msg = "ERROR", "Étudiants, titre du projet et description requis"
                err_count += 1
            elif stored_title.lower() in existing_project_titles or dup_student:
                status, msg = "DUPLICATE", "Projet ou étudiant déjà existant dans la base"
                dup_count += 1
            elif stored_title.lower() in seen_titles or has_dup_in_file_students:
                status, msg = "DUPLICATE", "Doublon dans le fichier"
                dup_count += 1
            else:
                has_sup = bool(sup_email or sup_name)
                status, msg = (
                    "VALID",
                    f"Prêt ({level_code} · avec encadrant · éligible soutenance & jury)"
                    if has_sup
                    else f"Prêt ({level_code} · en attente d'encadrant)",
                )
                seen_titles.add(stored_title.lower())
                seen_emails.update(file_student_emails)
                valid_count += 1
            preview_rows.append({"row_number": idx, "status": status, "message": msg, "normalized": norm})

    return {
        "kind": kind,
        "filename": file.filename or "import.xlsx",
        "total_rows": len(preview_rows),
        "valid_count": valid_count,
        "duplicate_count": dup_count,
        "error_count": err_count,
        "rows": preview_rows,
    }


@router.post("/import/{kind}/confirm")
def confirm_tabular_import(
    kind: str,
    payload: ConfirmImportPayload,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Confirm and persist validated rows from the Excel/CSV preview step."""
    if kind not in ("students", "professors", "topics", "rooms", "groups_topics"):
        raise HTTPException(status_code=400, detail="Type d'import invalide.")
    if not payload.rows:
        raise HTTPException(status_code=400, detail="Aucune ligne valide à importer.")

    def _ensure_student(
        full_name: str, email: str, student_number: str, academic_year: str, specialization: str, skills: List[str], pw_hash: str
    ) -> Optional[Student]:
        existing_u = db.query(User).filter(User.email == email).first()
        if existing_u:
            return db.query(Student).options(joinedload(Student.user)).filter(Student.user_id == existing_u.id).first()
        existing_by_num = (
            db.query(Student).options(joinedload(Student.user)).filter(Student.student_number == student_number).first()
        )
        if existing_by_num:
            return existing_by_num
        u = User(
            full_name=full_name[:120],
            email=email[:160],
            password_hash=pw_hash,
            role=UserRole.STUDENT.value,
            department_id=dept.id if dept else None,
        )
        db.add(u)
        db.flush()
        prog_id, lvl_id = (
            resolve_student_program_and_level(db, dept.id, specialization, academic_year)
            if dept is not None
            else (None, None)
        )
        st = Student(
            user_id=u.id,
            student_number=student_number[:40],
            department_id=dept.id,
            program_id=prog_id,
            level_id=lvl_id,
            academic_year=academic_year[:40],
            specialization=specialization[:120],
            technical_skills=list(dict.fromkeys(s.strip() for s in skills if s and s.strip())),
            research_interests=[],
            profile_visibility=ProjectVisibility.PUBLIC.value,
        )
        db.add(st)
        db.flush()
        sync_student_taxonomies(db, st)
        return st

    dept = (
        db.query(Department).filter(Department.id == admin.department_id).first()
        if admin.department_id is not None
        else None
    )
    if not dept:
        dept = (
            db.query(Department).filter(Department.is_active.is_(True)).order_by(Department.id).first()
            or db.query(Department).order_by(Department.id).first()
        )
    imported = 0
    skipped = 0

    if kind == "students":
        if not dept:
            raise HTTPException(status_code=400, detail="Département introuvable.")
        pw_hash = hash_password("Student123!")
        for r in payload.rows:
            email = (r.get("email") or "").strip().lower()
            snum = (r.get("student_number") or "").strip()
            fname = (r.get("full_name") or "").strip()
            if not fname or "@" not in email or not snum:
                skipped += 1
                continue
            if (
                db.query(User).filter(User.email == email).first()
                or db.query(Student).filter(Student.student_number == snum).first()
            ):
                skipped += 1
                continue
            u = User(full_name=fname[:120], email=email[:160], password_hash=pw_hash, role=UserRole.STUDENT.value)
            db.add(u)
            db.flush()
            db.add(
                Student(
                    user_id=u.id,
                    student_number=snum[:40],
                    department_id=dept.id,
                    academic_year=(r.get("academic_year") or "Master 2 - 2026/2027")[:40],
                    specialization=(r.get("specialization") or "Master 2 — Intelligence Artificielle (IA)")[:120],
                    technical_skills=r.get("technical_skills") or [],
                    research_interests=[],
                    profile_visibility=ProjectVisibility.PUBLIC.value,
                )
            )
            imported += 1

    elif kind == "professors":
        if not dept:
            raise HTTPException(status_code=400, detail="Département introuvable.")
        pw_hash = hash_password("Prof123!")
        for r in payload.rows:
            email = (r.get("email") or "").strip().lower()
            fname = (r.get("full_name") or "").strip()
            if not fname or "@" not in email or db.query(User).filter(User.email == email).first():
                skipped += 1
                continue
            u = User(full_name=fname[:120], email=email[:160], password_hash=pw_hash, role=UserRole.PROFESSOR.value)
            db.add(u)
            db.flush()
            db.add(
                Professor(
                    user_id=u.id,
                    department_id=dept.id,
                    academic_grade=(r.get("academic_grade") or "Maître de Conférences B")[:80],
                    academic_specialization=(r.get("academic_specialization") or "Informatique")[:180],
                    domains=r.get("domains") or ["Informatique"],
                    technical_skills=r.get("technical_skills") or [],
                    programming_languages=[],
                    frameworks=[],
                    research_interests=[],
                    previous_experience="",
                    supervision_history=[],
                    maximum_supervision_capacity=max(1, min(12, int(r.get("maximum_supervision_capacity") or 4))),
                    maximum_jury_capacity=max(1, min(15, int(r.get("maximum_jury_capacity") or 5))),
                    current_supervision_count=0,
                    availability=True,
                    is_jury_eligible=True,
                )
            )
            imported += 1

    elif kind == "topics":
        profs_by_email = {
            p.user.email.lower(): p
            for p in db.query(Professor).options(joinedload(Professor.user)).all()
        }
        fallback_prof = next(iter(profs_by_email.values()), None)
        if not fallback_prof:
            raise HTTPException(status_code=400, detail="Aucun enseignant enregistré dans la base.")
        for r in payload.rows:
            title = (r.get("title") or "").strip()
            desc = (r.get("description") or "").strip()
            if len(title) < 5 or len(desc) < 10:
                skipped += 1
                continue
            if db.query(ProjectTopic).filter(ProjectTopic.title == title).first():
                skipped += 1
                continue
            prof = profs_by_email.get((r.get("professor_email") or "").lower(), fallback_prof)
            db.add(
                ProjectTopic(
                    professor_id=prof.id,
                    title=title[:220],
                    description=desc,
                    domain=(r.get("domain") or "Informatique")[:120],
                    required_skills=r.get("required_skills") or [],
                    required_technologies=r.get("required_technologies") or [],
                    preferred_student_profile=(r.get("preferred_student_profile") or "Destiné à : master2_ia")[:200],
                    available_capacity=max(1, min(10, int(r.get("available_capacity") or 1))),
                    status=TopicStatus.OPEN.value,
                )
            )
            imported += 1

    elif kind == "rooms":
        for r in payload.rows:
            name = (r.get("name") or "").strip()
            cap = int(r.get("capacity") or 30)
            if len(name) < 2 or cap < 5 or cap > 500:
                skipped += 1
                continue
            if db.query(Room).filter(Room.name == name).first():
                skipped += 1
                continue
            db.add(
                Room(
                    name=name[:100],
                    capacity=cap,
                    location=(r.get("location") or "Bloc Informatique")[:160],
                    is_active=True,
                )
            )
            imported += 1

    elif kind == "groups_topics":
        if not dept:
            raise HTTPException(status_code=400, detail="Département introuvable.")
        try:
            pw_hash = hash_password("Student123!")
            prof_pw_hash = hash_password("Prof123!")
            all_profs = db.query(Professor).options(joinedload(Professor.user)).all()
            profs_by_email = {p.user.email.lower(): p for p in all_profs if p.user}
            profs_by_name = {_normalize_person_name(p.user.full_name): p for p in all_profs if p.user}
            existing_slots = db.query(DefenseSlot).all()
            db_taxonomy = load_department_taxonomy(db, dept.id)
            dept_matching_cfg = db.query(DepartmentMatchingConfig).filter_by(department_id=dept.id).first()
            allow_cross_dept = bool(dept_matching_cfg.allow_cross_department_supervisors) if dept_matching_cfg else True

            def _find_existing_professor(sup_name: str, sup_email: str) -> Optional[Professor]:
                if sup_email and sup_email in profs_by_email:
                    return profs_by_email[sup_email]
                norm_n = _normalize_person_name(sup_name)
                if norm_n and norm_n in profs_by_name:
                    return profs_by_name[norm_n]
                target_email = sup_email if ("@" in sup_email) else f"{_slug_identifier(sup_name, 'prof')}@univ-pfe.dz"
                if target_email in profs_by_email:
                    return profs_by_email[target_email]
                u_p = db.query(User).filter(User.email == target_email).first()
                if u_p:
                    p_row = db.query(Professor).options(joinedload(Professor.user)).filter(Professor.user_id == u_p.id).first()
                    if p_row:
                        profs_by_email[target_email] = p_row
                        if norm_n:
                            profs_by_name[norm_n] = p_row
                        return p_row
                return None

            def _validate_professor_for_assignment(prof_obj: Professor, row_idx: int) -> None:
                prof_user = prof_obj.user or db.query(User).filter(User.id == prof_obj.user_id).first()
                prof_label = prof_user.full_name if prof_user else f"Enseignant #{prof_obj.id}"
                if not prof_user or not prof_user.is_active:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Import annulé (ligne {row_idx}) : le compte de l'enseignant « {prof_label} » est désactivé.",
                    )
                if not prof_obj.availability:
                    raise HTTPException(
                        status_code=409,
                        detail=f"Import annulé (ligne {row_idx}) : « {prof_label} » n'est actuellement pas disponible pour de nouveaux encadrements.",
                    )
                if prof_obj.department_id is not None and prof_obj.department_id != dept.id and not allow_cross_dept:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Import annulé (ligne {row_idx}) : l'encadrement inter-département est désactivé pour ce département (« {prof_label} »).",
                    )
                if prof_obj.current_supervision_count >= prof_obj.maximum_supervision_capacity:
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            f"Import annulé (ligne {row_idx}) : capacité maximale d'encadrement atteinte pour « {prof_label} » "
                            f"({prof_obj.current_supervision_count}/{prof_obj.maximum_supervision_capacity})."
                        ),
                    )

            def _ensure_professor(sup_name: str, sup_email: str, dom_name: str, skills_list: List[str], row_idx: int) -> Optional[Professor]:
                if not sup_email and not sup_name:
                    return None
                existing = _find_existing_professor(sup_name, sup_email)
                if existing is not None:
                    _validate_professor_for_assignment(existing, row_idx)
                    return existing

                target_email = sup_email if ("@" in sup_email) else f"{_slug_identifier(sup_name, 'prof')}@univ-pfe.dz"
                norm_n = _normalize_person_name(sup_name)
                display_name = (sup_name or target_email.split("@")[0].replace(".", " ").title())[:120]
                u_p = db.query(User).filter(User.email == target_email).first()
                if u_p:
                    if not u_p.is_active:
                        raise HTTPException(
                            status_code=400,
                            detail=f"Import annulé (ligne {row_idx}) : le compte « {target_email} » est désactivé.",
                        )
                    if u_p.role != UserRole.PROFESSOR.value:
                        raise HTTPException(
                            status_code=400,
                            detail=f"Import annulé (ligne {row_idx}) : l'adresse « {target_email} » n'appartient pas à un compte enseignant.",
                        )
                else:
                    u_p = User(
                        full_name=display_name,
                        email=target_email[:160],
                        password_hash=prof_pw_hash,
                        role=UserRole.PROFESSOR.value,
                        department_id=dept.id,
                        is_active=True,
                    )
                    db.add(u_p)
                    db.flush()

                prof_obj = Professor(
                    user_id=u_p.id,
                    department_id=dept.id,
                    academic_grade="Maître de Conférences",
                    academic_specialization=dom_name[:180],
                    domains=[dom_name[:120]],
                    technical_skills=list(dict.fromkeys(s.strip() for s in skills_list if s and s.strip())),
                    programming_languages=[],
                    frameworks=[],
                    research_interests=[],
                    previous_experience="",
                    supervision_history=[],
                    maximum_supervision_capacity=8,
                    maximum_jury_capacity=8,
                    current_supervision_count=0,
                    availability=True,
                    is_jury_eligible=True,
                )
                db.add(prof_obj)
                db.flush()
                sync_professor_taxonomies(db, prof_obj)
                for sl in existing_slots:
                    db.add(
                        AvailabilitySlot(
                            professor_id=prof_obj.id,
                            date=sl.date,
                            start_time=sl.start_time,
                            end_time=sl.end_time,
                            is_available=True,
                        )
                    )
                profs_by_email[target_email] = prof_obj
                if norm_n:
                    profs_by_name[norm_n] = prof_obj
                return prof_obj

            levels_by_code = {
                lv.code.upper(): lv.id
                for lv in db.query(AcademicLevel).filter(AcademicLevel.department_id == dept.id).all()
            }
            if not levels_by_code:
                levels_by_code = {lv.code.upper(): lv.id for lv in db.query(AcademicLevel).all()}

            seen_batch_student_ids: set[int] = set()

            for row_idx, r in enumerate(payload.rows, start=1):
                title = (r.get("project_title") or "").strip()[:220]
                domain_raw = (r.get("domain") or "").strip()
                desc = (r.get("project_description") or "").strip() or (f"{title} ({domain_raw or 'Informatique'})")
                skills_raw = r.get("skills") or []
                acad_year = (r.get("academic_year") or "Master 2 - 2026/2027").strip()
                spec = (r.get("specialization") or "Master 2 — Intelligence Artificielle (IA)").strip()
                level_code = (r.get("level") or ("L3" if "licence" in acad_year.lower() else "M2")).upper()
                resolved_level_id = levels_by_code.get(level_code)

                sup_name = (r.get("supervisor_name") or "").strip()
                sup_email = (r.get("supervisor_email") or "").strip().lower()
                if not sup_name and not sup_email and r.get("supervisor"):
                    raw_s = str(r.get("supervisor")).strip()
                    if "@" in raw_s:
                        sup_email = raw_s.lower()
                    else:
                        sup_name = raw_s

                student_entries = r.get("student_entries") or []
                if not student_entries:
                    for key_n, key_e, key_num in [
                        ("student1_name", "student1_email", "student1_number"),
                        ("student2_name", "student2_email", "student2_number"),
                    ]:
                        sn = (r.get(key_n) or "").strip()
                        if sn:
                            student_entries.append(
                                {
                                    "name": sn,
                                    "email": (r.get(key_e) or "").strip().lower(),
                                    "number": (r.get(key_num) or "").strip(),
                                }
                            )

                if not student_entries or len(title) < 4 or len(desc) < 5:
                    skipped += 1
                    continue
                if db.query(Project).filter(Project.title == title).first():
                    skipped += 1
                    continue

                analysis = _import_analyzer.analyze(title, desc, user_domain=domain_raw or None, db_taxonomy=db_taxonomy)
                resolved_domain = (domain_raw or analysis.main_domain)[:120]
                sup = _ensure_professor(sup_name, sup_email, resolved_domain, skills_raw or analysis.technical_skills, row_idx)

                created_students: List[Student] = []
                seen_row_student_ids: set[int] = set()
                for entry in student_entries[:4]:
                    st_obj = _ensure_student(
                        entry["name"],
                        entry["email"],
                        entry["number"],
                        acad_year,
                        spec,
                        skills_raw,
                        pw_hash,
                    )
                    if not st_obj:
                        raise HTTPException(
                            status_code=400,
                            detail=f"Import annulé (ligne {row_idx}) : impossible de résoudre l'étudiant « {entry['name']} ».",
                        )
                    st_user = st_obj.user or db.query(User).filter(User.id == st_obj.user_id).first()
                    if not st_user or not st_user.is_active:
                        raise HTTPException(
                            status_code=400,
                            detail=f"Import annulé (ligne {row_idx}) : le compte étudiant « {entry['name']} » est désactivé.",
                        )
                    if st_obj.id in seen_row_student_ids:
                        continue
                    if st_obj.id in seen_batch_student_ids:
                        raise HTTPException(
                            status_code=409,
                            detail=f"Import annulé (ligne {row_idx}) : l'étudiant « {st_user.full_name} » apparaît dans plusieurs projets du même fichier.",
                        )
                    if (
                        get_student_active_project(db, st_obj.id) is not None
                        or db.query(TeamMember).filter(TeamMember.student_id == st_obj.id).first() is not None
                    ):
                        raise HTTPException(
                            status_code=409,
                            detail=f"Import annulé (ligne {row_idx}) : l'étudiant « {st_user.full_name} » possède déjà un projet PFE actif ou appartient déjà à un groupe.",
                        )
                    if resolved_level_id and st_obj.level_id is None:
                        st_obj.level_id = resolved_level_id
                    seen_row_student_ids.add(st_obj.id)
                    seen_batch_student_ids.add(st_obj.id)
                    created_students.append(st_obj)

                if not created_students:
                    skipped += 1
                    continue

                if sup is not None:
                    cap_upd = db.execute(
                        update(Professor)
                        .where(
                            Professor.id == sup.id,
                            Professor.availability.is_(True),
                            Professor.current_supervision_count < Professor.maximum_supervision_capacity,
                        )
                        .values(current_supervision_count=Professor.current_supervision_count + 1)
                    )
                    if cap_upd.rowcount != 1:
                        prof_user = sup.user or db.query(User).filter(User.id == sup.user_id).first()
                        prof_label = prof_user.full_name if prof_user else f"Enseignant #{sup.id}"
                        raise HTTPException(
                            status_code=409,
                            detail=f"Import annulé (ligne {row_idx}) : capacité maximale d'encadrement atteinte ou indisponibilité pour « {prof_label} ».",
                        )
                    db.refresh(sup)

                leader = created_students[0]
                team_id = None
                proj_type = ProjectType.INDIVIDUAL.value
                if len(created_students) > 1:
                    team_label = " & ".join(entry["name"].split()[0] for entry in student_entries[:2])
                    team = ProjectTeam(
                        name=f"Groupe {team_label}"[:120],
                        leader_student_id=leader.id,
                        max_size=len(created_students),
                    )
                    db.add(team)
                    db.flush()
                    for s_idx, st_row in enumerate(created_students):
                        db.add(TeamMember(team_id=team.id, student_id=st_row.id, role="LEADER" if s_idx == 0 else "MEMBER"))
                    team_id = team.id
                    proj_type = ProjectType.TEAM.value

                proj = Project(
                    student_id=leader.id,
                    department_id=dept.id,
                    level_id=resolved_level_id or leader.level_id,
                    program_id=leader.program_id,
                    team_id=team_id,
                    supervisor_id=sup.id if sup else None,
                    title=title,
                    description=desc,
                    domain=resolved_domain,
                    subdomain=analysis.subdomain,
                    extracted_skills=list(dict.fromkeys(skills_raw or analysis.technical_skills)),
                    preferred_technologies=list(dict.fromkeys(analysis.programming_languages + analysis.frameworks)),
                    research_interests=list(dict.fromkeys(analysis.research_areas)),
                    project_type=proj_type,
                    team_member_names=[entry["name"] for entry in student_entries[: len(created_students)]],
                    status=ProjectStatus.SUPERVISED.value if sup else ProjectStatus.SUBMITTED.value,
                    visibility=ProjectVisibility.PUBLIC.value,
                    defense_eligible=bool(sup),
                )
                db.add(proj)
                db.flush()
                sync_project_taxonomies(db, proj)
                imported += 1
        except Exception:
            db.rollback()
            raise

    try:
        db.add(
            AuditLog(
                user_id=admin.id,
                action=f"{kind.upper()}_DATA_IMPORTED",
                entity_type=kind,
                details={"filename": payload.filename, "imported": imported, "skipped": skipped},
            )
        )
        db.commit()
    except Exception:
        db.rollback()
        raise
    return {"kind": kind, "filename": payload.filename, "imported_count": imported, "skipped_count": skipped}


@router.post("/import/topics-csv")
def import_topics_from_csv(
    payload: CsvImportPayload,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Zero-redesign integration: bulk-import existing department PFE topics from Excel/CSV."""
    rows = _parse_csv_rows(payload.csv_content)
    if not rows:
        raise HTTPException(status_code=400, detail="Le fichier CSV est vide ou mal formaté.")

    profs_by_email = {
        p.user.email.lower(): p
        for p in db.query(Professor).options(joinedload(Professor.user)).all()
    }
    fallback_prof = next(iter(profs_by_email.values()), None)
    if not fallback_prof:
        raise HTTPException(status_code=400, detail="Aucun enseignant enregistré dans la base.")

    imported = 0
    skipped = 0
    errors: List[str] = []

    for idx, row in enumerate(rows, start=2):
        title = row.get("title") or row.get("titre") or ""
        desc = row.get("description") or ""
        if len(title) < 5 or len(desc) < 10:
            skipped += 1
            errors.append(f"Ligne {idx} ignorée : titre ou description trop court.")
            continue

        dup = db.query(ProjectTopic).filter(ProjectTopic.title == title).first()
        if dup:
            skipped += 1
            continue

        prof_email = (row.get("professor_email") or row.get("email_encadrant") or "").lower()
        prof = profs_by_email.get(prof_email, fallback_prof)
        try:
            cap = max(1, min(10, int(row.get("available_capacity") or "1")))
        except ValueError:
            cap = 1

        db.add(
            ProjectTopic(
                professor_id=prof.id,
                title=title[:220],
                description=desc,
                domain=(row.get("domain") or row.get("domaine") or "Informatique")[:120],
                required_skills=_split_list(row.get("required_skills") or row.get("competences") or ""),
                required_technologies=_split_list(
                    row.get("required_technologies") or row.get("technologies") or ""
                ),
                preferred_student_profile=(
                    row.get("preferred_student_profile") or row.get("niveau") or "Destiné à : master2_ia"
                )[:200],
                available_capacity=cap,
                status=TopicStatus.OPEN.value,
            )
        )
        imported += 1

    db.add(
        AuditLog(
            user_id=admin.id,
            action="TOPICS_CSV_IMPORTED",
            entity_type="ProjectTopic",
            details={"filename": payload.filename, "imported": imported, "skipped": skipped},
        )
    )
    db.commit()
    return {
        "filename": payload.filename,
        "imported_count": imported,
        "skipped_count": skipped,
        "errors": errors[:10],
    }


@router.post("/import/students-csv")
def import_students_from_csv(
    payload: CsvImportPayload,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Zero-redesign integration: bulk-import a student cohort from existing Excel/CSV department roster."""
    rows = _parse_csv_rows(payload.csv_content)
    if not rows:
        raise HTTPException(status_code=400, detail="Le fichier CSV est vide ou mal formaté.")

    dept = db.query(Department).first()
    if not dept:
        raise HTTPException(status_code=400, detail="Département introuvable.")

    default_pw_hash = hash_password("Student123!")
    imported = 0
    skipped = 0
    errors: List[str] = []

    for idx, row in enumerate(rows, start=2):
        full_name = row.get("full_name") or row.get("nom") or ""
        email = (row.get("email") or "").lower()
        student_number = row.get("student_number") or row.get("matricule") or ""
        if not full_name or "@" not in email or not student_number:
            skipped += 1
            errors.append(f"Ligne {idx} ignorée : nom, email ou matricule manquant.")
            continue

        if (
            db.query(User).filter(User.email == email).first()
            or db.query(Student).filter(Student.student_number == student_number).first()
        ):
            skipped += 1
            continue

        u = User(
            full_name=full_name[:120],
            email=email[:160],
            password_hash=default_pw_hash,
            role=UserRole.STUDENT.value,
        )
        db.add(u)
        db.flush()
        db.add(
            Student(
                user_id=u.id,
                student_number=student_number[:40],
                department_id=dept.id,
                academic_year=(row.get("academic_year") or "Master 2 - 2026/2027")[:40],
                specialization=(row.get("specialization") or "Master 2 — Intelligence Artificielle (IA)")[:120],
                technical_skills=_split_list(row.get("technical_skills") or ""),
                research_interests=[],
                profile_visibility=ProjectVisibility.PUBLIC.value,
            )
        )
        imported += 1

    db.add(
        AuditLog(
            user_id=admin.id,
            action="STUDENTS_CSV_IMPORTED",
            entity_type="Student",
            details={"filename": payload.filename, "imported": imported, "skipped": skipped},
        )
    )
    db.commit()
    return {
        "filename": payload.filename,
        "imported_count": imported,
        "skipped_count": skipped,
        "errors": errors[:10],
    }


@router.post("/import/professors-csv")
def import_professors_from_csv(
    payload: CsvImportPayload,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Zero-redesign integration: bulk-import professors from existing department Excel/CSV roster."""
    rows = _parse_csv_rows(payload.csv_content)
    if not rows:
        raise HTTPException(status_code=400, detail="Le fichier CSV est vide ou mal formaté.")

    dept = db.query(Department).first()
    if not dept:
        raise HTTPException(status_code=400, detail="Département introuvable.")

    default_pw_hash = hash_password("Prof123!")
    imported = 0
    skipped = 0
    errors: List[str] = []

    for idx, row in enumerate(rows, start=2):
        full_name = row.get("full_name") or row.get("nom") or ""
        email = (row.get("email") or "").lower()
        if not full_name or "@" not in email:
            skipped += 1
            errors.append(f"Ligne {idx} ignorée : nom ou email invalide.")
            continue

        if db.query(User).filter(User.email == email).first():
            skipped += 1
            continue

        try:
            max_sup = max(1, min(12, int(row.get("maximum_supervision_capacity") or "3")))
        except ValueError:
            max_sup = 3
        try:
            max_jury = max(1, min(15, int(row.get("maximum_jury_capacity") or "5")))
        except ValueError:
            max_jury = 5

        u = User(
            full_name=full_name[:120],
            email=email[:160],
            password_hash=default_pw_hash,
            role=UserRole.PROFESSOR.value,
        )
        db.add(u)
        db.flush()
        db.add(
            Professor(
                user_id=u.id,
                department_id=dept.id,
                academic_grade=(row.get("academic_grade") or row.get("grade") or "Maître de Conférences B")[:80],
                academic_specialization=(
                    row.get("academic_specialization") or row.get("specialite") or "Informatique"
                )[:180],
                domains=_split_list(row.get("domains") or row.get("domaines") or "Informatique"),
                technical_skills=_split_list(row.get("technical_skills") or row.get("competences") or ""),
                programming_languages=_split_list(row.get("programming_languages") or ""),
                frameworks=_split_list(row.get("frameworks") or ""),
                research_interests=_split_list(row.get("research_interests") or ""),
                previous_experience=row.get("previous_experience") or "",
                supervision_history=[],
                maximum_supervision_capacity=max_sup,
                maximum_jury_capacity=max_jury,
                current_supervision_count=0,
                availability=True,
                is_jury_eligible=True,
            )
        )
        imported += 1

    db.add(
        AuditLog(
            user_id=admin.id,
            action="PROFESSORS_CSV_IMPORTED",
            entity_type="Professor",
            details={"filename": payload.filename, "imported": imported, "skipped": skipped},
        )
    )
    db.commit()
    return {
        "filename": payload.filename,
        "imported_count": imported,
        "skipped_count": skipped,
        "errors": errors[:10],
    }
