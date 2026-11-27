"""Benchmark script comparing 4 supervisor matching strategies using Precision@K, Recall@K, HitRate@K, NDCG@K.

Usage:
    python -m scripts.benchmark_matching
"""
from __future__ import annotations

import json
import time

from app.ai.evaluator import DEFAULT_EVALUATION_DATASET, evaluate_strategies
from app.core.database import SessionLocal
from app.modules.supervisor_matching.service import load_professor_candidates


def main() -> None:
    db = SessionLocal()
    try:
        candidates = load_professor_candidates(db)
        if not candidates:
            print("Aucun enseignant trouvé. Exécutez d'abord: python -m scripts.seed")
            return

        start = time.perf_counter()
        report_k3 = evaluate_strategies(candidates, DEFAULT_EVALUATION_DATASET, k=3)
        elapsed_ms = round((time.perf_counter() - start) * 1000.0, 2)

        print(f"\n=== PFE CONNECT — Évaluation du Moteur de Matching (K=3, {len(DEFAULT_EVALUATION_DATASET)} cas, {elapsed_ms} ms) ===")
        print(f"{'Stratégie':<26} {'Precision@3':>12} {'Recall@3':>12} {'HitRate@3':>12} {'NDCG@3':>12}")
        print("-" * 78)
        for strat, metrics in report_k3.items():
            print(
                f"{strat:<26} "
                f"{metrics['precision@3']:>12.4f} "
                f"{metrics['recall@3']:>12.4f} "
                f"{metrics['hit_rate@3']:>12.4f} "
                f"{metrics['ndcg@3']:>12.4f}"
            )
        print("\nJSON brut :")
        print(json.dumps(report_k3, indent=2, ensure_ascii=False))
    finally:
        db.close()


if __name__ == "__main__":
    main()
