"""Objective Recommendation Evaluation Framework (Precision@K, Recall@K, HitRate@K, NDCG@K)."""
from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, List, Optional, Sequence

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
    EvaluationCase(
        case_id="eval_gl_microservices",
        title="Architecture microservices résiliente pour système d'information académique",
        description="Conception logicielle modulaire avec Spring Boot, REST API, Docker et tests automatisés en génie logiciel.",
        relevant_professor_emails={
            "samira.ouali@univ-pfe.dz": 2,
            "salima.berkani@univ-pfe.dz": 1,
        },
    ),
    EvaluationCase(
        case_id="eval_mobile_ux",
        title="Application mobile multiplateforme pour services universitaires",
        description="Développement mobile Flutter et Dart avec interface UI/UX accessible connectée à un backend REST.",
        relevant_professor_emails={
            "leila.haddad@univ-pfe.dz": 2,
            "salima.berkani@univ-pfe.dz": 1,
        },
    ),
    EvaluationCase(
        case_id="eval_trustworthy_ai",
        title="Audit d'équité et robustesse adversariale des modèles d'IA clinique",
        description="Évaluation de la fiabilité, atténuation des biais algorithmiques et explicabilité SHAP pour IA de confiance en santé.",
        relevant_professor_emails={
            "nesrine.djebbar@univ-pfe.dz": 2,
            "amina.mansouri@univ-pfe.dz": 1,
        },
    ),
    EvaluationCase(
        case_id="eval_pqc_iot",
        title="Cryptographie post-quantique sur capteurs IoT basse consommation",
        description="Implémentation légère d'algorithmes post-quantiques ML-KEM et chiffrement pour systèmes embarqués IoT.",
        relevant_professor_emails={
            "younes.mekki@univ-pfe.dz": 2,
            "farid.meziane@univ-pfe.dz": 1,
        },
    ),
    EvaluationCase(
        case_id="eval_green_cloud",
        title="Placement éco-énergétique de machines virtuelles par métaheuristiques",
        description="Optimisation de la consommation énergétique des data centers cloud par placement de VM et respect des SLA.",
        relevant_professor_emails={
            "amine.bensaad@univ-pfe.dz": 2,
            "sofia.benmoussa@univ-pfe.dz": 1,
        },
    ),
    EvaluationCase(
        case_id="eval_firewall_erp",
        title="Sécurisation d'infrastructure réseau par pare-feu OPNsense et SIEM",
        description="Déploiement de pare-feu OPNsense, segmentation VLAN, détection Suricata et supervision d'alertes réseau.",
        relevant_professor_emails={
            "hakim.benyahia@univ-pfe.dz": 2,
            "nabil.khelifi@univ-pfe.dz": 1,
        },
    ),
]


GENERIC_BROAD_SKILLS = {
    "python", "sql", "machine learning", "deep learning", "docker",
    "c++", "react", "javascript", "java", "linux", "rest api",
}


def _make_unconstrained(candidates: List[ProfessorCandidate]) -> List[ProfessorCandidate]:
    return [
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


def evaluate_strategies(
    candidates: List[ProfessorCandidate],
    dataset: List[EvaluationCase] = DEFAULT_EVALUATION_DATASET,
    k: int = 3,
    weights: Optional[MatchingWeights] = None,
) -> Dict[str, Dict[str, float]]:
    """Compare TF-IDF, Structured Skills, Semantic, and Combined Weighted matching."""
    analyzer = ProjectAnalyzer()
    matcher = SupervisorMatcher()
    active_weights = weights or MatchingWeights()
    unconstrained = _make_unconstrained(candidates)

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
                weights=active_weights,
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


def evaluate_ablation(
    candidates: List[ProfessorCandidate],
    dataset: List[EvaluationCase] = DEFAULT_EVALUATION_DATASET,
    k: int = 3,
    weights: Optional[MatchingWeights] = None,
) -> List[Dict[str, object]]:
    """Run a 3-scenario feature-ablation study (full structured, partial broad tags, free-text only)."""
    analyzer = ProjectAnalyzer()
    matcher = SupervisorMatcher()
    active_weights = weights or MatchingWeights()
    unconstrained = _make_unconstrained(candidates)

    scenarios = [
        ("full_structured", "1. Profil structuré complet"),
        ("generic_partial", "2. Compétences génériques partielles"),
        ("free_text_only", "3. Description textuelle seule (0 tag)"),
    ]
    out: List[Dict[str, object]] = []
    n_cases = max(1, len(dataset))

    for sc_key, sc_label in scenarios:
        row: Dict[str, object] = {"scenario": sc_key, "label": sc_label}
        for strat in ("structured_skills_only", "tfidf_only", "combined"):
            h_scores, n_scores = [], []
            for case in dataset:
                analysis = analyzer.analyze(case.title, case.description)
                all_sk = analysis.technical_skills + analysis.programming_languages + analysis.frameworks
                if sc_key == "full_structured":
                    pi = ProjectMatchInput(
                        title=case.title,
                        description=case.description,
                        domain=analysis.main_domain,
                        subdomain=analysis.subdomain,
                        technical_skills=analysis.technical_skills,
                        preferred_technologies=analysis.programming_languages + analysis.frameworks,
                        research_interests=analysis.research_areas,
                    )
                elif sc_key == "generic_partial":
                    broad = [s for s in all_sk if s.lower() in GENERIC_BROAD_SKILLS]
                    if not broad and all_sk:
                        broad = [all_sk[0]]
                    pi = ProjectMatchInput(
                        title=case.title,
                        description=case.description,
                        domain=analysis.main_domain,
                        subdomain=None,
                        technical_skills=broad,
                        preferred_technologies=[],
                        research_interests=[],
                    )
                else:
                    pi = ProjectMatchInput(
                        title=case.title,
                        description=case.description,
                        domain="",
                        subdomain=None,
                        technical_skills=[],
                        preferred_technologies=[],
                        research_interests=[],
                    )
                res = matcher.match(
                    pi,
                    unconstrained,
                    weights=active_weights,
                    mode=strat,
                    force_tfidf=(strat == "tfidf_only"),
                )
                ranked_emails = [rec["email"] for rec in res["recommendations"]]
                h_scores.append(hit_rate_at_k(ranked_emails, case.relevant_professor_emails, k))
                n_scores.append(ndcg_at_k(ranked_emails, case.relevant_professor_emails, k))
            row[strat] = {
                f"hit_rate@{k}": round(sum(h_scores) / n_cases, 4),
                f"ndcg@{k}": round(sum(n_scores) / n_cases, 4),
            }
        out.append(row)
    return out
