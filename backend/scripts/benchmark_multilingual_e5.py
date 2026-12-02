"""Scientific 3-way benchmark comparing Baseline (Hybrid TF-IDF), E5-Only, and Hybrid + E5.

Tests Arabic -> FR/EN, French -> EN, English -> FR, and paraphrase queries on the real
192-topic department catalog in `pfe_connect.db`, measuring Precision@3, Precision@5,
Hit@3, NDCG@3, MRR, cached query latency (ms), and process RAM (MB).

Usage:
    python -m scripts.benchmark_multilingual_e5
"""
from __future__ import annotations

import json
import math
import os
import time
from typing import Dict, List

from app.ai.embeddings import SemanticSimilarityProvider
from app.ai.taxonomy import normalize_text
from app.core.database import SessionLocal
from app.domain.enums import TopicStatus
from app.models.entities import ProjectTopic
from app.modules.project_catalog.service import _score_open_topics, _topic_domain_names

EVAL_QUERIES = [
    # --- Arabic -> French / English ---
    {
        "id": "AR-1",
        "group": "Arabic",
        "label": "Arabic -> FR/EN Cybersecurity & Network Protection",
        "domain": "",
        "level": "Master 2",
        "skills": [],
        "research": ["حماية الشبكات", "الأمن السيبراني"],
        "description": "أريد مشروع تخرج في حماية الشبكات وكشف الاختراقات والهجمات السيبرانية والجدار الناري",
        "expected_domains": ["Cybersécurité"],
        "expected_terms": ("securit", "cyber", "firewall", "opnsense", "siem", "malware", "intrusion", "brute force", "backdoor", "audit"),
    },
    {
        "id": "AR-2",
        "group": "Arabic",
        "label": "Arabic -> FR/EN Medical AI & Deep Learning",
        "domain": "",
        "level": "Master 2",
        "skills": [],
        "research": ["التعلم الآلي", "الذكاء الاصطناعي الطبي"],
        "description": "تطبيق التعلم العميق والذكاء الاصطناعي القابل للتفسير في تصنيف الصور الطبية",
        "expected_domains": ["Intelligence Artificielle"],
        "expected_terms": ("medical", "image", "deep learning", "explainable", "cnn", "classification", "segmentation"),
    },
    {
        "id": "AR-3",
        "group": "Arabic",
        "label": "Arabic -> FR E-Commerce / E-Learning Web Site",
        "domain": "",
        "level": "Licence 3",
        "skills": [],
        "research": ["تطوير الويب", "التجارة الإلكترونية"],
        "description": "تصميم وتطوير موقع ويب للتجارة الإلكترونية أو طلبات المطاعم والتوصيل للمنزل",
        "expected_domains": ["Développement Web"],
        "expected_terms": ("site web", "application web", "e-commerce", "e-learning", "restauration", "livraison", "plateforme web", "marketplace"),
    },
    {
        "id": "AR-4",
        "group": "Arabic",
        "label": "Arabic -> FR/EN IoT & Smart Home Sensors",
        "domain": "",
        "level": "Master 2",
        "skills": [],
        "research": ["إنترنت الأشياء", "الأنظمة المدمجة"],
        "description": "بناء نظام منزل ذكي وإنترنت الأشياء باستعمال الحساسات والأنظمة المدمجة والدرون",
        "expected_domains": ["Systèmes Embarqués et IoT", "Réseaux et Télécommunications"],
        "expected_terms": ("iot", "domotique", "esp32", "capteur", "embarqu", "raspberry", "drone", "rfid", "smart"),
    },
    {
        "id": "AR-5",
        "group": "Arabic",
        "label": "Arabic -> EN Hybrid Metaheuristics & Optimization",
        "domain": "",
        "level": "Master 2",
        "skills": [],
        "research": ["التحسين الرياضي", "خوارزميات الذكاء الاصطناعي"],
        "description": "حل مسائل التحسين الواقعية باستخدام الميتاهيوريستيك الهجينة وتعلم الآلة",
        "expected_domains": ["Intelligence Artificielle", "Optimisation et Recherche Opérationnelle"],
        "expected_terms": ("metaheurist", "optim", "quantum", "machine learning", "genetic"),
    },
    # --- English -> French & Paraphrases ---
    {
        "id": "EN-1",
        "group": "FR_EN_Paraphrase",
        "label": "EN -> FR Digital Twin for Intelligent Transport",
        "domain": "Systèmes d'Information",
        "level": "Master 2",
        "skills": ["Python"],
        "research": ["Digital Twin", "Smart Transportation"],
        "description": "Design and simulate a virtual replica for intelligent transport systems",
        "expected_domains": ["Systèmes d'Information", "Intelligence Artificielle", "Systèmes Embarqués et IoT"],
        "expected_terms": ("miroir", "jumeau", "digital twin", "transport", "simulation"),
    },
    {
        "id": "EN-2",
        "group": "FR_EN_Paraphrase",
        "label": "Paraphrase -> EN Odoo Payroll Engine",
        "domain": "Génie Logiciel",
        "level": "Master 2",
        "skills": ["Python", "PostgreSQL"],
        "research": ["ERP", "Payroll"],
        "description": "Software system to automatically calculate university staff monthly salaries, allowances and tax declarations",
        "expected_domains": ["Génie Logiciel", "Systèmes d'Information", "Cloud Computing"],
        "expected_terms": ("payroll", "odoo", "salary", "payslip", "erp", "paie", "ressources humaines"),
    },
    {
        "id": "EN-3",
        "group": "FR_EN_Paraphrase",
        "label": "Paraphrase -> FR Privacy-Preserving Hospital Data Sharing",
        "domain": "Cybersécurité",
        "level": "Master 2",
        "skills": ["Zero-Knowledge Proofs", "Cryptography"],
        "research": ["Patient Privacy", "Healthcare Security"],
        "description": "Sharing clinical patient records across hospitals without revealing sensitive information using patient consent",
        "expected_domains": ["Cybersécurité"],
        "expected_terms": ("zero-knowledge", "sante", "medguard", "hospital", "consentement", "privacy"),
    },
    {
        "id": "FR-1",
        "group": "FR_EN_Paraphrase",
        "label": "FR -> EN Handwritten Digit & Image Retrieval",
        "domain": "Intelligence Artificielle",
        "level": "Master 2",
        "skills": ["Python", "Computer Vision"],
        "research": ["Reconnaissance d'images", "Vision par ordinateur"],
        "description": "Reconnaissance automatique de chiffres manuscrits et recherche d'images par le contenu",
        "expected_domains": ["Intelligence Artificielle"],
        "expected_terms": ("handwritten", "digit", "image", "vision", "classification", "retrieval", "yolo"),
    },
    {
        "id": "FR-2",
        "group": "FR_EN_Paraphrase",
        "label": "FR/EN RAG & Large Language Models",
        "domain": "Intelligence Artificielle",
        "level": "Master 2",
        "skills": ["Python", "RAG & LLM"],
        "research": ["LLM", "RAG"],
        "description": "Système intelligent basé sur les grands modèles de langage et la génération augmentée par récupération",
        "expected_domains": ["Intelligence Artificielle", "Cybersécurité"],
        "expected_terms": ("rag", "llm", "langage", "agent", "question answering"),
    },
]


def _get_rss_mb() -> float:
    try:
        import ctypes
        import ctypes.wintypes as wt

        class PROCESS_MEMORY_COUNTERS(ctypes.Structure):
            _fields_ = [
                ("cb", wt.DWORD),
                ("PageFaultCount", wt.DWORD),
                ("PeakWorkingSetSize", ctypes.c_size_t),
                ("WorkingSetSize", ctypes.c_size_t),
                ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
                ("QuotaPagedPoolUsage", ctypes.c_size_t),
                ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
                ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
                ("PagefileUsage", ctypes.c_size_t),
                ("PeakPagefileUsage", ctypes.c_size_t),
            ]

        pmc = PROCESS_MEMORY_COUNTERS()
        pmc.cb = ctypes.sizeof(pmc)
        handle = ctypes.windll.kernel32.GetCurrentProcess()
        if ctypes.windll.psapi.GetProcessMemoryInfo(handle, ctypes.byref(pmc), pmc.cb):
            return round(pmc.WorkingSetSize / (1024 * 1024), 1)
    except Exception:
        pass
    return 0.0


def _is_relevant(tp: ProjectTopic, q: dict) -> bool:
    doms = {normalize_text(d) for d in _topic_domain_names(tp)}
    exp_doms = {normalize_text(d) for d in q["expected_domains"]}
    blob = normalize_text(
        f"{tp.title} {tp.description} {tp.problem_statement or ''} {' '.join(tp.keywords or [])}"
    )
    term_hit = any(term in blob for term in q["expected_terms"])
    domain_hit = bool(doms & exp_doms)
    return term_hit and domain_hit


def _ndcg_at_k(rels: List[int], k: int) -> float:
    dcg = sum((rel / math.log2(idx + 2)) for idx, rel in enumerate(rels[:k]))
    ideal = sorted(rels, reverse=True)[:k]
    idcg = sum((rel / math.log2(idx + 2)) for idx, rel in enumerate(ideal))
    return (dcg / idcg) if idcg > 0 else 0.0


def _evaluate_rankings(rankings_by_qid: Dict[str, List[ProjectTopic]]) -> dict:
    def _agg(subset: List[dict]) -> dict:
        p3, p5, hit3, ndcg3, mrr = [], [], [], [], []
        for q in subset:
            ranked = rankings_by_qid[q["id"]][:5]
            rels = [1 if _is_relevant(tp, q) else 0 for tp in ranked]
            p3.append(sum(rels[:3]) / 3.0)
            p5.append(sum(rels[:5]) / 5.0)
            hit3.append(1.0 if any(rels[:3]) else 0.0)
            ndcg3.append(_ndcg_at_k(rels, 3))
            first = next((i + 1 for i, r in enumerate(rels) if r == 1), None)
            mrr.append((1.0 / first) if first else 0.0)
        n = max(1, len(subset))
        return {
            "precision_at_3": round(sum(p3) / n, 3),
            "precision_at_5": round(sum(p5) / n, 3),
            "hit_at_3": round(sum(hit3) / n, 3),
            "ndcg_at_3": round(sum(ndcg3) / n, 3),
            "mrr": round(sum(mrr) / n, 3),
        }

    ar_qs = [q for q in EVAL_QUERIES if q["group"] == "Arabic"]
    fr_en_qs = [q for q in EVAL_QUERIES if q["group"] != "Arabic"]
    return {
        "overall": _agg(EVAL_QUERIES),
        "arabic_cross_lingual": _agg(ar_qs),
        "fr_en_paraphrase": _agg(fr_en_qs),
    }


def run_benchmark(model_name: str = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2") -> dict:
    db = SessionLocal()
    try:
        topics = (
            db.query(ProjectTopic)
            .filter(ProjectTopic.status == TopicStatus.OPEN.value)
            .order_by(ProjectTopic.id.asc())
            .all()
        )
        topic_texts = [
            " ".join(
                [
                    tp.title,
                    tp.description,
                    tp.problem_statement or "",
                    " ".join(_topic_domain_names(tp)),
                    " ".join(tp.keywords or []),
                    " ".join(tp.required_skills or []),
                    " ".join(tp.required_technologies or []),
                ]
            )
            for tp in topics
        ]

        # 1. Baseline: Existing DB-Driven Hybrid + TF-IDF
        tfidf_provider = SemanticSimilarityProvider(enable_st=False)
        ram_before_e5 = _get_rss_mb()
        t0 = time.perf_counter()
        base_rankings: Dict[str, List[ProjectTopic]] = {}
        for q in EVAL_QUERIES:
            _b, _tot, ranked = _score_open_topics(
                db,
                technical_skills=q["skills"],
                specialization=q["domain"],
                academic_year=q["level"],
                research_interests=q["research"],
                bio_or_description=q["description"],
                limit=5,
                provider=tfidf_provider,
                force_tfidf=True,
            )
            base_rankings[q["id"]] = [tp for tp, _m in ranked]
        base_avg_ms = round(((time.perf_counter() - t0) * 1000.0) / len(EVAL_QUERIES), 1)

        # 2. Load multilingual ONNX embedding model (FastEmbed) and warm up topic cache
        e5_provider = SemanticSimilarityProvider(
            enable_st=True,
            model_name=model_name,
        )
        t_warm = time.perf_counter()
        _sims, e5_backend = e5_provider.compute_similarities("warmup query", topic_texts)
        warmup_ms = round((time.perf_counter() - t_warm) * 1000.0, 1)
        ram_after_e5 = _get_rss_mb()

        # Experiment A: Pure E5 Semantic Embeddings Only
        t1 = time.perf_counter()
        e5_only_rankings: Dict[str, List[ProjectTopic]] = {}
        for q in EVAL_QUERIES:
            q_text = " ".join([q["domain"], q["level"], " ".join(q["skills"]), " ".join(q["research"]), q["description"]]).strip()
            sims, _b = e5_provider.compute_similarities(q_text, topic_texts)
            paired = sorted(zip(topics, sims), key=lambda x: -x[1])
            e5_only_rankings[q["id"]] = [tp for tp, _s in paired[:5]]
        e5_only_avg_ms = round(((time.perf_counter() - t1) * 1000.0) / len(EVAL_QUERIES), 1)

        # Experiment B: Full Adaptive Hybrid (Structured Skills + DB Taxonomy + Multilingual ONNX)
        # Warm up exact hybrid passage texts once before timing steady-state per-query latency
        _score_open_topics(
            db,
            technical_skills=[],
            specialization="",
            academic_year="",
            bio_or_description="warmup",
            limit=1,
            provider=e5_provider,
            force_tfidf=False,
        )
        t2 = time.perf_counter()
        hybrid_e5_rankings: Dict[str, List[ProjectTopic]] = {}
        ar_top1_samples = {}
        for q in EVAL_QUERIES:
            _b, _tot, ranked = _score_open_topics(
                db,
                technical_skills=q["skills"],
                specialization=q["domain"],
                academic_year=q["level"],
                research_interests=q["research"],
                bio_or_description=q["description"],
                limit=5,
                provider=e5_provider,
                force_tfidf=False,
            )
            hybrid_e5_rankings[q["id"]] = [tp for tp, _m in ranked]
            if q["group"] == "Arabic" and ranked:
                top_tp, top_m = ranked[0]
                ar_top1_samples[q["id"]] = {
                    "code": top_tp.code,
                    "domain": top_tp.domain,
                    "title": top_tp.title[:70],
                    "score": top_m["match_score"],
                }
        hybrid_e5_avg_ms = round(((time.perf_counter() - t2) * 1000.0) / len(EVAL_QUERIES), 1)

        return {
            "corpus_open_topics": len(topics),
            "queries_count": len(EVAL_QUERIES),
            "e5_backend_loaded": e5_backend,
            "e5_cache_warmup_ms": warmup_ms,
            "ram_mb_before_e5": ram_before_e5,
            "ram_mb_after_e5": ram_after_e5,
            "systems": {
                "Baseline_Hybrid_TFIDF": {
                    **_evaluate_rankings(base_rankings),
                    "avg_query_ms": base_avg_ms,
                },
                "Experiment_A_E5_Only": {
                    **_evaluate_rankings(e5_only_rankings),
                    "avg_query_ms": e5_only_avg_ms,
                },
                "Experiment_B_Hybrid_E5": {
                    **_evaluate_rankings(hybrid_e5_rankings),
                    "avg_query_ms": hybrid_e5_avg_ms,
                },
            },
            "arabic_query_top1_with_hybrid_e5": ar_top1_samples,
        }
    finally:
        db.close()


if __name__ == "__main__":
    os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")
    report = run_benchmark()
    print(json.dumps(report, ensure_ascii=False, indent=2))
