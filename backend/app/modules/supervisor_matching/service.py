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
from app.models.entities import DepartmentMatchingConfig, Professor, Project
from app.modules.academic_config.service import (
    get_department_matching_weights,
    load_department_taxonomy,
)

matcher = SupervisorMatcher()


def get_matching_weights(db: Session, department_id: Optional[int] = None) -> MatchingWeights:
    return get_department_matching_weights(db, department_id=department_id)


def load_professor_candidates(
    db: Session, department_id: Optional[int] = None
) -> List[ProfessorCandidate]:
    q = (
        db.query(Professor)
        .options(joinedload(Professor.user), joinedload(Professor.department))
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
            academic_grade=p.academic_grade,
            academic_specialization=p.academic_specialization,
            domains=p.domains or [],
            technical_skills=p.technical_skills or [],
            programming_languages=p.programming_languages or [],
            frameworks=p.frameworks or [],
            research_interests=p.research_interests or [],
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

    related_domains_map: Optional[Dict[str, Set[str]]] = None
    db_tax = load_department_taxonomy(db, dept_id)
    if db_tax and db_tax.get("domains"):
        related_domains_map = {
            d.name: set(d.related_domains or [])
            for d in db_tax["domains"]
        }

    proj_input = ProjectMatchInput(
        title=project.title,
        description=project.description,
        domain=project.domain,
        subdomain=project.subdomain,
        technical_skills=project.extracted_skills or [],
        preferred_technologies=project.preferred_technologies or [],
        research_interests=project.research_interests or [],
    )
    result = matcher.match(
        project=proj_input,
        candidates=candidates,
        weights=weights,
        include_ineligible=include_ineligible,
        related_domains=related_domains_map,
        concept_bridges=(db_tax.get("concept_bridges") or None) if db_tax else None,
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
    backend_label = (
        "SentenceTransformers (MiniLM)"
        if matcher.provider.enable_st
        else "TF-IDF bilingue + ponts conceptuels (MiniLM optionnel)"
    )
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
