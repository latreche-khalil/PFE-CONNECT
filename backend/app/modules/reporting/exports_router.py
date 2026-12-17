"""CSV & Excel export routes for schedules, supervision, projects, users, topics, and PV grades."""
from __future__ import annotations

import csv
import io
import re
from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import require_roles
from app.domain.enums import ProjectStatus, TopicStatus, UserRole
from app.models.entities import (
    AuditLog,
    DefenseResult,
    Department,
    JuryAssignment,
    Professor,
    Project,
    ProjectTopic,
    Student,
    TeamMember,
    User,
)
from app.modules.jury_management.service import get_persisted_schedule
from app.modules.reporting.csv_utils import clean_name
from app.modules.reporting.excel_utils import sanitize_spreadsheet_cell, style_xlsx_sheet

router = APIRouter()


def _clean_name(name: Optional[str]) -> str:
    return clean_name(name)


def _safe_row(values: list) -> list:
    return [sanitize_spreadsheet_cell(v) for v in values]


_JURY_ROLE_FR = {
    "PRESIDENT": "Président",
    "EXAMINER": "Examinateur",
    "RAPPORTEUR": "Rapporteur",
    "SUPERVISOR": "Encadrant",
    "MEMBER": "Membre",
}


def _filter_and_sort_schedule(
    defenses: List[dict],
    level: str = "ALL",
    program: Optional[str] = None,
) -> List[dict]:
    """Filter scheduled defenses by academic level (ALL|L3|M2) and optional program,
    then sort cleanly by Level (M2 then L3) -> Program/Specialization -> Date -> Time -> Room."""
    lvl = (level or "ALL").upper()
    prog_q = (program or "").strip().lower()
    filtered = []
    for item in defenses:
        item_lvl = (item.get("academic_level") or "M2").upper()
        if lvl == "L3" and item_lvl != "L3":
            continue
        if lvl == "M2" and item_lvl != "M2":
            continue
        if prog_q:
            p_name = (item.get("program_name") or "").lower()
            p_code = (item.get("program_code") or "").lower()
            if prog_q != p_code and prog_q not in p_name:
                continue
        filtered.append(item)
    filtered.sort(
        key=lambda d: (
            0 if (d.get("academic_level") or "M2").upper() == "M2" else 1,
            (d.get("program_name") or "").lower(),
            d.get("date") or "",
            d.get("start_time") or "",
            d.get("room_name") or "",
        )
    )
    return filtered


def _format_students_cell(item: dict) -> str:
    members = item.get("team_member_names") or []
    if members:
        return " / ".join(_clean_name(m) for m in members if m)
    return _clean_name(item.get("student_name") or "")


@router.get("/schedule.csv")
def export_defense_schedule_csv(
    level: str = Query(default="ALL", pattern="^(ALL|L3|M2)$"),
    program: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> StreamingResponse:
    """Export defense schedule as CSV (Excel-compatible with UTF-8 BOM),
    filterable by level (ALL, M2, L3) and grouped/ordered by program/specialization."""
    schedule_data = get_persisted_schedule(db)
    items = _filter_and_sort_schedule(schedule_data["scheduled_defenses"], level=level, program=program)
    output = io.StringIO()
    # UTF-8 BOM for clean French accents in Excel
    output.write("\ufeff")
    writer = csv.writer(output, delimiter=";")
    writer.writerow(
        [
            "Niveau",
            "Filière / Spécialité",
            "Date",
            "Début",
            "Fin",
            "Salle",
            "Code Projet",
            "Titre du Projet",
            "Étudiant(s)",
            "Domaine",
            "Encadrant",
            "Membres du Jury",
        ]
    )
    for item in items:
        item_lvl = "Licence 3" if (item.get("academic_level") or "M2").upper() == "L3" else "Master 2"
        prog_label = item.get("program_name") or item_lvl
        jury_str = " | ".join(
            f"{_JURY_ROLE_FR.get(m['role'], m['role'])}: {_clean_name(m['professor_name'])} ({m['compatibility_score']}%)"
            for m in item["jury_members"]
        )
        writer.writerow(
            _safe_row(
                [
                    item_lvl,
                    prog_label,
                    item["date"],
                    item["start_time"],
                    item["end_time"],
                    item["room_name"],
                    f"PFE-{item['project_id']:03d}",
                    item["project_title"],
                    _format_students_cell(item),
                    item["domain"],
                    _clean_name(item["supervisor_name"]) or "Non assigné",
                    jury_str,
                ]
            )
        )
    output.seek(0)
    suffix = "_master2" if level == "M2" else "_licence3" if level == "L3" else "_pfe"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="planning_soutenances{suffix}.csv"'},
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
            _safe_row(
                [
                    p.id,
                    p.title,
                    p.domain,
                    p.student.user.full_name if (p.student and p.student.user) else "—",
                    p.student.student_number if p.student else "",
                    p.supervisor.user.full_name if (p.supervisor and p.supervisor.user) else "En attente",
                    p.status,
                    "Oui" if p.defense_eligible else "Non",
                ]
            )
        )
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="synthese_encadrements_pfe.csv"'},
    )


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
            student_names = " / ".join(
                _clean_name(m.student.user.full_name) for m in members if m.student and m.student.user
            )
            matricules = " / ".join(m.student.student_number for m in members if m.student and m.student.student_number)
            proj_type_label = f"Groupe ({len(members)})"
        else:
            student_names = _clean_name(p.student.user.full_name) if (p.student and p.student.user) else ""
            matricules = p.student.student_number if p.student else ""
            proj_type_label = "Individuel"

        avg_pct = (
            round(sum((m.progress_pct or 0) for m in p.milestones) / len(p.milestones))
            if p.milestones
            else 0
        )
        sup_name = _clean_name(p.supervisor.user.full_name) if (p.supervisor and p.supervisor.user) else "En attente"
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
    writer.writerow([f"▸ LISTE COMPLÈTE DES PROJETS PFE ({section_label}) — TOTAL: {len(enriched_rows)}"])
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
            _safe_row(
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
        )

    # Section 2: Complete per-professor project counts (L3, M2, Total / Max Capacity, Codes)
    writer.writerow([])
    writer.writerow([f"▸ RÉCAPITULATIF PAR ENSEIGNANT — NOMBRE DE PROJETS ENCADRÉS ({len(professors)} ENSEIGNANTS)"])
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
        key=lambda pr: (
            -(prof_l3_counts.get(pr.id, 0) + prof_m2_counts.get(pr.id, 0)),
            _clean_name(pr.user.full_name) if pr.user else "",
        ),
    )
    for pr in sorted_profs:
        c_l3 = prof_l3_counts.get(pr.id, 0)
        c_m2 = prof_m2_counts.get(pr.id, 0)
        tot = c_l3 + c_m2
        rem = max(0, pr.maximum_supervision_capacity - tot)
        codes_str = ", ".join(prof_codes.get(pr.id, [])) or "Aucun"
        writer.writerow(
            _safe_row(
                [
                    _clean_name(pr.user.full_name) if pr.user else "—",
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
            student_names = " / ".join(
                _clean_name(m.student.user.full_name) for m in members if m.student and m.student.user
            )
            matricules = " / ".join(m.student.student_number for m in members if m.student and m.student.student_number)
            proj_type_label = f"Groupe ({len(members)})"
        else:
            student_names = _clean_name(p.student.user.full_name) if (p.student and p.student.user) else ""
            matricules = p.student.student_number if p.student else ""
            proj_type_label = "Individuel"

        avg_pct = (
            round(sum((m.progress_pct or 0) for m in p.milestones) / len(p.milestones))
            if p.milestones
            else 0
        )
        sup_name = _clean_name(p.supervisor.user.full_name) if (p.supervisor and p.supervisor.user) else "En attente"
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
        key=lambda pr: (
            -(prof_l3_counts.get(pr.id, 0) + prof_m2_counts.get(pr.id, 0)),
            _clean_name(pr.user.full_name) if pr.user else "",
        ),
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
                _clean_name(pr.user.full_name) if pr.user else "—",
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
    if prof_rows:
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
    else:
        totals = ["TOTAL DÉPARTEMENT", "0 enseignants", "", 0, 0, 0, 0, 0, "", ""]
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
    level: str = Query(default="ALL", pattern="^(ALL|L3|M2)$"),
    program: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> StreamingResponse:
    """Styled native Excel (.xlsx) export of the defense schedule, filterable by level (ALL|M2|L3)
    and grouped cleanly by academic program / specialization."""
    from collections import OrderedDict
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter

    schedule_data = get_persisted_schedule(db)
    items = _filter_and_sort_schedule(schedule_data["scheduled_defenses"], level=level, program=program)

    scope_label = (
        "MASTER 2 UNIQUEMENT"
        if level == "M2"
        else "LICENCE 3 UNIQUEMENT"
        if level == "L3"
        else "TOUS NIVEAUX (MASTER 2 & LICENCE 3)"
    )

    headers = [
        "Niveau",
        "Filière / Spécialité",
        "Date",
        "Créneau",
        "Salle",
        "Code Projet",
        "Titre du Projet",
        "Étudiant(s)",
        "Encadrant",
        "Commission du Jury",
    ]
    col_widths = [13, 34, 13, 15, 16, 13, 40, 28, 22, 44]
    center_cols = {1, 3, 4, 5, 6}

    # Group items by (level_label, program_name) preserving sorted order
    grouped: OrderedDict[tuple[str, str], list[dict]] = OrderedDict()
    for item in items:
        item_lvl = "Licence 3" if (item.get("academic_level") or "M2").upper() == "L3" else "Master 2"
        prog_label = item.get("program_name") or item_lvl
        grouped.setdefault((item_lvl, prog_label), []).append(item)

    wb = Workbook()
    ws = wb.active
    ws.title = "Planning Master 2" if level == "M2" else "Planning Licence 3" if level == "L3" else "Planning Soutenances"

    n_cols = len(headers)
    last_col = get_column_letter(n_cols)
    navy_fill = PatternFill("solid", fgColor="3D4D6B")
    sub_fill = PatternFill("solid", fgColor="EFF6FF")
    head_fill = PatternFill("solid", fgColor="3B4C66")
    group_fill = PatternFill("solid", fgColor="DCEAF7")
    zebra_fill = PatternFill("solid", fgColor="F8FAFC")
    white_fill = PatternFill("solid", fgColor="FFFFFF")
    blue_fill = PatternFill("solid", fgColor="DBEAFE")
    purple_fill = PatternFill("solid", fgColor="EDE9FE")
    thin_side = Side(style="thin", color="CBD5E1")
    border = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)

    ws.merge_cells(f"A1:{last_col}1")
    ws["A1"].value = f"PFE CONNECT — PLANNING OFFICIEL DES SOUTENANCES ({scope_label})"
    ws["A1"].font = Font(name="Calibri", size=13, bold=True, color="FFFFFF")
    ws["A1"].fill = navy_fill
    ws["A1"].alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[1].height = 30

    ws.merge_cells(f"A2:{last_col}2")
    ws["A2"].value = (
        f"Université 20 Août 1955 Skikda · Département d'Informatique · "
        f"{len(items)} soutenance(s) · {len(grouped)} filière(s) regroupées par spécialité"
    )
    ws["A2"].font = Font(name="Calibri", size=10, italic=True, color="1E3A5F")
    ws["A2"].fill = sub_fill
    ws["A2"].alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[2].height = 22

    ws.row_dimensions[3].height = 26
    for idx, h in enumerate(headers, 1):
        cell = ws.cell(row=3, column=idx, value=h)
        cell.font = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
        cell.fill = head_fill
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = border

    cur_row = 4
    for (lvl_label, prog_label), grp_items in grouped.items():
        # Section banner row for each specialization/program
        ws.merge_cells(f"A{cur_row}:{last_col}{cur_row}")
        gcell = ws.cell(
            row=cur_row,
            column=1,
            value=f"▸ {prog_label}  —  {len(grp_items)} soutenance(s)",
        )
        gcell.font = Font(name="Calibri", size=11, bold=True, color="1E3A5F")
        gcell.fill = group_fill
        gcell.alignment = Alignment(horizontal="left", vertical="center")
        for c_i in range(1, n_cols + 1):
            ws.cell(row=cur_row, column=c_i).fill = group_fill
            ws.cell(row=cur_row, column=c_i).border = border
        ws.row_dimensions[cur_row].height = 24
        cur_row += 1

        for idx_in_grp, item in enumerate(grp_items):
            jury_str = " | ".join(
                f"{_JURY_ROLE_FR.get(m['role'], m['role'])}: {_clean_name(m['professor_name'])} ({m['compatibility_score']}%)"
                for m in item["jury_members"]
            )
            row_vals = [
                lvl_label,
                prog_label,
                item["date"],
                f"{item['start_time']} - {item['end_time']}",
                item["room_name"],
                f"PFE-{item['project_id']:03d}",
                item["project_title"],
                _format_students_cell(item),
                _clean_name(item["supervisor_name"]) or "Non assigné",
                jury_str,
            ]
            row_fill = zebra_fill if idx_in_grp % 2 == 1 else white_fill
            ws.row_dimensions[cur_row].height = 26
            for c_idx, val in enumerate(row_vals, 1):
                cell = ws.cell(row=cur_row, column=c_idx, value=sanitize_spreadsheet_cell(val))
                cell.font = Font(name="Calibri", size=10, color="1E293B")
                cell.fill = row_fill
                cell.border = border
                cell.alignment = Alignment(
                    horizontal="center" if c_idx in center_cols else "left",
                    vertical="center",
                    wrap_text=True,
                )
                if c_idx == 1 and val == "Licence 3":
                    cell.fill = blue_fill
                    cell.font = Font(name="Calibri", size=10, bold=True, color="1D4ED8")
                elif c_idx == 1 and val == "Master 2":
                    cell.fill = purple_fill
                    cell.font = Font(name="Calibri", size=10, bold=True, color="5B21B6")
            cur_row += 1

    for idx, w in enumerate(col_widths, 1):
        ws.column_dimensions[get_column_letter(idx)].width = w
    ws.freeze_panes = "A4"
    ws.views.sheetView[0].showGridLines = True

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    suffix = "_master2" if level == "M2" else "_licence3" if level == "L3" else "_pfe"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="planning_soutenances{suffix}.xlsx"'},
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
    team_ids = list({r.project.team_id for r in results if r.project and r.project.team_id is not None})
    team_members_by_team: dict[int, list[TeamMember]] = {}
    if team_ids:
        for tm in (
            db.query(TeamMember)
            .options(joinedload(TeamMember.student).joinedload(Student.user))
            .filter(TeamMember.team_id.in_(team_ids))
            .order_by(TeamMember.joined_at)
            .all()
        ):
            team_members_by_team.setdefault(tm.team_id, []).append(tm)

    rows = []
    for r in results:
        p = r.project
        if not p:
            continue
        if p.team_id and p.team_id in team_members_by_team:
            members = team_members_by_team[p.team_id]
            students_str = " / ".join(
                _clean_name(m.student.user.full_name) for m in members if m.student and m.student.user
            )
            matricules_str = " / ".join(m.student.student_number for m in members if m.student and m.student.student_number)
        else:
            students_str = _clean_name(p.student.user.full_name) if (p.student and p.student.user) else ""
            matricules_str = p.student.student_number if p.student else ""
        rows.append(
            [
                f"PFE-{p.id:03d}",
                p.title,
                students_str,
                matricules_str,
                p.student.specialization if p.student else "",
                _clean_name(p.supervisor.user.full_name) if (p.supervisor and p.supervisor.user) else "—",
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
    team_ids_csv = list({res.project.team_id for res in results if res.project and res.project.team_id is not None})
    team_members_csv: dict[int, list[TeamMember]] = {}
    if team_ids_csv:
        for tm in (
            db.query(TeamMember)
            .options(joinedload(TeamMember.student).joinedload(Student.user))
            .filter(TeamMember.team_id.in_(team_ids_csv))
            .order_by(TeamMember.joined_at)
            .all()
        ):
            team_members_csv.setdefault(tm.team_id, []).append(tm)

    for res in results:
        p = res.project
        if not p:
            continue
        assign = slot_by_proj.get(p.id)
        if p.team_id and p.team_id in team_members_csv:
            students_str = ", ".join(
                _clean_name(m.student.user.full_name) for m in team_members_csv[p.team_id] if m.student and m.student.user
            )
        elif p.student and p.student.user:
            students_str = _clean_name(p.student.user.full_name)
        else:
            students_str = "—"
        writer.writerow(
            _safe_row(
                [
                    p.id,
                    p.title,
                    students_str,
                    _clean_name(p.supervisor.user.full_name) if (p.supervisor and p.supervisor.user) else "—",
                    assign.defense_slot.date.isoformat() if (assign and assign.defense_slot) else "—",
                    assign.room.name if (assign and assign.room) else "—",
                    f"{res.final_score:.2f}",
                    res.mention,
                    res.status,
                ]
            )
        )
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="pv_notes_soutenances_pfe.csv"'},
    )

