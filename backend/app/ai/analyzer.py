"""Grounded NLP Project Requirement Analyzer (French & English).

Extracts domain, subdomain, technical skills, programming languages, frameworks,
research areas, and keywords strictly from text evidence without fabricating skills.
"""
from __future__ import annotations

import re
from collections import Counter
from dataclasses import dataclass, field
from typing import Dict, List, Optional

from app.ai.taxonomy import (
    COMPILED_TAXONOMY,
    DOMAIN_KEYWORDS,
    SUBDOMAIN_RULES,
    normalize_text,
)

FR_EN_STOPWORDS = {
    "les", "des", "une", "pour", "avec", "dans", "sur", "par", "est", "sont", "qui", "que",
    "aux", "une", "dun", "dune", "plus", "cette", "cet", "ces", "son", "ses", "leur", "leurs",
    "the", "and", "for", "with", "from", "that", "this", "using", "into", "based", "develop",
    "application", "system", "systeme", "projet", "project", "plateforme", "platform", "etude",
    "conception", "realisation", "mise", "place", "outil", "aide", "gestion", "baser", "base",
}


@dataclass
class ProjectAnalysisResult:
    main_domain: str
    subdomain: Optional[str]
    technical_skills: List[str] = field(default_factory=list)
    programming_languages: List[str] = field(default_factory=list)
    frameworks: List[str] = field(default_factory=list)
    research_areas: List[str] = field(default_factory=list)
    keywords: List[str] = field(default_factory=list)
    evidence: Dict[str, str] = field(default_factory=dict)
    confidence_note: str = ""

    def to_dict(self) -> dict:
        return {
            "main_domain": self.main_domain,
            "subdomain": self.subdomain,
            "technical_skills": self.technical_skills,
            "programming_languages": self.programming_languages,
            "frameworks": self.frameworks,
            "research_areas": self.research_areas,
            "keywords": self.keywords,
            "evidence": self.evidence,
            "confidence_note": self.confidence_note,
        }


class ProjectAnalyzer:
    """Deterministic, evidence-grounded bilingual project analyzer."""

    def analyze(self, title: str, description: str, user_domain: Optional[str] = None) -> ProjectAnalysisResult:
        raw_text = f"{title or ''}\n{description or ''}".strip()
        norm_text = normalize_text(raw_text)

        skills: List[str] = []
        languages: List[str] = []
        frameworks: List[str] = []
        research: List[str] = []
        evidence: Dict[str, str] = {}
        domain_votes: Counter = Counter()

        # 1. Taxonomy extraction (strictly grounded in regex matches)
        for entry, patterns in COMPILED_TAXONOMY:
            matched_phrase = None
            for pattern in patterns:
                m = pattern.search(norm_text)
                if m:
                    matched_phrase = m.group(0)
                    break
            if matched_phrase is not None:
                evidence[entry.canonical] = matched_phrase
                for d in entry.domains:
                    domain_votes[d] += 2
                if entry.category == "skill" and entry.canonical not in skills:
                    skills.append(entry.canonical)
                elif entry.category == "language" and entry.canonical not in languages:
                    languages.append(entry.canonical)
                elif entry.category == "framework" and entry.canonical not in frameworks:
                    frameworks.append(entry.canonical)
                elif entry.category == "research" and entry.canonical not in research:
                    research.append(entry.canonical)

        # 2. Domain scoring via keyword hits
        for domain, kw_list in DOMAIN_KEYWORDS.items():
            for kw in kw_list:
                if kw in norm_text:
                    domain_votes[domain] += 3

        if user_domain and user_domain.strip():
            main_domain = user_domain.strip()
        elif domain_votes:
            main_domain = domain_votes.most_common(1)[0][0]
        else:
            main_domain = "Informatique Générale"

        # 3. Subdomain identification
        subdomain: Optional[str] = None
        best_sub_hits = 0
        for dom, sub, terms in SUBDOMAIN_RULES:
            hits = sum(1 for t in terms if t in norm_text)
            if hits > best_sub_hits and (dom == main_domain or best_sub_hits == 0):
                best_sub_hits = hits
                subdomain = sub

        # 4. Extract salient keywords (grounded in text tokens)
        tokens = re.findall(r"[a-z][a-z0-9\-\+]{2,}", norm_text)
        filtered = [t for t in tokens if t not in FR_EN_STOPWORDS and not t.isdigit()]
        top_tokens = [tok for tok, _ in Counter(filtered).most_common(12)]

        # Combine extracted skills + detected frameworks/languages for keywords overview
        keywords = list(dict.fromkeys(skills + frameworks + languages + top_tokens))[:12]

        total_extracted = len(skills) + len(languages) + len(frameworks) + len(research)
        if total_extracted == 0:
            confidence_note = (
                "Peu de termes techniques reconnus automatiquement. "
                "Veuillez vérifier et compléter vos compétences techniques avant le matching."
            )
        else:
            confidence_note = (
                f"{total_extracted} éléments extraits directement à partir du texte soumis. "
                "Vous pouvez corriger ou enrichir cette analyse avant de lancer la recommandation."
            )

        return ProjectAnalysisResult(
            main_domain=main_domain,
            subdomain=subdomain,
            technical_skills=skills,
            programming_languages=languages,
            frameworks=frameworks,
            research_areas=research,
            keywords=keywords,
            evidence=evidence,
            confidence_note=confidence_note,
        )
