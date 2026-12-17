"""Standalone (File-Based, Stateless) Jury Assignment & Defense Scheduling routes.

Allows department administrators to upload an Excel (.xlsx) or CSV (.csv) file of PFE projects
(and optionally an independent professors file) to run AI compatibility matching + OR-Tools CP-SAT
jury & defense scheduling completely independently from the platform's database — ZERO DB writes!
"""
from __future__ import annotations

import csv
import io
from collections import OrderedDict
from datetime import date, time, timedelta
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload

from app.ai.matcher import ProfessorCandidate, ProjectMatchInput
from app.core.database import get_db
from app.core.security import require_roles
from app.domain.enums import UserRole
from app.models.entities import DefenseSlot, Professor, Room, User
from app.modules.jury_management.service import scheduler_engine
from app.modules.reporting.exports_router import (
    _JURY_ROLE_FR,
    _clean_name,
    _filter_and_sort_schedule,
    _format_students_cell,
)
from app.modules.reporting.imports_router import (
    _normalize_person_name,
    _parse_uploaded_tabular_file,
    _pick,
    _split_list,
    _split_student_names,
)
from app.modules.supervisor_matching.service import get_matching_weights, matcher
from app.optimization_engine.models import (
    DefenseSlotInput,
    JuryConfig,
    ProfessorForJury,
    ProjectForJury,
    RoomInput,
)

standalone_router = APIRouter(prefix="/standalone", tags=["Jurys Autonomes (Par Fichier)"])

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB

_DAILY_SLOT_TEMPLATES = [
    (time(8, 30), time(10, 0), "Matin 1"),
    (time(10, 15), time(11, 45), "Matin 2"),
    (time(13, 30), time(15, 0), "Après-midi 1"),
    (time(15, 15), time(16, 45), "Après-midi 2"),
    (time(17, 0), time(18, 15), "Fin d'après-midi"),
]


def _normalize_level_and_program(raw_level: str, raw_program: str) -> tuple[str, str]:
    combined = f"{raw_level} {raw_program}".lower()
    if any(k in combined for k in ("l3", "licence", "isil", "ليسانس")):
        lvl = "L3"
        if raw_program.strip():
            prog = raw_program.strip()
            if "licence" not in prog.lower() and "l3" not in prog.lower():
                prog = f"Licence 3 — {prog}"
        else:
            prog = "Licence 3"
        return lvl, prog
    lvl = "M2"
    if raw_program.strip():
        prog = raw_program.strip()
        if "master" not in prog.lower() and "m2" not in prog.lower():
            prog = f"Master 2 — {prog}"
    else:
        prog = "Master 2"
    return lvl, prog


def _generate_memory_slots(start_d: date, days_count: int, slots_per_day: int) -> List[DefenseSlotInput]:
    slots_out: List[DefenseSlotInput] = []
    cur = start_d
    day_num = 0
    sid = 1
    per_day = max(1, min(len(_DAILY_SLOT_TEMPLATES), slots_per_day))
    max_days = max(1, min(30, days_count))
    guard = 0
    while day_num < max_days and guard < 90:
        guard += 1
        # Skip Friday (4) and Saturday (5) — Algerian university weekend
        if cur.weekday() not in (4, 5):
            day_num += 1
            for st_t, en_t, lbl in _DAILY_SLOT_TEMPLATES[:per_day]:
                slots_out.append(
                    DefenseSlotInput(
                        slot_id=sid,
                        date=cur,
                        start_time=st_t,
                        end_time=en_t,
                        label=f"Jour {day_num} — {lbl}",
                    )
                )
                sid += 1
        cur += timedelta(days=1)
    return slots_out


def _read_upload_limited(upload: UploadFile) -> bytes:
    chunks: List[bytes] = []
    total = 0
    while True:
        chunk = upload.file.read(65536)
        if not chunk:
            break
        total += len(chunk)
        if total > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=413,
                detail="Fichier trop volumineux (limite maximale : 10 Mo).",
            )
        chunks.append(chunk)
    return b"".join(chunks)


@standalone_router.get("/templates/{kind}.{ext}")
def download_standalone_template(
    kind: str,
    ext: str,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> StreamingResponse:
    """Download a clean Excel (.xlsx) or CSV (.csv) template for standalone file-based jury assignment."""
    if kind not in ("projects", "professors"):
        raise HTTPException(status_code=400, detail="Type de modèle invalide (projects ou professors).")
    if ext not in ("xlsx", "csv"):
        raise HTTPException(status_code=400, detail="Format invalide (xlsx ou csv).")

    if kind == "projects":
        headers = [
            "Niveau",
            "Filière",
            "Titre du projet",
            "Étudiants",
            "Domaine",
            "Compétences",
            "Encadrant",
        ]
        sample_rows = [
            [
                "M2",
                "Master 2 — Intelligence Artificielle (IA)",
                "Détection automatique d'anomalies médicales par Deep Learning",
                "Amine Benali / Sara Khelifi",
                "Intelligence Artificielle",
                "Python, PyTorch, CNN, Vision par ordinateur",
                "Redjimi Kenza",
            ],
            [
                "M2",
                "Master 2 — Génie Logiciel et Architectures Avancées (GLAA)",
                "Plateforme microservices pour la gestion hospitalière",
                "Yacine Mansouri / Meriem Ouali / Karim Boudiaf",
                "Génie Logiciel",
                "Java, Spring Boot, React, Docker, PostgreSQL",
                "Bougamouza Fatah",
            ],
            [
                "L3",
                "Licence 3 — ISIL",
                "Application web de gestion des stages universitaires",
                "Nour Haddad / Walid Saidi",
                "Développement Web & Mobile",
                "React, FastAPI, PostgreSQL, UML",
                "Hamrouche Houda",
            ],
            [
                "L3",
                "Licence 3 — SI",
                "Système d'information décisionnel pour le suivi commercial",
                "Imane Toumi",
                "Systèmes d'Information",
                "SQL, PostgreSQL, BI, Python",
                "Belaid Hassina",
            ],
        ]
        base_filename = "modele_autonome_projets_pfe"
        sheet_title = "Projets PFE (Autonome)"
        banner = "PFE CONNECT — MODÈLE AUTONOME : LISTE DES PROJETS PFE (L3 & M2)"
        subtitle = "Remplissez vos projets (1, 2 ou 3 étudiants séparés par /) puis téléversez ce fichier dans l'onglet Affectation par fichier."
        col_widths = [10, 38, 44, 34, 26, 36, 24]
    else:
        headers = [
            "Nom complet",
            "Grade",
            "Spécialité",
            "Domaines",
            "Compétences",
            "Capacité jury",
        ]
        sample_rows = [
            [
                "Pr. Redjimi Kenza",
                "Professeur",
                "Intelligence Artificielle & Vision",
                "Intelligence Artificielle, Science des Données",
                "Python, Deep Learning, PyTorch, NLP",
                12,
            ],
            [
                "Dr. Bougamouza Fatah",
                "Maître de Conférences A",
                "Génie Logiciel & Architectures",
                "Génie Logiciel, Systèmes d'Information",
                "Java, Spring Boot, UML, Microservices, Docker",
                12,
            ],
            [
                "Dr. Hamrouche Houda",
                "Maître de Conférences B",
                "Réseaux & Sécurité Informatique",
                "Réseaux & Cybersécurité, IoT",
                "Réseaux, Cybersécurité, Python, SDN, Linux",
                10,
            ],
            [
                "Dr. Belaid Hassina",
                "Maître de Conférences A",
                "Bases de Données & BI",
                "Systèmes d'Information, Bases de Données & BI",
                "SQL, PostgreSQL, ETL, Data Warehouse",
                10,
            ],
        ]
        base_filename = "modele_autonome_enseignants"
        sheet_title = "Enseignants (Autonome)"
        banner = "PFE CONNECT — MODÈLE AUTONOME : LISTE DES ENSEIGNANTS"
        subtitle = "Optionnel : utilisez ce modèle si vous souhaitez fournir une liste d'enseignants totalement indépendante du département."
        col_widths = [26, 24, 32, 36, 38, 15]

    if ext == "csv":
        out = io.StringIO()
        out.write("\ufeff")
        writer = csv.writer(out, delimiter=";")
        writer.writerow(headers)
        for r in sample_rows:
            writer.writerow(r)
        out.seek(0)
        return StreamingResponse(
            iter([out.getvalue()]),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{base_filename}.csv"'},
        )

    from openpyxl import Workbook
    from app.modules.reporting.excel_utils import style_xlsx_sheet

    wb = Workbook()
    ws = wb.active
    ws.title = sheet_title
    style_xlsx_sheet(
        ws,
        title_text=banner,
        subtitle_text=subtitle,
        headers=headers,
        rows=sample_rows,
        col_widths=col_widths,
        center_cols={1} if kind == "projects" else {6},
    )
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{base_filename}.xlsx"'},
    )


def _safe_project_code(raw_id: Any) -> str:
    try:
        return f"PFE-{int(raw_id):03d}"
    except (TypeError, ValueError):
        return "PFE-000"


def _sanitize_spreadsheet_cell(val: Any) -> Any:
    if isinstance(val, str) and val and val[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + val
    return val


def _solve_standalone_sync(
    *,
    projects_filename: str,
    raw_proj_bytes: bytes,
    professors_filename: Optional[str],
    raw_prof_bytes: Optional[bytes],
    use_db_professors: bool,
    use_db_rooms: bool,
    use_db_slots: bool,
    rooms_text: str,
    start_date: str,
    days_count: int,
    slots_per_day: int,
    licence_evaluators_count: int,
    master_evaluators_count: int,
    max_defenses_per_room_slot: int,
    licence_max_defenses_per_room_slot: Optional[int],
    master_max_defenses_per_room_slot: Optional[int],
    exclude_supervisor: bool,
    default_jury_capacity: int,
    time_limit_seconds: int,
    db: Session,
) -> dict:
    proj_rows = _parse_uploaded_tabular_file(projects_filename or "projects.xlsx", raw_proj_bytes)
    if not proj_rows:
        raise HTTPException(status_code=400, detail="Aucun projet détecté dans le fichier téléversé.")

    warnings: List[str] = []

    # 1. Load professors either from uploaded file OR read-only from department DB
    profs_for_jury: List[ProfessorForJury] = []
    prof_candidates: List[ProfessorCandidate] = []
    prof_by_norm_name: Dict[str, int] = {}
    professors_source = "department"

    if raw_prof_bytes is not None:
        prof_rows = _parse_uploaded_tabular_file(professors_filename or "professors.xlsx", raw_prof_bytes)
        if not prof_rows:
            raise HTTPException(status_code=400, detail="Aucun enseignant détecté dans le fichier téléversé.")
        professors_source = "file"
        pid = 1
        for idx, r in enumerate(prof_rows, start=2):
            full_name = _pick(r, "nom_complet", "full_name", "nom", "enseignant", "professeur", "name")
            if not full_name:
                warnings.append(f"Fichier enseignants ligne {idx} ignorée : nom manquant.")
                continue
            norm_prof_name = _normalize_person_name(full_name)
            if norm_prof_name in prof_by_norm_name:
                warnings.append(f"Fichier enseignants ligne {idx} ignorée : doublon détecté pour « {full_name} ».")
                continue
            grade = _pick(r, "grade", "academic_grade", "rang") or "Maître de Conférences"
            spec = _pick(r, "specialite", "academic_specialization", "speciality", "filiere") or "Informatique"
            domains = _split_list(_pick(r, "domaines", "domains", "domaine", "domain")) or [spec]
            skills = _split_list(_pick(r, "competences", "technical_skills", "skills", "technologies"))
            cap_raw = _pick(r, "capacite_jury", "maximum_jury_capacity", "capacite", "capacity")
            try:
                jury_cap = max(1, min(50, int(cap_raw))) if cap_raw else max(1, min(50, int(default_jury_capacity)))
            except ValueError:
                jury_cap = max(1, min(50, int(default_jury_capacity)))

            profs_for_jury.append(
                ProfessorForJury(
                    professor_id=pid,
                    full_name=full_name[:140],
                    department_id=1,
                    academic_grade=grade[:80],
                    academic_specialization=spec[:160],
                    domains=domains,
                    technical_skills=skills,
                    maximum_jury_capacity=jury_cap,
                    is_jury_eligible=True,
                    existing_jury_count=0,
                )
            )
            prof_candidates.append(
                ProfessorCandidate(
                    professor_id=pid,
                    user_id=pid,
                    full_name=full_name[:140],
                    email=f"prof.{pid}@standalone.local",
                    department_name="Informatique",
                    academic_grade=grade[:80],
                    academic_specialization=spec[:160],
                    domains=domains,
                    technical_skills=skills,
                    programming_languages=[],
                    frameworks=[],
                    research_interests=domains,
                    previous_experience="",
                    supervision_history=[],
                    maximum_supervision_capacity=jury_cap,
                    current_supervision_count=0,
                    availability=True,
                    department_id=1,
                )
            )
            prof_by_norm_name[norm_prof_name] = pid
            pid += 1
    elif use_db_professors:
        db_profs = (
            db.query(Professor)
            .join(User, Professor.user_id == User.id)
            .options(joinedload(Professor.user), joinedload(Professor.department))
            .filter(User.is_active.is_(True), Professor.is_jury_eligible.is_(True))
            .order_by(Professor.id)
            .all()
        )
        for p in db_profs:
            cap_eff = max(p.maximum_jury_capacity, int(default_jury_capacity))
            profs_for_jury.append(
                ProfessorForJury(
                    professor_id=p.id,
                    full_name=p.user.full_name,
                    department_id=p.department_id,
                    academic_grade=p.academic_grade,
                    academic_specialization=p.academic_specialization,
                    domains=list(p.domains or []),
                    technical_skills=list(p.technical_skills or []) + list(p.programming_languages or []) + list(p.frameworks or []),
                    maximum_jury_capacity=cap_eff,
                    is_jury_eligible=True,
                    existing_jury_count=0,
                )
            )
            prof_candidates.append(
                ProfessorCandidate(
                    professor_id=p.id,
                    user_id=p.user_id,
                    full_name=p.user.full_name,
                    email=p.user.email,
                    department_name=p.department.name if p.department else "Informatique",
                    academic_grade=p.academic_grade,
                    academic_specialization=p.academic_specialization,
                    domains=list(p.domains or []),
                    technical_skills=list(p.technical_skills or []),
                    programming_languages=list(p.programming_languages or []),
                    frameworks=list(p.frameworks or []),
                    research_interests=list(p.research_interests or []),
                    previous_experience=p.previous_experience or "",
                    supervision_history=list(p.supervision_history or []),
                    maximum_supervision_capacity=p.maximum_supervision_capacity,
                    current_supervision_count=p.current_supervision_count,
                    availability=True,
                    department_id=p.department_id,
                )
            )
            prof_by_norm_name[_normalize_person_name(p.user.full_name)] = p.id
    else:
        raise HTTPException(
            status_code=400,
            detail="Veuillez soit activer l'utilisation des enseignants du département, soit téléverser un fichier d'enseignants.",
        )

    if not profs_for_jury:
        raise HTTPException(status_code=400, detail="Aucun enseignant éligible disponible pour former les jurys.")

    # Helper to match supervisor name robustly (accent-insensitive exact match or surname+first token subset)
    def match_supervisor_id(sup_raw: str) -> Optional[int]:
        if not sup_raw:
            return None
        norm = _normalize_person_name(sup_raw)
        if norm in prof_by_norm_name:
            return prof_by_norm_name[norm]
        tokens = set(norm.split())
        if len(tokens) >= 2:
            for k, v in prof_by_norm_name.items():
                kt = set(k.split())
                if tokens <= kt or kt <= tokens:
                    return v
        return None

    # 2. Parse projects from uploaded file (100% in-memory)
    projects_in: List[ProjectForJury] = []
    proj_match_inputs: List[tuple[int, ProjectMatchInput]] = []
    raw_supervisor_by_pid: Dict[int, str] = {}
    unmatched_supervisors = 0
    proj_seq = 1
    student_seq = 1
    student_id_by_name: Dict[str, int] = {}

    for idx, r in enumerate(proj_rows, start=2):
        title = _pick(r, "titre_du_projet", "titre_projet", "project_title", "titre", "title", "sujet", "intitule")
        if not title:
            warnings.append(f"Fichier projets ligne {idx} ignorée : titre du projet manquant.")
            continue
        raw_level = _pick(r, "niveau", "level", "academic_level", "cycle")
        raw_program = _pick(
            r,
            "filiere",
            "filiere_/_specialite",
            "filiere___specialite",
            "specialite",
            "parcours",
            "program",
            "program_name",
            "specialization",
        )
        lvl, prog_name = _normalize_level_and_program(raw_level, raw_program)

        students_raw = _pick(
            r,
            "etudiants",
            "etudiant(s)",
            "etudiant",
            "students",
            "student_name",
            "groupe",
            "membres",
            "noms",
        )
        member_names = _split_student_names(students_raw)[:3]
        if not member_names:
            member_names = [f"Groupe #{proj_seq}"]
        s_ids: List[int] = []
        for mn in member_names:
            key = mn.lower()
            if key not in student_id_by_name:
                student_id_by_name[key] = student_seq
                student_seq += 1
            s_ids.append(student_id_by_name[key])

        domain = _pick(r, "domaine", "domain", "theme", "axe") or prog_name
        skills = _split_list(_pick(r, "competences", "skills", "technologies", "mots_cles", "keywords"))
        sup_raw = _pick(r, "encadrant", "supervisor", "promoteur", "encadreur", "supervisor_name")
        sup_id = match_supervisor_id(sup_raw)
        if sup_raw:
            raw_supervisor_by_pid[proj_seq] = sup_raw[:140]
        if sup_raw and sup_id is None:
            unmatched_supervisors += 1

        projects_in.append(
            ProjectForJury(
                project_id=proj_seq,
                title=title[:220],
                domain=domain[:120],
                required_skills=skills,
                supervisor_id=sup_id,
                department_id=1,
                student_name=member_names[0],
                academic_level=lvl,
                program_name=prog_name,
                program_code="",
                team_member_names=member_names,
                student_ids=s_ids,
            )
        )
        proj_match_inputs.append(
            (
                proj_seq,
                ProjectMatchInput(
                    title=title[:220],
                    description=f"{title} — {prog_name} — {domain}",
                    domain=domain[:120],
                    subdomain=prog_name[:120],
                    technical_skills=skills,
                    preferred_technologies=skills,
                    research_interests=[domain],
                    department_id=1,
                ),
            )
        )
        proj_seq += 1

    if not projects_in:
        raise HTTPException(status_code=400, detail="Aucun projet valide trouvé dans le fichier (colonne Titre requise).")

    if unmatched_supervisors > 0:
        warnings.append(
            f"{unmatched_supervisors} encadrant(s) du fichier n'ont pas trouvé de correspondance dans la liste des enseignants (nom conservé à l'affichage)."
        )

    # 3. Resolve rooms (deduplicated custom text OR department DB read-only OR sensible fallback)
    rooms_in: List[RoomInput] = []
    seen_rooms: set[str] = set()
    custom_room_names: List[str] = []
    for raw_r in rooms_text.replace("\n", ",").replace(";", ",").split(","):
        cleaned_r = raw_r.strip()
        if cleaned_r and cleaned_r.lower() not in seen_rooms:
            seen_rooms.add(cleaned_r.lower())
            custom_room_names.append(cleaned_r)
    if custom_room_names:
        for i, rname in enumerate(custom_room_names, start=1):
            rooms_in.append(RoomInput(room_id=i, name=rname[:80], capacity=35, location="Session autonome"))
    elif use_db_rooms:
        db_rooms = db.query(Room).filter(Room.is_active.is_(True)).order_by(Room.id).all()
        rooms_in = [RoomInput(room_id=r.id, name=r.name, capacity=r.capacity, location=r.location) for r in db_rooms]
    if not rooms_in:
        rooms_in = [
            RoomInput(room_id=i, name=f"Salle {i}", capacity=35, location="Bloc Informatique")
            for i in range(1, 7)
        ]

    # 4. Resolve defense slots (DB read-only OR generated in memory)
    slots_in: List[DefenseSlotInput] = []
    if use_db_slots:
        db_slots = db.query(DefenseSlot).order_by(DefenseSlot.date, DefenseSlot.start_time).all()
        slots_in = [
            DefenseSlotInput(slot_id=s.id, date=s.date, start_time=s.start_time, end_time=s.end_time, label=s.label or "")
            for s in db_slots
        ]
    if not slots_in:
        try:
            parsed_start = date.fromisoformat(start_date.strip()) if start_date.strip() else date(2027, 6, 15)
        except ValueError:
            parsed_start = date(2027, 6, 15)
        slots_in = _generate_memory_slots(parsed_start, days_count=days_count, slots_per_day=slots_per_day)

    avail_set = {(p.professor_id, s.slot_id) for p in profs_for_jury for s in slots_in}

    # 5. Compute AI compatibility matrix & solve with OR-Tools CP-SAT (ZERO DB writes!)
    weights = get_matching_weights(db, department_id=None)
    compat_matrix = matcher.compute_compatibility_matrix(
        proj_match_inputs,
        prof_candidates,
        weights=weights,
        jury_mode=True,
    )

    base_max = max(1, min(3, int(max_defenses_per_room_slot)))
    cfg = JuryConfig(
        required_roles=["PRESIDENT", "EXAMINER"],
        licence_evaluators_count=max(1, min(4, int(licence_evaluators_count))),
        master_evaluators_count=max(1, min(4, int(master_evaluators_count))),
        max_defenses_per_room_slot=base_max,
        licence_max_defenses_per_room_slot=(
            max(1, min(3, int(licence_max_defenses_per_room_slot)))
            if licence_max_defenses_per_room_slot is not None
            else base_max
        ),
        master_max_defenses_per_room_slot=(
            max(1, min(3, int(master_max_defenses_per_room_slot)))
            if master_max_defenses_per_room_slot is not None
            else 1
        ),
        exclude_supervisor=bool(exclude_supervisor),
        check_supervisor_slot_conflict=True,
        enforce_department_match=False,
        time_limit_seconds=max(5, min(60, int(time_limit_seconds))),
        weight_compatibility=100,
        weight_workload_balance=40,
        weight_slot_compactness=5,
    )

    solve_result = scheduler_engine.solve(
        projects=projects_in,
        professors=profs_for_jury,
        rooms=rooms_in,
        slots=slots_in,
        available_prof_slots=avail_set,
        conflicts=[],
        compatibility_scores=compat_matrix,
        config=cfg,
    )

    result_dict = solve_result.to_dict()
    for d in result_dict.get("scheduled_defenses", []):
        if not d.get("supervisor_name"):
            raw_sup = raw_supervisor_by_pid.get(d.get("project_id"))
            if raw_sup:
                d["supervisor_name"] = raw_sup

    return {
        "standalone": True,
        "database_modified": False,
        "parsed_projects_count": len(projects_in),
        "parsed_professors_count": len(profs_for_jury),
        "professors_source": professors_source,
        "rooms_count": len(rooms_in),
        "slots_count": len(slots_in),
        "warnings": warnings[:15],
        "result": result_dict,
    }


@standalone_router.post("/solve")
def solve_standalone_from_file(
    projects_file: UploadFile = File(...),
    professors_file: Optional[UploadFile] = File(default=None),
    use_db_professors: bool = Form(default=True),
    use_db_rooms: bool = Form(default=True),
    use_db_slots: bool = Form(default=False),
    rooms_text: str = Form(default=""),
    start_date: str = Form(default=""),
    days_count: int = Form(default=5),
    slots_per_day: int = Form(default=3),
    licence_evaluators_count: int = Form(default=1),
    master_evaluators_count: int = Form(default=2),
    max_defenses_per_room_slot: int = Form(default=1),
    licence_max_defenses_per_room_slot: Optional[int] = Form(default=None),
    master_max_defenses_per_room_slot: Optional[int] = Form(default=None),
    exclude_supervisor: bool = Form(default=True),
    default_jury_capacity: int = Form(default=12),
    time_limit_seconds: int = Form(default=20),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Run AI compatibility matching + OR-Tools CP-SAT jury scheduling completely in-memory
    from uploaded Excel/CSV files without writing anything to the database.
    Sync handler so FastAPI executes upload I/O, SQLAlchemy session, and OR-Tools safely
    in a single worker thread without blocking the asyncio event loop."""
    raw_proj_bytes = _read_upload_limited(projects_file)
    if not raw_proj_bytes:
        raise HTTPException(status_code=400, detail="Le fichier des projets est vide.")

    raw_prof_bytes: Optional[bytes] = None
    prof_filename: Optional[str] = None
    if professors_file is not None and (professors_file.filename or "").strip():
        raw_prof_bytes = _read_upload_limited(professors_file)
        if not raw_prof_bytes:
            raise HTTPException(status_code=400, detail="Le fichier des enseignants téléversé est vide.")
        prof_filename = professors_file.filename

    return _solve_standalone_sync(
        projects_filename=projects_file.filename or "projects.xlsx",
        raw_proj_bytes=raw_proj_bytes,
        professors_filename=prof_filename,
        raw_prof_bytes=raw_prof_bytes,
        use_db_professors=use_db_professors,
        use_db_rooms=use_db_rooms,
        use_db_slots=use_db_slots,
        rooms_text=rooms_text,
        start_date=start_date,
        days_count=days_count,
        slots_per_day=slots_per_day,
        licence_evaluators_count=licence_evaluators_count,
        master_evaluators_count=master_evaluators_count,
        max_defenses_per_room_slot=max_defenses_per_room_slot,
        licence_max_defenses_per_room_slot=licence_max_defenses_per_room_slot,
        master_max_defenses_per_room_slot=master_max_defenses_per_room_slot,
        exclude_supervisor=exclude_supervisor,
        default_jury_capacity=default_jury_capacity,
        time_limit_seconds=time_limit_seconds,
        db=db,
    )


class StandaloneExportPayload(BaseModel):
    scheduled_defenses: List[Dict[str, Any]] = Field(default_factory=list, max_length=2000)
    level: str = Field(default="ALL", pattern="^(ALL|L3|M2)$")
    program: Optional[str] = None


@standalone_router.post("/export.xlsx")
def export_standalone_schedule_xlsx(
    payload: StandaloneExportPayload,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> StreamingResponse:
    """Export an in-memory standalone schedule to styled Excel (.xlsx) grouped by specialization."""
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter

    items = _filter_and_sort_schedule(payload.scheduled_defenses, level=payload.level, program=payload.program)
    scope_label = (
        "MASTER 2 UNIQUEMENT"
        if payload.level == "M2"
        else "LICENCE 3 UNIQUEMENT"
        if payload.level == "L3"
        else "TOUS NIVEAUX (MASTER 2 & LICENCE 3)"
    )

    headers = [
        "Niveau",
        "Filière / Spécialité",
        "Date",
        "Créneau",
        "Salle",
        "N° Projet",
        "Titre du Projet",
        "Étudiant(s)",
        "Encadrant",
        "Commission du Jury",
    ]
    col_widths = [13, 34, 13, 15, 16, 12, 40, 28, 22, 44]
    center_cols = {1, 3, 4, 5, 6}

    grouped: OrderedDict[tuple[str, str], list[dict]] = OrderedDict()
    for item in items:
        item_lvl = "Licence 3" if (item.get("academic_level") or "M2").upper() == "L3" else "Master 2"
        prog_label = item.get("program_name") or item_lvl
        grouped.setdefault((item_lvl, prog_label), []).append(item)

    wb = Workbook()
    ws = wb.active
    ws.title = "Planning Autonome"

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
    ws["A1"].value = f"PFE CONNECT — PLANNING AUTONOME DES SOUTENANCES ({scope_label})"
    ws["A1"].font = Font(name="Calibri", size=13, bold=True, color="FFFFFF")
    ws["A1"].fill = navy_fill
    ws["A1"].alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[1].height = 30

    ws.merge_cells(f"A2:{last_col}2")
    ws["A2"].value = (
        f"Mode Autonome (par fichier) · {len(items)} soutenance(s) · "
        f"{len(grouped)} filière(s) regroupées par spécialité"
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
        ws.merge_cells(f"A{cur_row}:{last_col}{cur_row}")
        gcell = ws.cell(row=cur_row, column=1, value=f"▸ {prog_label}  —  {len(grp_items)} soutenance(s)")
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
                f"{_JURY_ROLE_FR.get(m.get('role', ''), m.get('role', ''))}: "
                f"{_clean_name(m.get('professor_name'))} ({m.get('compatibility_score', 0)}%)"
                for m in (item.get("jury_members") or [])
            )
            row_vals = [
                _sanitize_spreadsheet_cell(lvl_label),
                _sanitize_spreadsheet_cell(prog_label),
                _sanitize_spreadsheet_cell(item.get("date", "")),
                _sanitize_spreadsheet_cell(f"{item.get('start_time', '')} - {item.get('end_time', '')}"),
                _sanitize_spreadsheet_cell(item.get("room_name", "")),
                _safe_project_code(item.get("project_id")),
                _sanitize_spreadsheet_cell(item.get("project_title", "")),
                _sanitize_spreadsheet_cell(_format_students_cell(item)),
                _sanitize_spreadsheet_cell(_clean_name(item.get("supervisor_name")) or "Non spécifié"),
                _sanitize_spreadsheet_cell(jury_str),
            ]
            row_fill = zebra_fill if idx_in_grp % 2 == 1 else white_fill
            ws.row_dimensions[cur_row].height = 26
            for c_idx, val in enumerate(row_vals, 1):
                cell = ws.cell(row=cur_row, column=c_idx, value=val)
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
    suffix = "_master2" if payload.level == "M2" else "_licence3" if payload.level == "L3" else "_tous"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="planning_autonome{suffix}.xlsx"'},
    )


@standalone_router.post("/export.csv")
def export_standalone_schedule_csv(
    payload: StandaloneExportPayload,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> StreamingResponse:
    """Export an in-memory standalone schedule to UTF-8 BOM CSV grouped/ordered by specialization."""
    items = _filter_and_sort_schedule(payload.scheduled_defenses, level=payload.level, program=payload.program)
    out = io.StringIO()
    out.write("\ufeff")
    writer = csv.writer(out, delimiter=";")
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
            "Encadrant",
            "Membres du Jury",
        ]
    )
    for item in items:
        lvl_label = "Licence 3" if (item.get("academic_level") or "M2").upper() == "L3" else "Master 2"
        prog_label = item.get("program_name") or lvl_label
        jury_str = " | ".join(
            f"{_JURY_ROLE_FR.get(m.get('role', ''), m.get('role', ''))}: "
            f"{_clean_name(m.get('professor_name'))} ({m.get('compatibility_score', 0)}%)"
            for m in (item.get("jury_members") or [])
        )
        writer.writerow(
            [
                _sanitize_spreadsheet_cell(lvl_label),
                _sanitize_spreadsheet_cell(prog_label),
                _sanitize_spreadsheet_cell(item.get("date", "")),
                _sanitize_spreadsheet_cell(item.get("start_time", "")),
                _sanitize_spreadsheet_cell(item.get("end_time", "")),
                _sanitize_spreadsheet_cell(item.get("room_name", "")),
                _safe_project_code(item.get("project_id")),
                _sanitize_spreadsheet_cell(item.get("project_title", "")),
                _sanitize_spreadsheet_cell(_format_students_cell(item)),
                _sanitize_spreadsheet_cell(_clean_name(item.get("supervisor_name")) or "Non spécifié"),
                _sanitize_spreadsheet_cell(jury_str),
            ]
        )
    out.seek(0)
    suffix = "_master2" if payload.level == "M2" else "_licence3" if payload.level == "L3" else "_tous"
    return StreamingResponse(
        iter([out.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="planning_autonome{suffix}.csv"'},
    )
