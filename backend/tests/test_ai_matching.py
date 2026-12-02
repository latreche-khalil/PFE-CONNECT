"""Automated tests for AI Project Analyzer, Explainable Supervisor Matching, and Evaluation Metrics."""
from __future__ import annotations

from app.ai.analyzer import ProjectAnalyzer
from app.ai.evaluator import DEFAULT_EVALUATION_DATASET, evaluate_strategies, ndcg_at_k, precision_at_k
from app.ai.matcher import MatchingWeights, ProfessorCandidate, ProjectMatchInput, SupervisorMatcher


def _sample_professors():
    return [
        ProfessorCandidate(
            professor_id=1,
            user_id=101,
            full_name="Dr. Amina Mansouri",
            email="amina.mansouri@univ-pfe.dz",
            department_name="Informatique",
            academic_grade="Maître de Conférences A",
            academic_specialization="IA & Vision par Ordinateur Médicale",
            domains=["Intelligence Artificielle", "Vision par Ordinateur", "IA Médicale"],
            technical_skills=["Deep Learning", "CNN", "Computer Vision", "Explainable AI", "Medical Imaging"],
            programming_languages=["Python"],
            frameworks=["PyTorch", "TensorFlow", "OpenCV"],
            research_interests=["Medical AI", "Explainable Machine Learning"],
            previous_experience="Deep learning for medical image classification using CNN and Grad-CAM.",
            supervision_history=["Classification de radiographies pulmonaires par CNN et Grad-CAM"],
            maximum_supervision_capacity=4,
            current_supervision_count=1,
            availability=True,
        ),
        ProfessorCandidate(
            professor_id=2,
            user_id=102,
            full_name="Dr. Houda Chergui (Saturée)",
            email="houda.chergui@univ-pfe.dz",
            department_name="Informatique",
            academic_grade="Maître de Conférences A",
            academic_specialization="Vision par Ordinateur & Deep Learning",
            domains=["Intelligence Artificielle", "Vision par Ordinateur"],
            technical_skills=["Deep Learning", "CNN", "Computer Vision"],
            programming_languages=["Python"],
            frameworks=["PyTorch", "OpenCV"],
            research_interests=["Vision embarquée"],
            previous_experience="Computer vision with CNN and PyTorch.",
            supervision_history=[],
            maximum_supervision_capacity=2,
            current_supervision_count=2,  # FULL!
            availability=True,
        ),
        ProfessorCandidate(
            professor_id=3,
            user_id=103,
            full_name="Dr. Nabil Khelifi",
            email="nabil.khelifi@univ-pfe.dz",
            department_name="Informatique",
            academic_grade="Maître de Conférences A",
            academic_specialization="Cybersécurité & Réseaux",
            domains=["Cybersécurité", "Réseaux et Télécommunications"],
            technical_skills=["Network Security", "Intrusion Detection", "SIEM"],
            programming_languages=["Python", "C"],
            frameworks=["Scikit-learn", "Docker"],
            research_interests=["Sécurité des réseaux IoT"],
            previous_experience="Network intrusion detection systems.",
            supervision_history=["IDS intelligent SDN"],
            maximum_supervision_capacity=3,
            current_supervision_count=0,
            availability=True,
        ),
    ]


def test_project_analyzer_extracts_medical_cv_without_fabrication():
    analyzer = ProjectAnalyzer()
    res = analyzer.analyze(
        title="Medical Image Classification",
        description="Develop a deep learning application for medical image classification using CNN architectures and explainable AI.",
    )
    assert res.main_domain == "Intelligence Artificielle"
    assert res.subdomain == "Vision par Ordinateur"
    assert "Deep Learning" in res.technical_skills
    assert "CNN" in res.technical_skills
    assert "Explainable AI" in res.technical_skills
    assert "Computer Vision" in res.technical_skills
    assert "Medical AI" in res.research_areas
    # Must NOT fabricate unrelated skills like Kubernetes or Solidity
    assert "Kubernetes" not in res.technical_skills
    assert "Solidity" not in res.programming_languages
    assert len(res.evidence) >= 4


def test_supervisor_matcher_ranks_best_expert_and_filters_capacity():
    matcher = SupervisorMatcher()
    proj = ProjectMatchInput(
        title="Medical Image Classification with Explainable AI",
        description="Deep learning medical image classification using CNN architectures, PyTorch, and explainable AI.",
        domain="Intelligence Artificielle",
        subdomain="Vision par Ordinateur",
        technical_skills=["Deep Learning", "CNN", "Computer Vision", "Explainable AI", "Rust"],
        preferred_technologies=["Python", "PyTorch"],
        research_interests=["Medical AI", "Explainable Machine Learning"],
    )
    res = matcher.match(proj, _sample_professors(), weights=MatchingWeights(), include_ineligible=True)

    # Professor 2 (full 2/2) MUST be excluded from eligible recommendations
    eligible_ids = [r["professor_id"] for r in res["recommendations"]]
    filtered_ids = [r["professor_id"] for r in res["filtered_out"]]
    assert 2 not in eligible_ids
    assert 2 in filtered_ids
    assert res["filtered_out"][0]["ineligibility_reason"] is not None

    # Dr. Amina Mansouri must rank #1 over Cyber prof
    top = res["recommendations"][0]
    assert top["professor_id"] == 1
    assert top["overall_score"] > res["recommendations"][1]["overall_score"]
    assert "Deep Learning" in top["matched_skills"]
    assert "CNN" in top["matched_skills"]
    # Rust is NOT in Dr. Mansouri's profile -> must appear in missing_or_unverified_skills!
    assert "Rust" in top["missing_or_unverified_skills"]
    assert len(top["explanations"]) >= 2


def test_weighted_scoring_respects_custom_weights():
    matcher = SupervisorMatcher()
    proj = ProjectMatchInput(
        title="Medical AI CNN",
        description="CNN deep learning medical image",
        domain="Intelligence Artificielle",
        technical_skills=["Deep Learning", "CNN"],
    )
    res = matcher.match(
        proj,
        _sample_professors(),
        weights=MatchingWeights(technical_skills=0.8, semantic_similarity=0.1, academic_domain=0.1, research_interests=0.0),
    )
    assert abs(res["weights_used"]["technical_skills"] - 0.8) < 0.01
    assert res["recommendations"][0]["professor_id"] == 1


def test_evaluation_metrics_functions():
    ranked = ["a@x.dz", "b@x.dz", "c@x.dz"]
    rel = {"a@x.dz": 2, "c@x.dz": 1}
    assert precision_at_k(ranked, rel, 2) == 0.5
    assert 0.8 < ndcg_at_k(ranked, rel, 3) <= 1.0

    report = evaluate_strategies(_sample_professors(), DEFAULT_EVALUATION_DATASET[:2], k=2)
    assert "combined" in report
    assert "tfidf_only" in report
    assert "structured_skills_only" in report


def test_e5_prefix_calibration_and_offline_fallback():
    from app.ai.embeddings import SemanticSimilarityProvider

    p_e5 = SemanticSimilarityProvider(enable_st=False, model_name="intfloat/multilingual-e5-small")
    assert p_e5._is_e5_model is True
    assert p_e5._format_text("التعلم الآلي", "query") == "query: التعلم الآلي"
    assert p_e5._format_text("Machine Learning topic", "passage") == "passage: Machine Learning topic"
    assert p_e5._format_text("query: already prefixed", "query") == "query: already prefixed"

    # Verify E5 upper-band cosine calibration [0.72, 0.90] -> [0.0, 1.0]
    assert p_e5._calibrate_neural_score(0.70) == 0.0
    assert abs(p_e5._calibrate_neural_score(0.81) - 0.5) < 1e-6
    assert p_e5._calibrate_neural_score(0.92) == 1.0

    # Verify graceful TF-IDF fallback when neural backend is disabled
    sims, backend = p_e5.compute_similarities(
        "network security intrusion detection",
        ["Intrusion detection and network security", "Restaurant delivery website"],
    )
    assert backend == "tfidf_multilingual_fallback"
    assert sims[0] > sims[1]
