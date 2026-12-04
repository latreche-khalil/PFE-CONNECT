"""Application service for AI Supervisor Matching, weight config, and evaluation."""
from __future__ import annotations

import time
from typing import Dict, List, Optional, Set

from sqlalchemy.orm import Session, joinedload

from app.ai.evaluator import DEFAULT_EVALUATION_DATASET, evaluate_ablation, evaluate_strategies
from app.ai.matcher import (
    MatchingWeights,
    ProfessorCandidate,
    ProjectMatchInput,
    SupervisorMatcher,
)
from app.models.entities import DepartmentMatchingConfig, Professor, Project, User
from app.modules.academic_config.service import (
    get_department_matching_weights,
    load_department_taxonomy,
)

matcher = SupervisorMatcher()


def get_matching_weights(db: Session, department_id: Optional[int] = None) -> MatchingWeights:
    return get_department_matching_weights(db, department_id=department_id)


def _merge_unique(primary: List[str], secondary: List[str]) -> List[str]:
    seen: Set[str] = set()
    out: List[str] = []
    for item in list(primary or []) + list(secondary or []):
        cleaned = (item or "").strip()
        if cleaned and cleaned.lower() not in seen:
            seen.add(cleaned.lower())
            out.append(cleaned)
    return out


def load_professor_candidates(
    db: Session, department_id: Optional[int] = None
) -> List[ProfessorCandidate]:
    q = (
        db.query(Professor)
        .join(User, Professor.user_id == User.id)
        .options(
            joinedload(Professor.user),
            joinedload(Professor.department),
            joinedload(Professor.domains_rel),
            joinedload(Professor.skills_rel),
            joinedload(Professor.research_interests_rel),
        )
        .filter(User.is_active.is_(True))
    )
    if department_id is not None:
        dmc = db.query(DepartmentMatchingConfig).filter_by(department_id=department_id).first()
        if dmc and not dmc.allow_cross_department_supervisors:
            q = q.filter(Professor.department_id == department_id)
    profs = q.all()
    return [
        ProfessorCandidate(
            professor_id=p.id,
            user_id=p.user_id,
            full_name=p.user.full_name,
            email=p.user.email,
            department_name=p.department.name if p.department else "",
            department_id=p.department_id,
            academic_grade=p.academic_grade,
            academic_specialization=p.academic_specialization,
            domains=_merge_unique(
                [d.name for d in (p.domains_rel or []) if d and d.name],
                p.domains or [],
            ),
            technical_skills=_merge_unique(
                [s.name for s in (p.skills_rel or []) if s and s.name],
                p.technical_skills or [],
            ),
            programming_languages=p.programming_languages or [],
            frameworks=p.frameworks or [],
            research_interests=_merge_unique(
                [ri.name for ri in (p.research_interests_rel or []) if ri and ri.name],
                p.research_interests or [],
            ),
            previous_experience=p.previous_experience or "",
            supervision_history=p.supervision_history or [],
            maximum_supervision_capacity=p.maximum_supervision_capacity,
            current_supervision_count=p.current_supervision_count,
            availability=p.availability,
        )
        for p in profs
    ]


def recommend_for_project(
    db: Session,
    project: Project,
    include_ineligible: bool = True,
    weights_override: Optional[MatchingWeights] = None,
) -> dict:
    start = time.perf_counter()
    dept_id = project.department_id or (project.student.department_id if project.student else None)
    weights = weights_override or get_matching_weights(db, department_id=dept_id)
    candidates = load_professor_candidates(db, department_id=dept_id)

    cross_penalty = 0.0
    if dept_id is not None:
        dmc = db.query(DepartmentMatchingConfig).filter_by(department_id=dept_id).first()
        if dmc and dmc.allow_cross_department_supervisors:
            cross_penalty = float(dmc.cross_department_penalty or 0.0)

    related_domains_map: Optional[Dict[str, Set[str]]] = None
    db_tax = load_department_taxonomy(db, dept_id)
    if db_tax and db_tax.get("domains"):
        related_domains_map = {
            d.name: set(d.related_domains or [])
            for d in db_tax["domains"]
        }

    proj_skills = _merge_unique(
        [s.name for s in (getattr(project, "skills_rel", None) or []) if s and s.name],
        project.extracted_skills or [],
    )
    proj_ri = _merge_unique(
        [ri.name for ri in (getattr(project, "research_interests_rel", None) or []) if ri and ri.name],
        project.research_interests or [],
    )
    proj_domain = (
        project.domain_rel.name
        if getattr(project, "domain_rel", None) is not None and project.domain_rel.name
        else project.domain
    )

    proj_input = ProjectMatchInput(
        title=project.title,
        description=project.description,
        domain=proj_domain,
        subdomain=project.subdomain,
        technical_skills=proj_skills,
        preferred_technologies=project.preferred_technologies or [],
        research_interests=proj_ri,
        department_id=dept_id,
    )
    result = matcher.match(
        project=proj_input,
        candidates=candidates,
        weights=weights,
        include_ineligible=include_ineligible,
        related_domains=related_domains_map,
        concept_bridges=(db_tax.get("concept_bridges") or None) if db_tax else None,
        cross_department_penalty=cross_penalty,
    )
    result["project_id"] = project.id
    result["project_title"] = project.title
    result["matching_time_ms"] = round((time.perf_counter() - start) * 1000.0, 2)
    return result


def run_offline_evaluation(db: Session, k: int = 3) -> dict:
    candidates = load_professor_candidates(db)
    weights = get_matching_weights(db)
    metrics = evaluate_strategies(candidates, k=k, weights=weights)
    ablation = evaluate_ablation(candidates, k=k, weights=weights)
    backend_label = matcher.provider.active_backend
    return {
        "k": k,
        "dataset_size": len(DEFAULT_EVALUATION_DATASET),
        "professor_corpus_size": len(candidates),
        "semantic_backend": backend_label,
        "weights_used": {
            "technical_skills": round(weights.technical_skills, 3),
            "semantic_similarity": round(weights.semantic_similarity, 3),
            "academic_domain": round(weights.academic_domain, 3),
            "research_interests": round(weights.research_interests, 3),
        },
        "metrics_by_strategy": metrics,
        "ablation_by_scenario": ablation,
        "note": (
            f"Évaluation interne sur {len(DEFAULT_EVALUATION_DATASET)} requêtes annotées × "
            f"{len(candidates)} profils enseignants (hors contrainte de capacité). "
            "Hit@3 mesure la présence d'au moins 1 encadrant pertinent dans le Top 3 ; NDCG@3 mesure la qualité de l'ordre."
        ),
    }
