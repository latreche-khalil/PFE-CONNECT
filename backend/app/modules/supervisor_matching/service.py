"""Application service for AI Supervisor Matching, weight config, and evaluation."""
from __future__ import annotations

import time
from typing import List, Optional

from sqlalchemy.orm import Session, joinedload

from app.ai.evaluator import DEFAULT_EVALUATION_DATASET, evaluate_ablation, evaluate_strategies
from app.ai.matcher import (
    MatchingWeights,
    ProfessorCandidate,
    ProjectMatchInput,
    SupervisorMatcher,
)
from app.core.config import get_settings
from app.models.entities import Professor, Project, SystemConfiguration

matcher = SupervisorMatcher()


def get_matching_weights(db: Session) -> MatchingWeights:
    cfg = db.query(SystemConfiguration).filter_by(key="matching_weights").first()
    if cfg and isinstance(cfg.value, dict):
        return MatchingWeights(
            technical_skills=float(cfg.value.get("technical_skills", 0.45)),
            semantic_similarity=float(cfg.value.get("semantic_similarity", 0.25)),
            academic_domain=float(cfg.value.get("academic_domain", 0.20)),
            research_interests=float(cfg.value.get("research_interests", 0.10)),
        ).normalized()
    settings = get_settings()
    return MatchingWeights(
        technical_skills=settings.match_weight_skills,
        semantic_similarity=settings.match_weight_semantic,
        academic_domain=settings.match_weight_domain,
        research_interests=settings.match_weight_research,
    ).normalized()


def load_professor_candidates(db: Session) -> List[ProfessorCandidate]:
    profs = (
        db.query(Professor)
        .options(joinedload(Professor.user), joinedload(Professor.department))
        .all()
    )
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
    weights = weights_override or get_matching_weights(db)
    candidates = load_professor_candidates(db)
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
