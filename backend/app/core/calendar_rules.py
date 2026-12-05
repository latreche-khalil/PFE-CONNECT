"""Configurable Official PFE Campaign Calendar (Per-Level L3 & M2 Phases) + Optional Strict Enforcement."""
from __future__ import annotations

from datetime import date
from typing import Dict, List, Optional

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.entities import Student, SystemConfiguration

CALENDAR_CONFIG_KEY = "pfe_campaign_calendar"
PHASE_FLAGS_CONFIG_KEY = "campaign_phase_flags"

DEFAULT_PHASE_FLAGS: Dict[str, bool] = {
    "team_formation_open": True,
    "topic_selection_open": True,
    "supervisor_selection_open": True,
    "defense_scheduling_open": True,
    "grading_open": True,
}

_PHASE_KEY_TO_FLAG = {
    "team_formation": ("team_formation_open", "Formation des groupes"),
    "topic_selection": ("topic_selection_open", "Choix / dépôt du sujet PFE"),
    "project_selection": ("topic_selection_open", "Choix / dépôt du sujet PFE"),
    "supervisor_selection": ("supervisor_selection_open", "Choix & affectation de l'encadrant"),
    "defense_scheduling": ("defense_scheduling_open", "Planification des soutenances"),
    "grading": ("grading_open", "Saisie des notes de soutenance"),
}

DEFAULT_PFE_PHASES_M2: List[Dict[str, str]] = [
    {
        "key": "team_formation",
        "label": "Création et constitution des groupes",
        "start_date": "2026-10-01",
        "end_date": "2026-11-01",
        "description": "Création des groupes (1 à 4 étudiants de la même spécialité) et validation des membres.",
    },
    {
        "key": "topic_publication",
        "label": "Publication des sujets PFE (Enseignants)",
        "start_date": "2026-10-15",
        "end_date": "2026-11-15",
        "description": "Proposition et publication officielle des sujets PFE par les enseignants-chercheurs.",
    },
    {
        "key": "project_selection",
        "label": "Choix du sujet & de l'encadrant",
        "start_date": "2026-11-02",
        "end_date": "2026-12-15",
        "description": "Sélection du sujet, matching IA et envoi des demandes d'encadrement.",
    },
    {
        "key": "execution_tracking",
        "label": "Réalisation & suivi du mémoire (7 étapes)",
        "start_date": "2026-12-16",
        "end_date": "2027-05-15",
        "description": "Développement, suivi des 7 étapes officielles et dépôt des livrables intermédiaires.",
    },
    {
        "key": "final_submission",
        "label": "Dépôt final du mémoire & autorisation de soutenance",
        "start_date": "2027-05-16",
        "end_date": "2027-06-05",
        "description": "Validation de la version finale du mémoire et autorisation de passage devant le jury.",
    },
    {
        "key": "defenses",
        "label": "Soutenances & délibérations des jurys",
        "start_date": "2027-06-10",
        "end_date": "2027-06-30",
        "description": "Passages devant les jurys, saisie des notes et publication officielle des résultats.",
    },
]

DEFAULT_PFE_PHASES_L3: List[Dict[str, str]] = [
    {
        "key": "team_formation",
        "label": "Création et constitution des groupes",
        "start_date": "2026-10-01",
        "end_date": "2026-11-01",
        "description": "Création des groupes L3 (1 à 4 étudiants de la même spécialité) et validation des membres.",
    },
    {
        "key": "topic_publication",
        "label": "Publication des sujets PFE (Enseignants)",
        "start_date": "2026-10-15",
        "end_date": "2026-11-15",
        "description": "Ouverture des sujets de Licence 3 par les enseignants.",
    },
    {
        "key": "project_selection",
        "label": "Choix du sujet & de l'encadrant",
        "start_date": "2026-11-02",
        "end_date": "2026-12-15",
        "description": "Sélection du sujet L3, matching IA et validation de l'encadrant.",
    },
    {
        "key": "execution_tracking",
        "label": "Réalisation & suivi du projet (7 étapes)",
        "start_date": "2026-12-16",
        "end_date": "2027-05-05",
        "description": "Développement applicatif, suivi des étapes et livrables.",
    },
    {
        "key": "final_submission",
        "label": "Dépôt final du rapport & autorisation de soutenance",
        "start_date": "2027-05-06",
        "end_date": "2027-05-22",
        "description": "Remise du rapport final L3 et validation encadrant.",
    },
    {
        "key": "defenses",
        "label": "Soutenances & délibérations Licence 3",
        "start_date": "2027-05-25",
        "end_date": "2027-06-10",
        "description": "Évaluations et délibérations de Licence 3.",
    },
]

# Backward-compatible alias
DEFAULT_PFE_PHASES = DEFAULT_PFE_PHASES_M2


def calendar_config_key(level: str = "M2") -> str:
    lvl = (level or "M2").upper()
    return "pfe_campaign_calendar_l3" if lvl == "L3" else CALENDAR_CONFIG_KEY


def detect_student_level(student: Optional[Student]) -> str:
    if not student:
        return "M2"
    text = f"{student.academic_year or ''} {student.specialization or ''}".lower()
    if "licence" in text or "l3" in text:
        return "L3"
    return "M2"


def _parse_iso_date(val: str) -> Optional[date]:
    try:
        return date.fromisoformat(val)
    except Exception:
        return None


_FRENCH_MONTHS = (
    "",
    "janvier",
    "février",
    "mars",
    "avril",
    "mai",
    "juin",
    "juillet",
    "août",
    "septembre",
    "octobre",
    "novembre",
    "décembre",
)


def _format_date_fr(iso: str) -> str:
    d = _parse_iso_date(iso)
    if not d:
        return iso
    return f"{d.day} {_FRENCH_MONTHS[d.month]} {d.year}"


def _compute_phase_status(start_str: str, end_str: str, today: date) -> Dict[str, object]:
    s = _parse_iso_date(start_str)
    e = _parse_iso_date(end_str)
    if not s or not e:
        return {"status": "OPEN", "days_remaining": None, "days_until_start": None}
    if today < s:
        return {
            "status": "UPCOMING",
            "days_remaining": None,
            "days_until_start": (s - today).days,
        }
    if today > e:
        return {
            "status": "CLOSED",
            "days_remaining": 0,
            "days_until_start": None,
        }
    return {
        "status": "OPEN",
        "days_remaining": (e - today).days,
        "days_until_start": 0,
    }


def get_pfe_calendar(db: Session, level: str = "M2") -> dict:
    """Return the persisted PFE campaign calendar for a given level (L3 or M2) with live statuses."""
    lvl = "L3" if (level or "M2").upper() == "L3" else "M2"
    key = calendar_config_key(lvl)
    row = db.query(SystemConfiguration).filter_by(key=key).first()
    enforce = False
    stored_phases = DEFAULT_PFE_PHASES_L3 if lvl == "L3" else DEFAULT_PFE_PHASES_M2
    if row and isinstance(row.value, dict):
        enforce = bool(row.value.get("enforce_deadlines", False))
        if isinstance(row.value.get("phases"), list) and row.value["phases"]:
            stored_phases = row.value["phases"]

    today = date.today()
    enriched = []
    for p in stored_phases:
        meta = _compute_phase_status(p.get("start_date", ""), p.get("end_date", ""), today)
        enriched.append(
            {
                "key": p["key"],
                "label": p["label"],
                "start_date": p["start_date"],
                "end_date": p["end_date"],
                "description": p.get("description", ""),
                **meta,
            }
        )

    return {
        "level": lvl,
        "today": today.isoformat(),
        "enforce_deadlines": enforce,
        "phases": enriched,
    }


def get_campaign_phases(db: Session) -> Dict[str, object]:
    """Return active PFE campaign phase switches (default all open unless locked by Department Head)."""
    flags = dict(DEFAULT_PHASE_FLAGS)
    row = db.query(SystemConfiguration).filter_by(key=PHASE_FLAGS_CONFIG_KEY).first()
    if row and isinstance(row.value, dict):
        for k in DEFAULT_PHASE_FLAGS:
            if k in row.value:
                flags[k] = bool(row.value[k])

    if (
        not flags["team_formation_open"]
        and not flags["topic_selection_open"]
        and flags["supervisor_selection_open"]
        and flags["defense_scheduling_open"]
        and flags["grading_open"]
    ):
        preset = "SUPERVISION_AND_DEFENSES"
    elif all(flags.values()):
        preset = "FULL_CAMPAIGN"
    else:
        preset = "CUSTOM"

    return {**flags, "active_preset": preset}


def assert_phase_open(db: Session, phase_key: str, level: str = "M2") -> None:
    """Enforce explicit phase locks first, then optional calendar date windows when `enforce_deadlines` is on."""
    mapping = _PHASE_KEY_TO_FLAG.get(phase_key)
    if mapping:
        flag_name, label = mapping
        phases = get_campaign_phases(db)
        if not phases.get(flag_name, True):
            raise HTTPException(
                status_code=403,
                detail=(
                    f"La phase « {label} » est actuellement clôturée par l'administration du département."
                ),
            )

    cal = get_pfe_calendar(db, level=level)
    if not cal["enforce_deadlines"]:
        return

    phase = next((p for p in cal["phases"] if p["key"] == phase_key), None)
    if not phase:
        return

    if phase["status"] == "UPCOMING":
        raise HTTPException(
            status_code=403,
            detail=(
                f"La phase « {phase['label']} » ({cal['level']}) n'est pas encore ouverte "
                f"(période prévue : du {_format_date_fr(phase['start_date'])} au {_format_date_fr(phase['end_date'])})."
            ),
        )
    if phase["status"] == "CLOSED":
        raise HTTPException(
            status_code=403,
            detail=(
                f"La phase « {phase['label']} » ({cal['level']}) est clôturée depuis le {_format_date_fr(phase['end_date'])} "
                f"(période : du {_format_date_fr(phase['start_date'])} au {_format_date_fr(phase['end_date'])}). "
                f"Contactez le responsable du département pour toute dérogation."
            ),
        )
