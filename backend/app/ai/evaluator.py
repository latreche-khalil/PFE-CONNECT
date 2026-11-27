"""Objective Recommendation Evaluation Framework (Precision@K, Recall@K, HitRate@K, NDCG@K)."""
from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, List, Sequence

from app.ai.analyzer import ProjectAnalyzer
from app.ai.matcher import MatchingWeights, ProfessorCandidate, ProjectMatchInput, SupervisorMatcher


@dataclass
class EvaluationCase:
    case_id: str
    title: str
    description: str
    relevant_professor_emails: Dict[str, int]  # email -> graded relevance (2=highly relevant, 1=partially relevant)


def precision_at_k(ranked_emails: Sequence[str], relevant: Dict[str, int], k: int) -> float:
    if k <= 0:
        return 0.0
    top_k = ranked_emails[:k]
    hits = sum(1 for e in top_k if relevant.get(e, 0) > 0)
    return hits / k


def recall_at_k(ranked_emails: Sequence[str], relevant: Dict[str, int], k: int) -> float:
    total_rel = sum(1 for v in relevant.values() if v > 0)
    if total_rel == 0:
        return 0.0
    top_k = ranked_emails[:k]
    hits = sum(1 for e in top_k if relevant.get(e, 0) > 0)
    return hits / total_rel


def hit_rate_at_k(ranked_emails: Sequence[str], relevant: Dict[str, int], k: int) -> float:
    top_k = ranked_emails[:k]
    return 1.0 if any(relevant.get(e, 0) > 0 for e in top_k) else 0.0


def ndcg_at_k(ranked_emails: Sequence[str], relevant: Dict[str, int], k: int) -> float:
    def _dcg(gains: List[int]) -> float:
        return sum((2**g - 1) / math.log2(idx + 2) for idx, g in enumerate(gains))

    actual_gains = [relevant.get(e, 0) for e in ranked_emails[:k]]
    ideal_gains = sorted(relevant.values(), reverse=True)[:k]
    idcg = _dcg(ideal_gains)
    if idcg == 0:
        return 0.0
    return _dcg(actual_gains) / idcg


DEFAULT_EVALUATION_DATASET: List[EvaluationCase] = [
    EvaluationCase(
        case_id="eval_medical_cv",
        title="Medical Image Classification with Explainable CNN",
        description="Develop a deep learning application for medical image classification using CNN architectures, PyTorch, and explainable AI.",
        relevant_professor_emails={
            "amina.mansouri@univ-pfe.dz": 2,
            "nesrine.djebbar@univ-pfe.dz": 1,
            "houda.chergui@univ-pfe.dz": 1,
        },
    ),
    EvaluationCase(
        case_id="eval_nlp_arabic",
        title="Système NLP multilingue pour résumé de documents",
        description="Modèles Transformers Hugging Face et PyTorch pour le traitement automatique du langage en français et arabe.",
        relevant_professor_emails={
            "yacine.boudiaf@univ-pfe.dz": 2,
        },
    ),
    EvaluationCase(
        case_id="eval_cyber_ids",
        title="Détection d'intrusions réseau par Machine Learning",
        description="Système IDS et SIEM analysant le trafic réseau avec Scikit-learn et Snort pour détecter les attaques DDoS.",
        relevant_professor_emails={
            "nabil.khelifi@univ-pfe.dz": 2,
            "sofia.benmoussa@univ-pfe.dz": 1,
        },
    ),
    EvaluationCase(
        case_id="eval_cloud_devops",
        title="Orchestration Kubernetes et observabilité cloud",
        description="Déploiement Docker, Kubernetes, Terraform, Prometheus et CI/CD pour architectures distribuées.",
        relevant_professor_emails={
            "sofia.benmoussa@univ-pfe.dz": 2,
            "samira.ouali@univ-pfe.dz": 1,
        },
    ),
    EvaluationCase(
        case_id="eval_iot_edge",
        title="Irrigation agricole intelligente avec ESP32 et MQTT",
        description="Système embarqué IoT utilisant ESP32, capteurs, protocole MQTT et Edge AI basse consommation en C++.",
        relevant_professor_emails={
            "farid.meziane@univ-pfe.dz": 2,
        },
    ),
    EvaluationCase(
        case_id="eval_or_scheduling",
        title="Ordonnancement automatique d'examens par CP-SAT",
        description="Résolution par programmation par contraintes avec Google OR-Tools en Python pour la recherche opérationnelle.",
        relevant_professor_emails={
            "rachid.touati@univ-pfe.dz": 2,
        },
    ),
    EvaluationCase(
        case_id="eval_blockchain_diploma",
        title="Certification de diplômes sur Blockchain Ethereum",
        description="Développement de smart contracts Solidity sur Ethereum avec vérification cryptographique et interface React.",
        relevant_professor_emails={
            "tarek.belkacem@univ-pfe.dz": 2,
        },
    ),
    EvaluationCase(
        case_id="eval_bigdata_spark",
        title="Pipeline Big Data Spark et Kafka pour séries temporelles",
        description="Traitement distribué Apache Spark, Kafka, SQL et Python pour la prévision énergétique.",
        relevant_professor_emails={
            "mehdi.zerrouki@univ-pfe.dz": 2,
        },
    ),
]


def evaluate_strategies(
    candidates: List[ProfessorCandidate],
    dataset: List[EvaluationCase] = DEFAULT_EVALUATION_DATASET,
    k: int = 3,
) -> Dict[str, Dict[str, float]]:
    """Compare TF-IDF, Structured Skills, Semantic, and Combined Weighted matching."""
    analyzer = ProjectAnalyzer()
    matcher = SupervisorMatcher()

    # For offline relevance benchmark, evaluate pure ranking ability across all professors
    unconstrained = [
        ProfessorCandidate(
            professor_id=c.professor_id,
            user_id=c.user_id,
            full_name=c.full_name,
            email=c.email,
            department_name=c.department_name,
            academic_grade=c.academic_grade,
            academic_specialization=c.academic_specialization,
            domains=c.domains,
            technical_skills=c.technical_skills,
            programming_languages=c.programming_languages,
            frameworks=c.frameworks,
            research_interests=c.research_interests,
            previous_experience=c.previous_experience,
            supervision_history=c.supervision_history,
            maximum_supervision_capacity=max(c.maximum_supervision_capacity, c.current_supervision_count + 1),
            current_supervision_count=0,
            availability=True,
        )
        for c in candidates
    ]

    strategies = ["tfidf_only", "structured_skills_only", "semantic_only", "combined"]
    report: Dict[str, Dict[str, float]] = {}

    for strat in strategies:
        p_scores, r_scores, h_scores, n_scores = [], [], [], []
        for case in dataset:
            analysis = analyzer.analyze(case.title, case.description)
            proj_input = ProjectMatchInput(
                title=case.title,
                description=case.description,
                domain=analysis.main_domain,
                subdomain=analysis.subdomain,
                technical_skills=analysis.technical_skills,
                preferred_technologies=analysis.programming_languages + analysis.frameworks,
                research_interests=analysis.research_areas,
            )
            res = matcher.match(
                proj_input,
                unconstrained,
                weights=MatchingWeights(),
                mode=strat,
                force_tfidf=(strat == "tfidf_only"),
            )
            ranked_emails = [rec["email"] for rec in res["recommendations"]]
            p_scores.append(precision_at_k(ranked_emails, case.relevant_professor_emails, k))
            r_scores.append(recall_at_k(ranked_emails, case.relevant_professor_emails, k))
            h_scores.append(hit_rate_at_k(ranked_emails, case.relevant_professor_emails, k))
            n_scores.append(ndcg_at_k(ranked_emails, case.relevant_professor_emails, k))

        n_cases = max(1, len(dataset))
        report[strat] = {
            f"precision@{k}": round(sum(p_scores) / n_cases, 4),
            f"recall@{k}": round(sum(r_scores) / n_cases, 4),
            f"hit_rate@{k}": round(sum(h_scores) / n_cases, 4),
            f"ndcg@{k}": round(sum(n_scores) / n_cases, 4),
        }
    return report
