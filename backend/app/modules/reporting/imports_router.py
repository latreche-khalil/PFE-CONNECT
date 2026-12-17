"""Bulk CSV/Excel preview, confirm, and direct CSV import routes."""
from __future__ import annotations

import io
import re
import unicodedata
from typing import List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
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
    DefenseSlot,
    Department,
    DepartmentMatchingConfig,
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
from app.modules.reporting.csv_utils import clean_name, parse_csv_rows, split_list_field
from app.modules.teams.router import get_student_active_project

router = APIRouter()
_import_analyzer = ProjectAnalyzer()


class CsvImportPayload(BaseModel):
    """Payload for CSV import operations."""

    filename: str = Field(default="import.csv", max_length=200)
    csv_content: str = Field(min_length=5)


def _parse_csv_rows(raw_text: str) -> List[dict]:
    return parse_csv_rows(raw_text)


def _split_list(val: str) -> List[str]:
    return split_list_field(val)


def _clean_name(name: Optional[str]) -> str:
    return clean_name(name)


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

        try:
            wb = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
        except Exception:
            raise HTTPException(
                status_code=400,
                detail="Fichier Excel (.xlsx) illisible ou corrompu. Vérifiez le format et réessayez.",
            )
        try:
            ws = wb.active
            if ws is None:
                return []
            all_rows = list(ws.iter_rows(values_only=True))
        except Exception:
            raise HTTPException(
                status_code=400,
                detail="Impossible de lire les lignes du fichier Excel (.xlsx).",
            )
        finally:
            wb.close()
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
    text = unicodedata.normalize("NFKD", (name or "").strip().lower())
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    cleaned = re.sub(r"^(dr|pr|prof|m|mme|mr)\.?\s+", "", text)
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
