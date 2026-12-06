"""CSV & Excel export routes for schedules, supervision, projects, users, topics, and PV grades."""
from __future__ import annotations

import csv
import io
from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import require_roles
from app.domain.enums import ProjectStatus, TopicStatus, UserRole
from app.models.entities import (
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
from app.modules.reporting.excel_utils import style_xlsx_sheet

router = APIRouter()


def _clean_name(name: Optional[str]) -> str:
    return clean_name(name)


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

