"""Multilingual Semantic Similarity Provider with caching, FR/EN stop-words,
bilingual concept bridging, and offline TF-IDF fallback.

Supports `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2` when explicitly
enabled and installed, with DB/in-memory embedding caching and a strengthened deterministic
bilingual TF-IDF (stop-word filtered word n-grams + char_wb + FR<->EN concept expansion)
cosine similarity engine so the app runs 100% offline on modest CPU hardware.
"""
from __future__ import annotations

import hashlib
import logging
from typing import Dict, List, Optional, Tuple

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.ai.taxonomy import normalize_text
from app.core.config import get_settings

logger = logging.getLogger("pfe_connect.ai.embeddings")

# Bilingual FR + EN boilerplate stop-words that otherwise dilute short academic descriptions
BILINGUAL_STOP_WORDS: List[str] = [
    # French
    "le", "la", "les", "un", "une", "des", "du", "de", "d", "et", "ou", "en", "dans",
    "pour", "par", "avec", "sur", "sous", "entre", "vers", "sans", "au", "aux", "ce",
    "cet", "cette", "ces", "son", "sa", "ses", "leur", "leurs", "notre", "nos", "votre",
    "qui", "que", "quoi", "dont", "est", "sont", "etre", "sera", "seront", "afin",
    "comme", "plus", "moins", "tres", "tout", "tous", "toute", "toutes", "via",
    "projet", "application", "plateforme", "solution", "outil", "developpement",
    "conception", "realisation", "mise", "place", "etude", "approche", "base", "basee",
    "permettant", "objectif", "vise", "travail", "memoire", "pfe", "etudiant", "etudiants",
    # English
    "the", "a", "an", "and", "or", "of", "in", "on", "to", "for", "with", "by", "from",
    "at", "as", "is", "are", "be", "will", "this", "that", "these", "those", "using",
    "based", "application", "platform", "tool", "develop", "design", "build",
    "project", "approach", "solution", "study",
]

# Curated FR <-> EN academic CS concept bridges so French queries match English profiles & vice versa
_CONCEPT_BRIDGES: List[Tuple[str, str]] = [
        ("apprentissage profond", "deep learning"),
        ("apprentissage automatique", "machine learning"),
        ("vision par ordinateur", "computer vision"),
        ("imagerie medicale", "medical imaging"),
        ("images medicales", "medical imaging"),
        ("traitement automatique du langage", "nlp"),
        ("langage naturel", "nlp"),
        ("detection d intrusions", "intrusion detection"),
        ("detection d anomalies", "anomaly detection"),
        ("cybersecurite", "network security cybersecurity"),
        ("reseaux de capteurs", "wireless sensor networks iot"),
        ("systemes embarques", "embedded systems iot"),
        ("recherche operationnelle", "operations research optimization"),
        ("ordonnancement", "scheduling optimization"),
        ("programmation par contraintes", "constraint programming ortools"),
        ("ia explicable", "explainable ai xai"),
        ("ia de confiance", "trustworthy ai"),
        ("genie logiciel", "software engineering architecture"),
        ("science des donnees", "data science big data"),
        ("series temporelles", "time series forecasting"),
        ("contrats intelligents", "smart contracts blockchain"),
        ("reseaux de neurones", "neural networks deep learning"),
        ("apprentissage federe", "federated learning privacy"),
        ("equite algorithmique", "fairness trustworthy ai"),
        ("detection d objets", "object detection computer vision"),
        ("developpement mobile", "mobile development flutter"),
        ("securite reseau", "network security ids"),
        ("cloud native", "cloud computing kubernetes docker"),
]


def _expand_bilingual_concepts(text: str) -> str:
    """Append canonical cross-lingual anchors found in text so FR queries match EN profiles & vice versa."""
    norm = normalize_text(text)
    if not norm:
        return norm
    padded = f" {norm} "
    additions: List[str] = []
    seen = set()
    for phrase, anchor in _CONCEPT_BRIDGES:
        if f" {phrase} " in padded and anchor not in seen:
            seen.add(anchor)
            additions.append(anchor)
    if not additions:
        return norm
    return f"{norm} {' '.join(additions)}"


def compute_content_hash(text: str) -> str:
    return hashlib.sha256(normalize_text(text).encode("utf-8")).hexdigest()


class SemanticSimilarityProvider:
    """Singleton-friendly semantic similarity engine with automatic fallback."""

    def __init__(self, enable_st: Optional[bool] = None, model_name: Optional[str] = None) -> None:
        settings = get_settings()
        self.enable_st = settings.enable_sentence_transformers if enable_st is None else enable_st
        self.model_name = model_name or settings.embedding_model_name
        self._st_model = None
        self._st_load_attempted = False
        self._memory_cache: Dict[str, np.ndarray] = {}

    def _try_load_st_model(self):
        if not self.enable_st:
            return None
        if self._st_load_attempted:
            return self._st_model
        self._st_load_attempted = True
        try:
            from sentence_transformers import SentenceTransformer

            logger.info("Loading SentenceTransformer model: %s", self.model_name)
            self._st_model = SentenceTransformer(self.model_name, device="cpu")
        except Exception as exc:
            logger.warning(
                "SentenceTransformers unavailable (%s); falling back to multilingual TF-IDF.",
                exc,
            )
            self._st_model = None
        return self._st_model

    @property
    def active_backend(self) -> str:
        model = self._try_load_st_model()
        return f"sentence_transformers:{self.model_name}" if model is not None else "tfidf_multilingual_fallback"

    def _encode_st_cached(self, text: str) -> Optional[np.ndarray]:
        model = self._try_load_st_model()
        if model is None:
            return None
        key = f"{self.model_name}:{compute_content_hash(text)}"
        if key not in self._memory_cache:
            vec = model.encode([text], normalize_embeddings=True)[0]
            self._memory_cache[key] = np.asarray(vec, dtype=np.float32)
        return self._memory_cache[key]

    def compute_similarities(
        self,
        query_text: str,
        candidate_texts: List[str],
        force_tfidf: bool = False,
    ) -> Tuple[List[float], str]:
        """Compute semantic similarity in [0.0, 1.0] between query_text and each candidate."""
        if not candidate_texts:
            return [], self.active_backend

        if not force_tfidf and self.enable_st and self._try_load_st_model() is not None:
            q_vec = self._encode_st_cached(query_text)
            c_vecs = [self._encode_st_cached(c) for c in candidate_texts]
            if q_vec is not None and all(v is not None for v in c_vecs):
                scores = [
                    float(max(0.0, min(1.0, float(np.dot(q_vec, c_vec)))))
                    for c_vec in c_vecs
                ]
                return scores, f"sentence_transformers:{self.model_name}"

        # Strengthened deterministic bilingual TF-IDF combining:
        # 1) FR<->EN canonical concept expansion
        # 2) Stop-word filtered word (1, 2)-gram TF-IDF (72%)
        # 3) Morphological char_wb (3, 5)-gram TF-IDF (28%)
        norm_query = _expand_bilingual_concepts(query_text)
        norm_candidates = [_expand_bilingual_concepts(c) for c in candidate_texts]
        corpus = [norm_query] + norm_candidates

        try:
            word_vec = TfidfVectorizer(
                ngram_range=(1, 2),
                min_df=1,
                sublinear_tf=True,
                stop_words=BILINGUAL_STOP_WORDS,
            )
            w_mat = word_vec.fit_transform(corpus)
            w_sims = cosine_similarity(w_mat[0:1], w_mat[1:]).flatten()
        except ValueError:
            w_sims = np.zeros(len(candidate_texts), dtype=float)

        try:
            char_vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), min_df=1, sublinear_tf=True)
            c_mat = char_vec.fit_transform(corpus)
            c_sims = cosine_similarity(c_mat[0:1], c_mat[1:]).flatten()
        except ValueError:
            c_sims = np.zeros(len(candidate_texts), dtype=float)

        raw_sims = 0.72 * w_sims + 0.28 * c_sims
        # Monotonic square-root calibration preserves strict ordering while making cosine scores intuitive
        calibrated = [float(min(1.0, max(0.0, np.sqrt(s)))) if s > 0 else 0.0 for s in raw_sims]
        return calibrated, "tfidf_multilingual_fallback"


semantic_provider = SemanticSimilarityProvider()
