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
import threading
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
        ("classification d images", "image classification computer vision"),
        ("segmentation d images", "image segmentation computer vision"),
        ("ia medicale", "medical ai medical imaging"),
        ("diagnostic medical", "medical ai medical imaging"),
        ("apprentissage explicable", "explainable machine learning explainable ai"),
        ("apprentissage par renforcement", "reinforcement learning q learning"),
        ("systeme de recommandation", "recommendation systems recommender"),
        ("analyse de sentiments", "sentiment analysis nlp"),
        ("detection de fraude", "fraud detection anomaly detection"),
        ("jumeau numerique", "digital twin simulation"),
        ("securite web", "web security owasp"),
        ("analyse de malwares", "malware analysis cybersecurity"),
        ("detection d incendies", "forest fire detection iot"),
        ("modele de langage", "rag llm nlp"),
]


def _expand_bilingual_concepts(
    text: str,
    concept_bridges: Optional[List[Tuple[str, str]]] = None,
) -> str:
    """Bidirectionally append canonical cross-lingual anchors from DB + fallback bridges."""
    norm = normalize_text(text)
    if not norm:
        return norm
    padded = f" {norm} "
    active_bridges = concept_bridges if concept_bridges else _CONCEPT_BRIDGES
    additions: List[str] = []
    seen: set[str] = set()
    for raw_src, raw_tgt in active_bridges:
        src = normalize_text(raw_src)
        tgt = normalize_text(raw_tgt)
        if not src or not tgt:
            continue
        if f" {src} " in padded and tgt not in seen:
            seen.add(tgt)
            additions.append(tgt)
        if f" {tgt} " in padded and src not in seen:
            seen.add(src)
            additions.append(src)
    if not additions:
        return norm
    return f"{norm} {' '.join(additions)}"


def compute_content_hash(text: str) -> str:
    return hashlib.sha256(normalize_text(text).encode("utf-8")).hexdigest()


class SemanticSimilarityProvider:
    """Singleton-friendly multilingual semantic similarity engine with automatic fallback.

    Tier 1: FastEmbed ONNX (`intfloat/multilingual-e5-small`, ~100 languages incl. AR/FR/EN, CPU-light)
    Tier 2: SentenceTransformers (PyTorch, if installed)
    Tier 3: Deterministic DB-bridged multilingual TF-IDF fallback (zero heavy deps, always available)
    """

    def __init__(self, enable_st: Optional[bool] = None, model_name: Optional[str] = None) -> None:
        settings = get_settings()
        self.enable_st = settings.neural_embeddings_enabled if enable_st is None else enable_st
        self.model_name = model_name or settings.embedding_model_name
        self._fastembed_model = None
        self._st_model = None
        self._backend_kind: Optional[str] = None  # "fastembed" | "sentence_transformers" | None
        self._load_attempted = False
        self._warmup_completed = False
        self._lock = threading.Lock()
        self._memory_cache: Dict[str, np.ndarray] = {}

    @property
    def _is_e5_model(self) -> bool:
        return "e5" in self.model_name.lower()

    def _format_text(self, text: str, role: str) -> str:
        """Apply asymmetric E5 prefixes (`query:` / `passage:`) when using an E5 encoder."""
        cleaned = (text or "").strip()
        if not self._is_e5_model:
            return cleaned
        prefix = "query: " if role == "query" else "passage: "
        if cleaned.lower().startswith(prefix):
            return cleaned
        return f"{prefix}{cleaned}"

    def _calibrate_neural_score(self, raw_cosine: float) -> float:
        """Calibrate cosine similarity into [0.0, 1.0].

        Multilingual E5 raw cosine scores naturally concentrate in [0.72, 0.90];
        paraphrase-multilingual-MiniLM scores for short queries vs long PFE abstracts
        typically span [0.10, 0.72]. Monotonic linear rescaling preserves strict rank order
        while producing intuitive scores.
        """
        if self._is_e5_model:
            low, high = 0.72, 0.90
            return float(max(0.0, min(1.0, (raw_cosine - low) / (high - low))))
        if "minilm" in self.model_name.lower():
            low, high = 0.10, 0.72
            return float(max(0.0, min(1.0, (raw_cosine - low) / (high - low))))
        return float(max(0.0, min(1.0, raw_cosine)))

    def _try_load_neural_model(self) -> Optional[str]:
        if not self.enable_st:
            return None
        if self._load_attempted:
            return self._backend_kind
        with self._lock:
            if self._load_attempted:
                return self._backend_kind
            self._load_attempted = True

            # Tier 1: Lightweight ONNX runtime via fastembed (preferred on CPU & modest RAM)
            try:
                from fastembed import TextEmbedding

                logger.info("Loading FastEmbed ONNX model: %s", self.model_name)
                self._fastembed_model = TextEmbedding(model_name=self.model_name)
                self._backend_kind = "fastembed"
                return self._backend_kind
            except Exception as exc:
                logger.info("FastEmbed unavailable (%s); trying SentenceTransformers.", exc)
                self._fastembed_model = None

            # Tier 2: PyTorch SentenceTransformers fallback
            try:
                from sentence_transformers import SentenceTransformer

                logger.info("Loading SentenceTransformer model: %s", self.model_name)
                self._st_model = SentenceTransformer(self.model_name, device="cpu")
                self._backend_kind = "sentence_transformers"
                return self._backend_kind
            except Exception as exc:
                logger.warning(
                    "Neural embedding backends unavailable (%s); falling back to multilingual TF-IDF.",
                    exc,
                )
                self._st_model = None
                self._backend_kind = None
                return None

    @property
    def active_backend(self) -> str:
        kind = self._try_load_neural_model()
        if kind == "fastembed":
            return f"fastembed:{self.model_name}"
        if kind == "sentence_transformers":
            return f"sentence_transformers:{self.model_name}"
        return "tfidf_multilingual_fallback"

    def _encode_batch_cached(self, texts: List[str], *, role: str) -> Optional[List[np.ndarray]]:
        kind = self._try_load_neural_model()
        if kind is None:
            return None

        keys: List[str] = []
        missing_indices: List[int] = []
        missing_inputs: List[str] = []
        for idx, raw in enumerate(texts):
            formatted = self._format_text(raw, role)
            key = f"{kind}:{self.model_name}:{role}:{hashlib.sha256(formatted.encode('utf-8')).hexdigest()}"
            keys.append(key)
            if key not in self._memory_cache:
                missing_indices.append(idx)
                missing_inputs.append(formatted)

        if missing_inputs:
            with self._lock:
                still_missing_idx: List[int] = []
                still_missing_inputs: List[str] = []
                for idx, formatted in zip(missing_indices, missing_inputs):
                    if keys[idx] not in self._memory_cache:
                        still_missing_idx.append(idx)
                        still_missing_inputs.append(formatted)
                if still_missing_inputs:
                    if kind == "fastembed" and self._fastembed_model is not None:
                        raw_vecs = list(self._fastembed_model.embed(still_missing_inputs, batch_size=32))
                    elif kind == "sentence_transformers" and self._st_model is not None:
                        raw_vecs = list(
                            self._st_model.encode(still_missing_inputs, batch_size=32, normalize_embeddings=True)
                        )
                    else:
                        return None

                    for idx, vec in zip(still_missing_idx, raw_vecs):
                        arr = np.asarray(vec, dtype=np.float32)
                        norm = float(np.linalg.norm(arr))
                        if norm > 0:
                            arr = arr / norm
                        if len(self._memory_cache) >= 2500:
                            # Evict oldest 250 cached query entries to bound memory usage
                            for old_key in list(self._memory_cache.keys())[:250]:
                                self._memory_cache.pop(old_key, None)
                        self._memory_cache[keys[idx]] = arr

        return [self._memory_cache[k] for k in keys]

    def warmup_passages(self, texts: List[str]) -> int:
        """Pre-encode and cache candidate passage vectors in background so first live query is instant."""
        if not self.enable_st or not texts:
            return 0
        vecs = self._encode_batch_cached(texts, role="passage")
        if vecs is not None:
            self._warmup_completed = True
            return len(vecs)
        return 0

    @property
    def cache_size(self) -> int:
        return len(self._memory_cache)

    @property
    def warmup_completed(self) -> bool:
        return self._warmup_completed

    def compute_similarities(
        self,
        query_text: str,
        candidate_texts: List[str],
        force_tfidf: bool = False,
        concept_bridges: Optional[List[Tuple[str, str]]] = None,
    ) -> Tuple[List[float], str]:
        """Compute semantic similarity in [0.0, 1.0] between query_text and each candidate."""
        if not candidate_texts:
            return [], self.active_backend

        if not force_tfidf and self.enable_st and self._try_load_neural_model() is not None:
            q_vecs = self._encode_batch_cached([query_text], role="query")
            c_vecs = self._encode_batch_cached(candidate_texts, role="passage")
            if q_vecs and c_vecs and len(c_vecs) == len(candidate_texts):
                q_vec = q_vecs[0]
                c_mat = np.vstack(c_vecs)
                raw_dots = c_mat @ q_vec
                scores = [self._calibrate_neural_score(float(val)) for val in raw_dots]
                return scores, self.active_backend

        # Strengthened deterministic bilingual TF-IDF combining:
        # 1) Bidirectional FR<->EN canonical concept expansion (DB-driven when supplied)
        # 2) Stop-word filtered word (1, 2)-gram TF-IDF (72%)
        # 3) Morphological char_wb (3, 5)-gram TF-IDF (28%)
        norm_query = _expand_bilingual_concepts(query_text, concept_bridges=concept_bridges)
        norm_candidates = [_expand_bilingual_concepts(c, concept_bridges=concept_bridges) for c in candidate_texts]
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
