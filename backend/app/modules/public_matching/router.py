"""Public stateless topic matching API (no JWT required, strictly sanitized output)."""
from __future__ import annotations

import re
from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import public_matching_rate_limit
from app.modules.project_catalog.service import (
    discover_public_projects,
    get_public_landing_overview,
    get_public_matching_options,
    list_public_catalog_topics,
    recommend_public_topics,
)

router = APIRouter(prefix="/public/matching", tags=["Matching Public"])

_CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_MULTI_SPACE_RE = re.compile(r"\s+")


def _clean_text(value: str, *, preserve_newlines: bool = False) -> str:
    cleaned = _CONTROL_CHARS_RE.sub("", value)
    if preserve_newlines:
        lines = [_MULTI_SPACE_RE.sub(" ", ln).strip() for ln in cleaned.splitlines()]
        return "\n".join(ln for ln in lines if ln).strip()
    return _MULTI_SPACE_RE.sub(" ", cleaned).strip()


def _clean_tag_list(values: List[str], *, max_item_length: int = 80) -> List[str]:
    seen_lower: set[str] = set()
    cleaned_items: List[str] = []
    for raw in values:
        item = _clean_text(raw)
        if not item:
            continue
        if len(item) > max_item_length:
            item = item[:max_item_length].strip()
        key = item.lower()
        if key not in seen_lower:
            seen_lower.add(key)
            cleaned_items.append(item)
    return cleaned_items


class PublicTopicMatchRequest(BaseModel):
    """Validated and sanitized guest student input for public topic matching."""

    model_config = ConfigDict(extra="forbid")

    skills: List[str] = Field(default_factory=list, max_length=25)
    academic_domain: str = Field(min_length=2, max_length=120)
    academic_level: Optional[str] = Field(default=None, max_length=40)
    research_interests: List[str] = Field(default_factory=list, max_length=15)
    description: Optional[str] = Field(default=None, max_length=2000)
    limit: int = Field(default=10, ge=1, le=30)

    @field_validator("academic_domain")
    @classmethod
    def validate_academic_domain(cls, value: str) -> str:
        cleaned = _clean_text(value)
        if len(cleaned) < 2:
            raise ValueError("Le domaine académique doit contenir au moins 2 caractères valides.")
        return cleaned

    @field_validator("academic_level")
    @classmethod
    def validate_academic_level(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = _clean_text(value)
        return cleaned or None

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = _clean_text(value, preserve_newlines=True)
        return cleaned or None

    @field_validator("skills", "research_interests")
    @classmethod
    def validate_tag_lists(cls, values: List[str]) -> List[str]:
        return _clean_tag_list(values)


class PublicTopicScoreBreakdown(BaseModel):
    """Explainable 4-axis breakdown of topic matching score."""

    model_config = ConfigDict(extra="ignore")

    skills: float = 0.0
    semantic: float = 0.0
    domain: float = 0.0
    research_and_fit: float = 0.0


class PublicTopicRecommendation(BaseModel):
    """Public-safe topic recommendation excluding internal DB IDs, PII, and admin fields."""

    model_config = ConfigDict(extra="ignore")

    code: Optional[str] = None
    title: str
    description: str
    problem_statement: str = ""
    domain: str
    domains: List[str] = Field(default_factory=list)
    required_skills: List[str]
    preferred_skills: List[str] = Field(default_factory=list)
    required_technologies: List[str]
    keywords: List[str] = Field(default_factory=list)
    expected_objectives: str
    expected_deliverables: List[str] = Field(default_factory=list)
    difficulty_level: str
    preferred_student_profile: str
    min_team_size: int = 1
    max_team_size: int = 2
    supervisor_name: str
    supervisor_specialization: str
    accepting_applications: bool
    match_score: float
    score_breakdown: Optional[PublicTopicScoreBreakdown] = None
    matched_skills: List[str]
    missing_skills: List[str]
    skill_coverage_pct: int
    match_reasons: List[str]
    availability_status: str = "AVAILABLE_IN_DEPARTMENT"


class PublicTopicMatchResponse(BaseModel):
    """Sanitized response envelope for unauthenticated topic discovery."""

    model_config = ConfigDict(extra="ignore")

    semantic_backend: str
    academic_domain: str
    total_evaluated: int
    items: List[PublicTopicRecommendation]


class PublicMatchingOptionsResponse(BaseModel):
    """Public catalog metadata (distinct domains, levels, common skills and research themes)."""

    model_config = ConfigDict(extra="ignore")

    academic_domains: List[str]
    academic_levels: List[str]
    skills: List[str]
    research_interests: List[str]


class PublicCatalogTopic(BaseModel):
    """Public-safe open PFE topic card excluding internal DB IDs, emails, and PII."""

    model_config = ConfigDict(extra="ignore")

    code: Optional[str] = None
    title: str
    description: str
    problem_statement: str = ""
    domain: str
    domains: List[str] = Field(default_factory=list)
    required_skills: List[str] = Field(default_factory=list)
    preferred_skills: List[str] = Field(default_factory=list)
    required_technologies: List[str] = Field(default_factory=list)
    keywords: List[str] = Field(default_factory=list)
    expected_objectives: str = ""
    expected_deliverables: List[str] = Field(default_factory=list)
    difficulty_level: str
    preferred_student_profile: str = ""
    min_team_size: int = 1
    max_team_size: int = 2
    supervisor_name: str = ""
    supervisor_specialization: str = ""
    accepting_applications: bool = True


class PublicCatalogResponse(BaseModel):
    """Paginated sanitized open PFE topics list for unauthenticated browsing."""

    model_config = ConfigDict(extra="ignore")

    total: int
    page: int
    page_size: int
    total_pages: int
    items: List[PublicCatalogTopic]


class PublicDisciplineSummary(BaseModel):
    """Configurable academic discipline template stored in database."""

    model_config = ConfigDict(extra="ignore")

    code: str
    name: str


class PublicDepartmentUnit(BaseModel):
    """Registered department status inside a faculty (strictly grounded in DB counts)."""

    model_config = ConfigDict(extra="ignore")

    code: str
    name: str
    open_topics_count: int = 0
    supervisors_count: int = 0
    has_active_catalog: bool = False


class PublicFacultyUnit(BaseModel):
    """Registered faculty containing its departments."""

    model_config = ConfigDict(extra="ignore")

    faculty_code: str
    faculty_name: str
    departments: List[PublicDepartmentUnit] = Field(default_factory=list)


class PublicLandingOverviewResponse(BaseModel):
    """Real database-driven landing page metrics and live sanitized sample topics (no fake stats)."""

    model_config = ConfigDict(extra="ignore")

    open_topics_count: int
    supervisors_count: int
    domains_count: int
    configured_disciplines: List[PublicDisciplineSummary] = Field(default_factory=list)
    academic_units: List[PublicFacultyUnit] = Field(default_factory=list)
    sample_topics: List[PublicCatalogTopic] = Field(default_factory=list)


@router.get(
    "/overview",
    response_model=PublicLandingOverviewResponse,
    dependencies=[Depends(public_matching_rate_limit)],
)
def get_public_overview(db: Session = Depends(get_db)) -> dict:
    """Return real DB counts, configurable disciplines, and live sample topics for the landing page."""
    return get_public_landing_overview(db)


@router.get(
    "/options",
    response_model=PublicMatchingOptionsResponse,
    dependencies=[Depends(public_matching_rate_limit)],
)
def list_public_matching_options(db: Session = Depends(get_db)) -> dict:
    """Return available database domains, skills, and research themes without exposing IDs or PII."""
    return get_public_matching_options(db)


@router.get(
    "/catalog",
    response_model=PublicCatalogResponse,
    dependencies=[Depends(public_matching_rate_limit)],
)
def browse_public_catalog(
    domain: Optional[str] = Query(default=None, max_length=120),
    level: Optional[str] = Query(default=None, max_length=16),
    q: Optional[str] = Query(default=None, max_length=160),
    page: int = Query(default=1, ge=1, le=200),
    page_size: int = Query(default=20, ge=5, le=50),
    db: Session = Depends(get_db),
) -> dict:
    """Browse open PFE topics ordered projet-1..N without authentication (no IDs or PII)."""
    return list_public_catalog_topics(
        db,
        domain=_clean_text(domain) if domain else None,
        level=_clean_text(level) if level else None,
        q=_clean_text(q) if q else None,
        page=page,
        page_size=page_size,
    )


class PublicDiscoveryRequest(BaseModel):
    """Free-text exploratory discovery input (multilingual FR/EN/AR, zero required domain)."""

    model_config = ConfigDict(extra="forbid")

    interest_text: str = Field(min_length=8, max_length=2000)
    academic_level: Optional[str] = Field(default=None, max_length=40)
    current_skills: List[str] = Field(default_factory=list, max_length=25)
    limit: int = Field(default=8, ge=1, le=20)

    @field_validator("interest_text")
    @classmethod
    def validate_interest_text(cls, value: str) -> str:
        cleaned = _clean_text(value, preserve_newlines=True)
        if len(cleaned) < 8:
            raise ValueError("Décrivez vos centres d'intérêt en au moins 8 caractères.")
        return cleaned

    @field_validator("academic_level")
    @classmethod
    def validate_disc_level(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = _clean_text(value)
        return cleaned or None

    @field_validator("current_skills")
    @classmethod
    def validate_disc_skills(cls, values: List[str]) -> List[str]:
        return _clean_tag_list(values)


class PublicDiscoveredDomain(BaseModel):
    model_config = ConfigDict(extra="ignore")

    domain: str
    relevance_pct: float
    available_topics_count: int
    sample_topic_titles: List[str] = Field(default_factory=list)


class PublicSkillSuggestion(BaseModel):
    model_config = ConfigDict(extra="ignore")

    skill: str
    frequency: int
    reason: str


class PublicExploratoryDirection(BaseModel):
    model_config = ConfigDict(extra="ignore")

    direction_title: str
    research_domain: str
    related_concepts: List[str] = Field(default_factory=list)
    rationale: str
    suggested_skills: List[str] = Field(default_factory=list)
    availability_status: str = "EXPLORATORY_IDEA_NOT_YET_PROPOSED"


class PublicDiscoveryResponse(BaseModel):
    """Academic Project Discovery Engine output separating real department topics from exploratory ideas."""

    model_config = ConfigDict(extra="ignore")

    semantic_backend: str
    interest_text: str
    total_evaluated: int
    detected_concepts: List[str] = Field(default_factory=list)
    related_domains: List[PublicDiscoveredDomain] = Field(default_factory=list)
    skills_to_develop: List[PublicSkillSuggestion] = Field(default_factory=list)
    available_topics: List[PublicTopicRecommendation] = Field(default_factory=list)
    exploratory_directions: List[PublicExploratoryDirection] = Field(default_factory=list)


@router.post(
    "/topics",
    response_model=PublicTopicMatchResponse,
    dependencies=[Depends(public_matching_rate_limit)],
)
def match_topics_public(
    payload: PublicTopicMatchRequest,
    db: Session = Depends(get_db),
) -> dict:
    """Rank open PFE topics for an unauthenticated student using the shared AI matching engine."""
    return recommend_public_topics(
        db,
        skills=payload.skills,
        academic_domain=payload.academic_domain,
        academic_level=payload.academic_level or "",
        research_interests=payload.research_interests,
        description=payload.description or "",
        limit=payload.limit,
    )


@router.post(
    "/discover",
    response_model=PublicDiscoveryResponse,
    dependencies=[Depends(public_matching_rate_limit)],
)
def discover_projects_public(
    payload: PublicDiscoveryRequest,
    db: Session = Depends(get_db),
) -> dict:
    """Explore topics, concepts, domains, skills to develop, and exploratory ideas from free-text interests."""
    return discover_public_projects(
        db,
        interest_text=payload.interest_text,
        academic_level=payload.academic_level or "",
        current_skills=payload.current_skills,
        limit=payload.limit,
    )
