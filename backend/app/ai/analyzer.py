"""Grounded NLP Project Requirement Analyzer (French & English).

Extracts domain, subdomain, technical skills, programming languages, frameworks,
research areas, and keywords strictly from text evidence without fabricating skills.
"""
from __future__ import annotations

import re
from collections import Counter
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

from app.ai.taxonomy import (
    COMPILED_TAXONOMY,
    DOMAIN_KEYWORDS,
    SUBDOMAIN_RULES,
    TaxonomyEntry,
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

    @staticmethod
    def _compile_db_taxonomy(db_taxonomy: Dict[str, Any]):
        compiled: List[tuple] = []
        domain_keywords: Dict[str, tuple] = {}
        subdomain_rules: List[tuple] = []

        for dom in db_taxonomy.get("domains") or []:
            if getattr(dom, "keywords", None):
                domain_keywords[dom.name] = tuple(dom.keywords)
            for rule in getattr(dom, "subdomain_rules", None) or []:
                sub_name = rule.get("subdomain")
                terms = tuple(rule.get("terms") or [])
                if sub_name and terms:
                    subdomain_rules.append((dom.name, sub_name, terms))

        for sk in db_taxonomy.get("skills") or []:
            cat = getattr(sk, "category", "COMPETENCY")
            legacy_cat = (
                "language" if cat == "LANGUAGE"
                else "framework" if cat == "TOOL"
                else "skill"
            )
            pats = list(getattr(sk, "patterns", None) or [])
            if not pats and getattr(sk, "normalized_name", None):
                pats = [rf"(?<!\w){re.escape(sk.normalized_name)}(?!\w)"]
            compiled_pats = tuple(re.compile(p, re.IGNORECASE) for p in pats)
            entry = TaxonomyEntry(
                canonical=sk.name,
                category=legacy_cat,
                domains=tuple(getattr(sk, "related_domains", None) or ()),
                patterns=tuple(pats),
            )
            compiled.append((entry, compiled_pats))

        for ri in db_taxonomy.get("research_interests") or []:
            pats = list(getattr(ri, "patterns", None) or [])
            if not pats and getattr(ri, "normalized_name", None):
                pats = [rf"(?<!\w){re.escape(ri.normalized_name)}(?!\w)"]
            compiled_pats = tuple(re.compile(p, re.IGNORECASE) for p in pats)
            entry = TaxonomyEntry(
                canonical=ri.name,
                category="research",
                domains=tuple(getattr(ri, "related_domains", None) or ()),
                patterns=tuple(pats),
            )
            compiled.append((entry, compiled_pats))

        return compiled, domain_keywords, subdomain_rules

    def analyze(
        self,
        title: str,
        description: str,
        user_domain: Optional[str] = None,
        db_taxonomy: Optional[Dict[str, Any]] = None,
    ) -> ProjectAnalysisResult:
        raw_text = f"{title or ''}\n{description or ''}".strip()
        norm_text = normalize_text(raw_text)

        if db_taxonomy:
            active_taxonomy, active_domain_kws, active_sub_rules = self._compile_db_taxonomy(db_taxonomy)
            default_domain = db_taxonomy.get("default_domain") or "Général"
        else:
            active_taxonomy = COMPILED_TAXONOMY
            active_domain_kws = DOMAIN_KEYWORDS
            active_sub_rules = SUBDOMAIN_RULES
            default_domain = "Informatique Générale"

        skills: List[str] = []
        languages: List[str] = []
        frameworks: List[str] = []
        research: List[str] = []
        evidence: Dict[str, str] = {}
        domain_votes: Counter = Counter()

        # 1. Taxonomy extraction (strictly grounded in regex matches)
        for entry, patterns in active_taxonomy:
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
        for domain, kw_list in active_domain_kws.items():
            for kw in kw_list:
                if kw in norm_text:
                    domain_votes[domain] += 3

        if user_domain and user_domain.strip():
            main_domain = user_domain.strip()
        elif domain_votes:
            main_domain = domain_votes.most_common(1)[0][0]
        else:
            main_domain = default_domain

        # 3. Subdomain identification
        subdomain: Optional[str] = None
        best_sub_hits = 0
        for dom, sub, terms in active_sub_rules:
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
