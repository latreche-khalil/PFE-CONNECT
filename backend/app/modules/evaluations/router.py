"""Jury Evaluation System & Configurable Grading Rubric module.

Strict academic governance:
- AI NEVER decides student grades.
- Every assigned jury member enters scores (/20) per official criterion + written remarks.
- The system deterministically computes weighted scores, organizes jury feedback, tracks audit logs,
  and allows Department Admin / Head of Department to officially approve and publish final results.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload

from app.core.calendar_rules import assert_phase_open, detect_student_level
from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.domain.enums import ProjectStatus, UserRole
from app.models.entities import (
    AcademicLevel,
    AuditLog,
    DefenseResult,
    Department,
    DepartmentAcademicRule,
    EvaluationCriterion,
    EvaluationRubric,
    JuryAssignment,
    JuryEvaluation,
    Notification,
    Professor,
    Project,
    Student,
    SystemConfiguration,
    TeamMember,
    User,
)
from app.modules.academic_config.service import get_department_rubric_criteria
from app.modules.teams.router import student_can_access_project

router = APIRouter(prefix="/evaluations", tags=["Évaluations & Notes Jury"])

DEFAULT_RUBRIC_M2 = [
    {"key": "technical_quality", "label": "Qualité du travail technique", "weight": 30},
    {"key": "innovation", "label": "Innovation & Originalité", "weight": 20},
    {"key": "methodology", "label": "Méthodologie & Recherche", "weight": 15},
    {"key": "documentation", "label": "Qualité du mémoire", "weight": 15},
    {"key": "presentation", "label": "Présentation orale", "weight": 10},
    {"key": "qa_defense", "label": "Maîtrise & Questions", "weight": 10},
]

DEFAULT_RUBRIC_L3 = [
    {"key": "technical_quality", "label": "Réalisation applicative", "weight": 35},
    {"key": "methodology", "label": "Analyse & Conception UML", "weight": 20},
    {"key": "documentation", "label": "Rapport de projet", "weight": 15},
    {"key": "presentation", "label": "Présentation orale", "weight": 15},
    {"key": "qa_defense", "label": "Réponses aux questions", "weight": 15},
]

DEFAULT_RUBRIC = DEFAULT_RUBRIC_M2
GRADE_FORMULA_LABEL = "Moyenne arithmétique des notes pondérées du jury (grille 100%)"


class RubricCriterion(BaseModel):
    key: str = Field(min_length=2, max_length=60)
    label: str = Field(min_length=2, max_length=160)
    weight: float = Field(ge=0, le=100)


class RubricUpdateRequest(BaseModel):
    level: str = Field(default="M2", pattern="^(L3|M2)$")
    criteria: List[RubricCriterion] = Field(min_length=1)


class SubmitEvaluationRequest(BaseModel):
    criteria_scores: Dict[str, float]
    comments: str = Field(default="", max_length=2500)
    revision_reason: Optional[str] = Field(default=None, max_length=500)


class PresidentVerifyRequest(BaseModel):
    note: str = Field(default="", max_length=600)


def _rubric_config_key(level: str = "M2") -> str:
    return "evaluation_rubric_l3" if (level or "M2").upper() == "L3" else "evaluation_rubric"


def get_active_rubric(
    db: Session,
    level: str = "M2",
    department_id: Optional[int] = None,
    level_id: Optional[int] = None,
) -> List[Dict[str, object]]:
    lvl = "L3" if (level or "M2").upper() == "L3" else "M2"
    if department_id is not None:
        db_criteria = get_department_rubric_criteria(
            db, department_id=department_id, level_id=level_id, level_code=lvl
        )
        if db_criteria:
            return db_criteria
    cfg_key = _rubric_config_key(lvl)
    cfg = None
    if department_id is not None:
        cfg = (
            db.query(SystemConfiguration)
            .filter(SystemConfiguration.key == cfg_key, SystemConfiguration.department_id == department_id)
            .first()
        )
    if not cfg:
        cfg = (
            db.query(SystemConfiguration)
            .filter(SystemConfiguration.key == cfg_key, SystemConfiguration.department_id.is_(None))
            .first()
        )
    if not cfg and department_id is None:
        cfg = db.query(SystemConfiguration).filter_by(key=cfg_key).first()
    if cfg and isinstance(cfg.value, dict) and isinstance(cfg.value.get("criteria"), list):
        return cfg.value["criteria"]
    return list(DEFAULT_RUBRIC_L3 if lvl == "L3" else DEFAULT_RUBRIC_M2)


def _resolve_project_department_and_level(proj: Optional[Project]) -> tuple[Optional[int], str, Optional[int]]:
    """Resolve (department_id, level_code, level_id) consistently from project/student academic FKs."""
    if not proj:
        return None, "M2", None
    dept_id = proj.department_id or (proj.student.department_id if proj.student else None)
    level_id = proj.level_id or (proj.student.level_id if proj.student else None)
    level_code: Optional[str] = None
    if getattr(proj, "level", None) and proj.level.code:
        level_code = proj.level.code.upper()
    elif proj.student and getattr(proj.student, "level", None) and proj.student.level.code:
        level_code = proj.student.level.code.upper()
    if level_code not in ("L3", "M2"):
        level_code = detect_student_level(proj.student)
    return dept_id, level_code, level_id


def _project_level(db: Session, project_id: int) -> str:
    proj = (
        db.query(Project)
        .options(
            joinedload(Project.level),
            joinedload(Project.student).joinedload(Student.level),
        )
        .filter(Project.id == project_id)
        .first()
    )
    _, lvl, _ = _resolve_project_department_and_level(proj)
    return lvl


def compute_mention(
    score_20: float,
    mention_thresholds: Optional[List[Dict[str, object]]] = None,
) -> str:
    if mention_thresholds:
        for item in sorted(mention_thresholds, key=lambda x: float(x.get("min_score", 0)), reverse=True):
            if score_20 >= float(item.get("min_score", 0)):
                return str(item.get("label", "Passable"))
    if score_20 >= 18.0:
        return "Excellent"
    if score_20 >= 16.0:
        return "Très Bien"
    if score_20 >= 14.0:
        return "Bien"
    if score_20 >= 12.0:
        return "Assez Bien"
    if score_20 >= 10.0:
        return "Passable"
    return "Ajourné"


def _recompute_defense_result(db: Session, project_id: int) -> Optional[DefenseResult]:
    evals = (
        db.query(JuryEvaluation)
        .options(joinedload(JuryEvaluation.professor).joinedload(Professor.user))
        .filter(JuryEvaluation.project_id == project_id)
        .all()
    )
    if not evals:
        return None

    proj = db.query(Project).options(joinedload(Project.student)).filter_by(id=project_id).first()
    dept_id = proj.department_id if proj else None
    if dept_id is None and proj and proj.student:
        dept_id = proj.student.department_id
    thresholds = None
    if dept_id is not None:
        rule = db.query(DepartmentAcademicRule).filter_by(department_id=dept_id).first()
        if rule and rule.mention_thresholds:
            thresholds = rule.mention_thresholds

    avg_score = round(sum(e.weighted_score for e in evals) / len(evals), 2)
    mention = compute_mention(avg_score, mention_thresholds=thresholds)
    organized = [
        {
            "role": e.jury_role,
            "professor_name": e.professor.user.full_name,
            "score": round(e.weighted_score, 2),
            "comment": e.comments.strip() or "Aucune remarque écrite.",
        }
        for e in sorted(evals, key=lambda x: x.jury_role)
    ]

    result = db.query(DefenseResult).filter_by(project_id=project_id).first()
    if not result:
        result = DefenseResult(
            project_id=project_id,
            final_score=avg_score,
            mention=mention,
            status="DRAFT",
            organized_feedback=organized,
        )
        db.add(result)
    else:
        result.final_score = avg_score
        result.mention = mention
        result.organized_feedback = organized
        # If modified after president verification or approval, revert to DRAFT cleanly
        if result.status in ("APPROVED", "PRESIDENT_VERIFIED"):
            result.status = "DRAFT"
            result.approved_at = None
            result.approved_by_user_id = None
    db.flush()
    return result


@router.get("/rubric")
def read_rubric(
    level: str = Query(default="M2", pattern="^(L3|M2)$"),
    department_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    lvl = level.upper()
    resolved_dept_id = department_id or current_user.department_id
    if resolved_dept_id is None and current_user.student_profile:
        resolved_dept_id = current_user.student_profile.department_id
    elif resolved_dept_id is None and current_user.professor_profile:
        resolved_dept_id = current_user.professor_profile.department_id
    criteria = get_active_rubric(db, level=lvl, department_id=resolved_dept_id)
    total = sum(float(c["weight"]) for c in criteria)
    return {
        "level": lvl,
        "department_id": resolved_dept_id,
        "criteria": criteria,
        "total_weight": round(total, 2),
        "formula_label": GRADE_FORMULA_LABEL,
    }


@router.put("/rubric")
def update_rubric(
    payload: RubricUpdateRequest,
    department_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    total = sum(c.weight for c in payload.criteria)
    if abs(total - 100.0) > 0.01:
        raise HTTPException(
            status_code=400,
            detail=f"La somme des poids de la grille d'évaluation doit être égale à 100% (actuellement {total:.1f}%).",
        )
    lvl = payload.level.upper()
    cfg_key = _rubric_config_key(lvl)
    data = {"level": lvl, "criteria": [c.model_dump() for c in payload.criteria]}

    target_dept_id = department_id or admin.department_id
    if target_dept_id is None:
        first_dept = db.query(Department).order_by(Department.id).first()
        target_dept_id = first_dept.id if first_dept else None

    if target_dept_id is not None:
        cfg = (
            db.query(SystemConfiguration)
            .filter(SystemConfiguration.key == cfg_key, SystemConfiguration.department_id == target_dept_id)
            .first()
        )
    else:
        cfg = (
            db.query(SystemConfiguration)
            .filter(SystemConfiguration.key == cfg_key, SystemConfiguration.department_id.is_(None))
            .first()
        )
    if cfg:
        cfg.value = data
    else:
        db.add(SystemConfiguration(department_id=target_dept_id, key=cfg_key, value=data))

    if target_dept_id is not None:
        lvl_row = (
            db.query(AcademicLevel)
            .filter(AcademicLevel.department_id == target_dept_id, AcademicLevel.code == lvl)
            .first()
        )
        rubric_row = (
            db.query(EvaluationRubric)
            .filter(
                EvaluationRubric.department_id == target_dept_id,
                EvaluationRubric.level_id == (lvl_row.id if lvl_row else None),
            )
            .first()
        )
        if not rubric_row:
            rubric_row = EvaluationRubric(
                department_id=target_dept_id,
                level_id=lvl_row.id if lvl_row else None,
                name=f"Grille {lvl}",
                max_score=20.0,
                is_active=True,
            )
            db.add(rubric_row)
            db.flush()
        db.query(EvaluationCriterion).filter(EvaluationCriterion.rubric_id == rubric_row.id).delete()
        for idx, c in enumerate(payload.criteria, start=1):
            db.add(
                EvaluationCriterion(
                    rubric_id=rubric_row.id,
                    code=c.key,
                    label=c.label,
                    weight=c.weight,
                    order_index=idx,
                )
            )

    db.add(
        AuditLog(
            user_id=admin.id,
            action="EVALUATION_RUBRIC_UPDATED",
            entity_type="SystemConfiguration",
            details=data,
        )
    )
    db.commit()
    return {
        "level": lvl,
        "criteria": data["criteria"],
        "total_weight": 100.0,
        "formula_label": GRADE_FORMULA_LABEL,
    }


@router.get("/my-jury-assignments")
def list_my_jury_assignments(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PROFESSOR)),
) -> list:
    """Strict separation of Jury Member role from Supervisor role: lists ONLY projects where this professor is on the jury."""
    prof = db.query(Professor).filter(Professor.user_id == current_user.id).first()
    if not prof:
        return []

    assignments = (
        db.query(JuryAssignment)
        .options(
            joinedload(JuryAssignment.project).joinedload(Project.level),
            joinedload(JuryAssignment.project).joinedload(Project.student).joinedload(Student.user),
            joinedload(JuryAssignment.project).joinedload(Project.student).joinedload(Student.level),
            joinedload(JuryAssignment.project).joinedload(Project.supervisor).joinedload(Professor.user),
            joinedload(JuryAssignment.room),
            joinedload(JuryAssignment.defense_slot),
        )
        .filter(JuryAssignment.professor_id == prof.id)
        .all()
    )

    my_evals = {
        e.project_id: e
        for e in db.query(JuryEvaluation).filter(JuryEvaluation.professor_id == prof.id).all()
    }
    results_map = {
        r.project_id: r
        for r in db.query(DefenseResult).filter(
            DefenseResult.project_id.in_([a.project_id for a in assignments])
        ).all()
    } if assignments else {}

    rubric_cache: Dict[tuple[Optional[int], Optional[int], str], List[Dict[str, object]]] = {}
    proj_ids = [a.project_id for a in assignments]
    eval_counts_by_proj: Dict[int, int] = {}
    jury_counts_by_proj: Dict[int, int] = {}
    if proj_ids:
        for e_row in db.query(JuryEvaluation.project_id).filter(JuryEvaluation.project_id.in_(proj_ids)).all():
            eval_counts_by_proj[e_row[0]] = eval_counts_by_proj.get(e_row[0], 0) + 1
        for a_row in db.query(JuryAssignment.project_id).filter(JuryAssignment.project_id.in_(proj_ids)).all():
            jury_counts_by_proj[a_row[0]] = jury_counts_by_proj.get(a_row[0], 0) + 1

    out = []
    for a in assignments:
        proj = a.project
        proj_dept_id, lvl, proj_level_id = _resolve_project_department_and_level(proj)
        cache_key = (proj_dept_id, proj_level_id, lvl)
        if cache_key not in rubric_cache:
            rubric_cache[cache_key] = get_active_rubric(
                db,
                level=lvl,
                department_id=proj_dept_id,
                level_id=proj_level_id,
            )
        ev = my_evals.get(proj.id)
        res = results_map.get(proj.id)
        out.append(
            {
                "assignment_id": a.id,
                "project_id": proj.id,
                "department_id": proj_dept_id,
                "project_title": proj.title,
                "project_description": proj.description,
                "academic_level": lvl,
                "rubric": rubric_cache[cache_key],
                "domain": proj.domain,
                "student_name": proj.student.user.full_name,
                "team_member_names": proj.team_member_names or [],
                "supervisor_name": proj.supervisor.user.full_name if proj.supervisor else "—",
                "jury_role": a.role,
                "jury_count": jury_counts_by_proj.get(proj.id, 1),
                "evaluations_count": eval_counts_by_proj.get(proj.id, 0),
                "room_name": a.room.name,
                "date": a.defense_slot.date.isoformat(),
                "start_time": a.defense_slot.start_time.strftime("%H:%M"),
                "end_time": a.defense_slot.end_time.strftime("%H:%M"),
                "my_evaluation": {
                    "criteria_scores": ev.criteria_scores,
                    "weighted_score": ev.weighted_score,
                    "comments": ev.comments,
                    "updated_at": ev.updated_at.isoformat(),
                }
                if ev
                else None,
                "defense_result": {
                    "final_score": res.final_score,
                    "mention": res.mention,
                    "status": res.status,
                }
                if res
                else None,
            }
        )
    out.sort(key=lambda x: (x["date"], x["start_time"]))
    return out


@router.post("/projects/{project_id}")
def submit_jury_evaluation(
    project_id: int,
    payload: SubmitEvaluationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PROFESSOR)),
) -> dict:
    """Submit or update a jury member's evaluation according to the official weighted rubric."""
    assert_phase_open(db, "grading")
    prof = db.query(Professor).filter(Professor.user_id == current_user.id).first()
    if not prof:
        raise HTTPException(status_code=404, detail="Profil enseignant introuvable.")

    assignment = (
        db.query(JuryAssignment)
        .filter_by(project_id=project_id, professor_id=prof.id)
        .first()
    )
    if not assignment:
        raise HTTPException(
            status_code=403,
            detail="Seuls les membres officiellement affectés au jury de ce projet peuvent saisir une évaluation.",
        )

    proj_obj = (
        db.query(Project)
        .options(
            joinedload(Project.level),
            joinedload(Project.student).joinedload(Student.level),
        )
        .filter_by(id=project_id)
        .first()
    )
    proj_dept_id, level, proj_level_id = _resolve_project_department_and_level(proj_obj)
    rubric = get_active_rubric(
        db,
        level=level,
        department_id=proj_dept_id,
        level_id=proj_level_id,
    )
    total_weight = sum(float(c["weight"]) for c in rubric)
    if total_weight <= 0:
        raise HTTPException(status_code=500, detail="Grille d'évaluation invalide.")

    clean_scores: Dict[str, float] = {}
    weighted_sum = 0.0
    for crit in rubric:
        key = str(crit["key"])
        weight = float(crit["weight"])
        if key not in payload.criteria_scores:
            raise HTTPException(
                status_code=400,
                detail=f"Note manquante pour le critère « {crit['label']} ».",
            )
        val = float(payload.criteria_scores[key])
        if val < 0.0 or val > 20.0:
            raise HTTPException(
                status_code=400,
                detail=f"La note pour « {crit['label']} » doit être comprise entre 0 et 20.",
            )
        clean_scores[key] = round(val, 2)
        weighted_sum += val * (weight / total_weight)

    weighted_score = round(weighted_sum, 2)

    ev = (
        db.query(JuryEvaluation)
        .filter_by(project_id=project_id, professor_id=prof.id)
        .first()
    )
    action_name = "JURY_EVALUATION_UPDATED" if ev else "JURY_EVALUATION_SUBMITTED"
    old_score = ev.weighted_score if ev else None
    clean_reason = (payload.revision_reason or "").strip()
    if ev is not None and len(clean_reason) < 3:
        raise HTTPException(
            status_code=400,
            detail="Veuillez indiquer le motif de modification de votre note (au moins 3 caractères).",
        )

    if not ev:
        ev = JuryEvaluation(
            project_id=project_id,
            professor_id=prof.id,
            jury_role=assignment.role,
            criteria_scores=clean_scores,
            weighted_score=weighted_score,
            comments=payload.comments.strip(),
        )
        db.add(ev)
    else:
        ev.criteria_scores = clean_scores
        ev.weighted_score = weighted_score
        ev.comments = payload.comments.strip()
        ev.updated_at = datetime.now(timezone.utc)
    db.flush()

    result = _recompute_defense_result(db, project_id)
    audit_details = {
        "project_id": project_id,
        "level": level,
        "role": assignment.role,
        "weighted_score": weighted_score,
    }
    if old_score is not None:
        audit_details["old_score"] = old_score
        audit_details["new_score"] = weighted_score
        audit_details["revision_reason"] = clean_reason

    db.add(
        AuditLog(
            user_id=current_user.id,
            action=action_name,
            entity_type="JuryEvaluation",
            entity_id=ev.id,
            details=audit_details,
        )
    )
    db.commit()

    return {
        "evaluation_id": ev.id,
        "project_id": project_id,
        "academic_level": level,
        "jury_role": assignment.role,
        "weighted_score": weighted_score,
        "defense_result": {
            "final_score": result.final_score,
            "mention": result.mention,
            "status": result.status,
        }
        if result
        else None,
    }


@router.post("/projects/{project_id}/president-verify")
def president_verify_defense_result(
    project_id: int,
    payload: PresidentVerifyRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PROFESSOR)),
) -> dict:
    """Jury President reviews and confirms the computed jury average before Admin official publication."""
    assert_phase_open(db, "grading")
    prof = db.query(Professor).filter(Professor.user_id == current_user.id).first()
    if not prof:
        raise HTTPException(status_code=404, detail="Profil enseignant introuvable.")

    assignment = (
        db.query(JuryAssignment)
        .filter_by(project_id=project_id, professor_id=prof.id)
        .first()
    )
    if not assignment or assignment.role.upper() != "PRESIDENT":
        raise HTTPException(
            status_code=403,
            detail="Seul le Président du Jury affecté à ce projet peut valider la délibération.",
        )

    result = db.query(DefenseResult).filter_by(project_id=project_id).first()
    if not result:
        raise HTTPException(
            status_code=400,
            detail="Aucune note n'a encore été saisie par le jury pour ce projet.",
        )
    if result.status == "APPROVED":
        raise HTTPException(status_code=400, detail="Ce résultat est déjà approuvé et publié.")
    if result.status == "PRESIDENT_VERIFIED":
        raise HTTPException(status_code=400, detail="Cette délibération a déjà été vérifiée par le président.")

    expected_jury_count = db.query(JuryAssignment).filter_by(project_id=project_id).count()
    submitted_evals_count = db.query(JuryEvaluation).filter_by(project_id=project_id).count()
    if expected_jury_count > 0 and submitted_evals_count < expected_jury_count:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Toutes les notes du jury doivent être saisies avant vérification présidentielle "
                f"({submitted_evals_count}/{expected_jury_count} membre(s) ont noté)."
            ),
        )

    result.status = "PRESIDENT_VERIFIED"
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="DEFENSE_RESULT_PRESIDENT_VERIFIED",
            entity_type="DefenseResult",
            entity_id=result.id,
            details={
                "project_id": project_id,
                "final_score": result.final_score,
                "mention": result.mention,
                "note": payload.note.strip(),
            },
        )
    )
    db.commit()
    return {
        "project_id": project_id,
        "final_score": result.final_score,
        "mention": result.mention,
        "status": result.status,
    }


@router.get("/projects/{project_id}")
def get_project_evaluation_summary(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    proj = (
        db.query(Project)
        .options(
            joinedload(Project.level),
            joinedload(Project.student).joinedload(Student.user),
            joinedload(Project.student).joinedload(Student.level),
        )
        .filter(Project.id == project_id)
        .first()
    )
    if not proj:
        raise HTTPException(status_code=404, detail="Projet introuvable.")

    viewer_scope: str
    if current_user.role == UserRole.ADMIN.value:
        viewer_scope = "ADMIN"
    elif current_user.role == UserRole.STUDENT.value:
        student = db.query(Student).filter(Student.user_id == current_user.id).first()
        if not student or not student_can_access_project(db, student.id, proj):
            raise HTTPException(status_code=403, detail="Accès refusé.")
        viewer_scope = "STUDENT"
    elif current_user.role == UserRole.PROFESSOR.value:
        prof = db.query(Professor).filter(Professor.user_id == current_user.id).first()
        if not prof:
            raise HTTPException(status_code=403, detail="Profil enseignant introuvable.")
        is_jury = (
            db.query(JuryAssignment)
            .filter_by(project_id=project_id, professor_id=prof.id)
            .first()
            is not None
        )
        is_supervisor = proj.supervisor_id == prof.id
        if is_jury:
            viewer_scope = "JURY_MEMBER"
        elif is_supervisor:
            viewer_scope = "SUPERVISOR"
        else:
            raise HTTPException(
                status_code=403,
                detail="Accès refusé : seuls l'encadrant du projet, les membres du jury affectés ou l'administration peuvent consulter ces évaluations.",
            )
    else:
        raise HTTPException(status_code=403, detail="Accès refusé.")

    proj_dept_id, level, proj_level_id = _resolve_project_department_and_level(proj)
    rubric = get_active_rubric(db, level=level, department_id=proj_dept_id, level_id=proj_level_id)
    result = db.query(DefenseResult).filter_by(project_id=project_id).first()
    jury_members_count = db.query(JuryAssignment).filter_by(project_id=project_id).count()

    # For students, expose official grade + organized feedback ONLY once APPROVED by administration
    if viewer_scope == "STUDENT":
        if not result or result.status != "APPROVED":
            return {
                "project_id": project_id,
                "rubric": rubric,
                "is_published": False,
                "status_message": "Les résultats officiels de soutenance seront publiés après validation par le département.",
                "defense_result": None,
            }
        return {
            "project_id": project_id,
            "rubric": rubric,
            "is_published": True,
            "defense_result": {
                "final_score": result.final_score,
                "mention": result.mention,
                "status": result.status,
                "approved_at": result.approved_at.isoformat() if result.approved_at else None,
                "organized_feedback": result.organized_feedback,
            },
        }

    # For non-jury supervisors, expose official defense_result ONLY once APPROVED
    # (confidential jury deliberation drafts and raw per-evaluator criteria remain restricted to jury & admin).
    if viewer_scope == "SUPERVISOR":
        if not result or result.status != "APPROVED":
            return {
                "project_id": project_id,
                "rubric": rubric,
                "expected_jury_count": jury_members_count,
                "is_published": False,
                "status_message": "Les résultats officiels de soutenance seront visibles après validation par le département.",
                "evaluations": [],
                "defense_result": None,
            }
        return {
            "project_id": project_id,
            "rubric": rubric,
            "expected_jury_count": jury_members_count,
            "is_published": True,
            "evaluations": [],
            "defense_result": {
                "final_score": result.final_score,
                "mention": result.mention,
                "status": result.status,
                "approved_at": result.approved_at.isoformat() if result.approved_at else None,
                "organized_feedback": result.organized_feedback,
            },
        }

    # ADMIN and assigned JURY_MEMBER receive full deliberation evaluations
    evals = (
        db.query(JuryEvaluation)
        .options(joinedload(JuryEvaluation.professor).joinedload(Professor.user))
        .filter(JuryEvaluation.project_id == project_id)
        .all()
    )
    return {
        "project_id": project_id,
        "rubric": rubric,
        "expected_jury_count": jury_members_count,
        "submitted_evaluations_count": len(evals),
        "evaluations": [
            {
                "id": e.id,
                "professor_id": e.professor_id,
                "professor_name": e.professor.user.full_name,
                "jury_role": e.jury_role,
                "criteria_scores": e.criteria_scores,
                "weighted_score": e.weighted_score,
                "comments": e.comments,
                "updated_at": e.updated_at.isoformat(),
            }
            for e in evals
        ],
        "defense_result": {
            "final_score": result.final_score,
            "mention": result.mention,
            "status": result.status,
            "approved_at": result.approved_at.isoformat() if result.approved_at else None,
            "organized_feedback": result.organized_feedback,
        }
        if result
        else None,
    }


@router.get("/all")
def list_all_defense_evaluations_admin(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> list:
    """Admin / Head of Department overview of all scheduled defenses and their jury evaluations."""
    assignments = (
        db.query(JuryAssignment)
        .options(
            joinedload(JuryAssignment.project).joinedload(Project.level),
            joinedload(JuryAssignment.project).joinedload(Project.student).joinedload(Student.user),
            joinedload(JuryAssignment.project).joinedload(Project.student).joinedload(Student.level),
            joinedload(JuryAssignment.professor).joinedload(Professor.user),
            joinedload(JuryAssignment.room),
            joinedload(JuryAssignment.defense_slot),
        )
        .all()
    )
    by_proj: Dict[int, List[JuryAssignment]] = {}
    for a in assignments:
        by_proj.setdefault(a.project_id, []).append(a)

    evals_by_proj: Dict[int, List[JuryEvaluation]] = {}
    for ev in db.query(JuryEvaluation).options(joinedload(JuryEvaluation.professor).joinedload(Professor.user)).all():
        evals_by_proj.setdefault(ev.project_id, []).append(ev)

    results_by_proj = {r.project_id: r for r in db.query(DefenseResult).all()}

    rows = []
    for pid, a_list in by_proj.items():
        first = a_list[0]
        proj = first.project
        if not proj:
            continue
        proj_dept_id, proj_level_code, _ = _resolve_project_department_and_level(proj)
        evs = evals_by_proj.get(pid, [])
        res = results_by_proj.get(pid)
        rows.append(
            {
                "project_id": pid,
                "department_id": proj_dept_id,
                "project_title": proj.title,
                "academic_level": proj_level_code,
                "has_president": any(a.role.upper() == "PRESIDENT" for a in a_list),
                "student_name": proj.student.user.full_name if (proj.student and proj.student.user) else "—",
                "domain": proj.domain,
                "date": first.defense_slot.date.isoformat() if first.defense_slot else "",
                "start_time": first.defense_slot.start_time.strftime("%H:%M") if first.defense_slot else "",
                "room_name": first.room.name if first.room else "—",
                "jury_count": len(a_list),
                "evaluations_count": len(evs),
                "evaluations": [
                    {
                        "professor_name": e.professor.user.full_name if (e.professor and e.professor.user) else "—",
                        "jury_role": e.jury_role,
                        "weighted_score": e.weighted_score,
                        "comments": e.comments,
                    }
                    for e in evs
                ],
                "final_score": res.final_score if res else None,
                "mention": res.mention if res else None,
                "result_status": res.status if res else "PENDING",
                "approved_at": res.approved_at.isoformat() if res and res.approved_at else None,
            }
        )
    rows.sort(key=lambda x: (x["date"], x["start_time"]))
    return rows


class AdminDefenseRecordRequest(BaseModel):
    direct_final_score: float = Field(ge=0.0, le=100.0)
    comments: str = Field(default="", max_length=1200)
    reason: str = Field(min_length=3, max_length=300)
    auto_approve: bool = False


def _project_grading_rule(db: Session, proj: Project) -> tuple[Optional[dict], float]:
    dept_id = proj.department_id
    if dept_id is None and proj.student:
        dept_id = proj.student.department_id
    if dept_id is not None:
        rule = db.query(DepartmentAcademicRule).filter_by(department_id=dept_id).first()
        if rule:
            scale_max = float(rule.grading_scale_max or 20.0)
            return (rule.mention_thresholds or None), scale_max
    return None, 20.0


def _notify_students_result_published(
    db: Session,
    proj: Project,
    result: DefenseResult,
    team_members_by_team: Optional[Dict[int, List[TeamMember]]] = None,
    scale_max: float = 20.0,
) -> None:
    notify_user_ids: List[int] = []
    if proj.student and proj.student.user_id:
        notify_user_ids.append(proj.student.user_id)
    if proj.team_id is not None:
        if team_members_by_team is not None:
            t_members = team_members_by_team.get(proj.team_id, [])
        else:
            t_members = (
                db.query(TeamMember)
                .options(joinedload(TeamMember.student))
                .filter(TeamMember.team_id == proj.team_id)
                .all()
            )
        for tm in t_members:
            if tm.student and tm.student.user_id and tm.student.user_id not in notify_user_ids:
                notify_user_ids.append(tm.student.user_id)
    scale_txt = int(scale_max) if float(scale_max).is_integer() else round(scale_max, 1)
    for uid in notify_user_ids:
        db.add(
            Notification(
                user_id=uid,
                title="Résultat officiel de soutenance PFE publié",
                message=f"Votre note finale pour « {proj.title} » a été validée : {result.final_score:.2f}/{scale_txt} (Mention : {result.mention}).",
            )
        )


@router.post("/projects/{project_id}/admin-record")
def admin_record_defense_grade(
    project_id: int,
    payload: AdminDefenseRecordRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Record or update an official PV defense grade from Department Administration with mandatory audit trail."""
    assert_phase_open(db, "grading")
    proj = (
        db.query(Project)
        .options(
            joinedload(Project.level),
            joinedload(Project.student).joinedload(Student.user),
            joinedload(Project.student).joinedload(Student.level),
        )
        .filter(Project.id == project_id)
        .first()
    )
    if not proj:
        raise HTTPException(status_code=404, detail="Projet introuvable.")

    thresholds, scale_max = _project_grading_rule(db, proj)
    score = round(float(payload.direct_final_score), 2)
    if score > scale_max:
        raise HTTPException(
            status_code=400,
            detail=f"La note saisie ({score}) dépasse le barème maximal du département ({scale_max}).",
        )
    mention = compute_mention(score, mention_thresholds=thresholds)

    result = db.query(DefenseResult).filter_by(project_id=project_id).first()
    old_score = result.final_score if result else None
    feedback_entry = {
        "role": "ADMIN_PV",
        "professor_name": f"Secrétariat / Chef Dépt. ({admin.full_name})",
        "score": score,
        "comment": payload.comments.strip() or f"Saisie PV officielle : {payload.reason.strip()}",
    }

    if not result:
        result = DefenseResult(
            project_id=project_id,
            final_score=score,
            mention=mention,
            status="APPROVED" if payload.auto_approve else "DRAFT",
            organized_feedback=[feedback_entry],
            approved_by_user_id=admin.id if payload.auto_approve else None,
            approved_at=datetime.now(timezone.utc) if payload.auto_approve else None,
        )
        db.add(result)
        db.flush()
    else:
        result.final_score = score
        result.mention = mention
        existing_fb = [f for f in (result.organized_feedback or []) if f.get("role") != "ADMIN_PV"]
        result.organized_feedback = existing_fb + [feedback_entry]
        if payload.auto_approve:
            result.status = "APPROVED"
            result.approved_by_user_id = admin.id
            result.approved_at = datetime.now(timezone.utc)
        else:
            result.status = "DRAFT"
            result.approved_by_user_id = None
            result.approved_at = None
            if proj.status == ProjectStatus.DEFENDED.value:
                proj.status = ProjectStatus.SCHEDULED.value

    if payload.auto_approve:
        proj.status = ProjectStatus.DEFENDED.value
        _notify_students_result_published(db, proj, result, scale_max=scale_max)

    db.add(
        AuditLog(
            user_id=admin.id,
            action="ADMIN_DEFENSE_GRADE_RECORDED",
            entity_type="DefenseResult",
            entity_id=result.id,
            details={
                "project_id": project_id,
                "old_score": old_score,
                "new_score": score,
                "mention": mention,
                "reason": payload.reason.strip(),
                "auto_approve": payload.auto_approve,
            },
        )
    )
    db.commit()
    return {
        "project_id": project_id,
        "final_score": result.final_score,
        "mention": result.mention,
        "status": result.status,
    }


def _apply_result_approval(
    db: Session,
    proj: Project,
    result: DefenseResult,
    admin: User,
    team_members_by_team: Optional[Dict[int, List[TeamMember]]] = None,
    scale_max: float = 20.0,
) -> None:
    result.status = "APPROVED"
    result.approved_by_user_id = admin.id
    result.approved_at = datetime.now(timezone.utc)
    proj.status = ProjectStatus.DEFENDED.value
    _notify_students_result_published(
        db,
        proj,
        result,
        team_members_by_team=team_members_by_team,
        scale_max=scale_max,
    )
    db.add(
        AuditLog(
            user_id=admin.id,
            action="DEFENSE_RESULT_APPROVED",
            entity_type="DefenseResult",
            entity_id=result.id,
            details={"project_id": proj.id, "final_score": result.final_score, "mention": result.mention},
        )
    )


@router.post("/projects/{project_id}/approve")
def approve_final_defense_result(
    project_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Official Head-of-Department / Admin ratification of the computed defense grade."""
    result = db.query(DefenseResult).filter_by(project_id=project_id).first()
    if not result:
        raise HTTPException(
            status_code=400,
            detail="Aucune évaluation de jury n'a encore été soumise pour ce projet.",
        )
    if result.status == "APPROVED":
        raise HTTPException(
            status_code=400,
            detail="Ce résultat est déjà approuvé et publié.",
        )

    proj = (
        db.query(Project)
        .options(
            joinedload(Project.level),
            joinedload(Project.student).joinedload(Student.user),
            joinedload(Project.student).joinedload(Student.level),
        )
        .filter(Project.id == project_id)
        .first()
    )
    if not proj:
        raise HTTPException(status_code=404, detail="Projet introuvable.")

    _, scale_max = _project_grading_rule(db, proj)
    _apply_result_approval(db, proj, result, admin, scale_max=scale_max)
    db.commit()
    return {
        "project_id": project_id,
        "final_score": result.final_score,
        "mention": result.mention,
        "status": result.status,
    }


@router.post("/approve-all")
def approve_all_ready_defense_results(
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    """Batch-approve all graded defense results that are DRAFT or PRESIDENT_VERIFIED."""
    pending_results = db.query(DefenseResult).filter(DefenseResult.status != "APPROVED").all()
    if not pending_results:
        return {"approved_count": 0}
    proj_ids = [r.project_id for r in pending_results]
    projs = {
        p.id: p
        for p in db.query(Project)
        .options(joinedload(Project.student).joinedload(Student.user))
        .filter(Project.id.in_(proj_ids))
        .all()
    }
    team_ids = list({p.team_id for p in projs.values() if p.team_id is not None})
    team_members_by_team: Dict[int, List[TeamMember]] = {}
    if team_ids:
        for tm in (
            db.query(TeamMember)
            .options(joinedload(TeamMember.student))
            .filter(TeamMember.team_id.in_(team_ids))
            .all()
        ):
            team_members_by_team.setdefault(tm.team_id, []).append(tm)

    dept_scales = {
        rule.department_id: float(rule.grading_scale_max or 20.0)
        for rule in db.query(DepartmentAcademicRule).all()
    }

    approved_count = 0
    for res in pending_results:
        proj = projs.get(res.project_id)
        if proj:
            dept_id = proj.department_id or (proj.student.department_id if proj.student else None)
            scale_max = dept_scales.get(dept_id, 20.0) if dept_id is not None else 20.0
            _apply_result_approval(
                db,
                proj,
                res,
                admin,
                team_members_by_team=team_members_by_team,
                scale_max=scale_max,
            )
            approved_count += 1
    db.add(
        AuditLog(
            user_id=admin.id,
            action="BULK_DEFENSE_RESULTS_APPROVED",
            entity_type="DefenseResult",
            details={"approved_count": approved_count},
        )
    )
    db.commit()
    return {"approved_count": approved_count}
