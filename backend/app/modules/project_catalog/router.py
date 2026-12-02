"""Project Catalog module: professor-published PFE topics and student exploration."""
from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, model_validator
from sqlalchemy.orm import Session, joinedload

from app.ai.analyzer import ProjectAnalyzer
from app.core.calendar_rules import assert_phase_open
from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.domain.enums import TopicStatus, UserRole
from app.models.entities import Professor, ProjectTopic, Student, User
from app.modules.academic_config.service import (
    load_department_taxonomy,
    sync_topic_taxonomies,
)
from app.modules.project_catalog.service import (
    recommend_topics_for_student_profile,
    serialize_topic,
)

router = APIRouter(prefix="/topics", tags=["Catalogue de Sujets PFE"])


class TopicCreateRequest(BaseModel):
    code: Optional[str] = Field(default=None, max_length=48)
    title: str = Field(min_length=5, max_length=220)
    description: str = Field(min_length=15)
    problem_statement: str = ""
    domain: str = Field(min_length=2, max_length=120)
    secondary_domains: List[str] = Field(default_factory=list)
    required_skills: List[str] = Field(default_factory=list)
    preferred_skills: List[str] = Field(default_factory=list)
    required_technologies: List[str] = Field(default_factory=list)
    keywords: List[str] = Field(default_factory=list)
    expected_objectives: str = ""
    expected_deliverables: List[str] = Field(default_factory=list)
    difficulty_level: str = "Intermédiaire"
    preferred_student_profile: str = ""
    min_team_size: int = Field(default=1, ge=1, le=6)
    max_team_size: int = Field(default=2, ge=1, le=6)
    available_capacity: int = Field(default=1, ge=1, le=6)

    @model_validator(mode="after")
    def validate_team_bounds(self) -> "TopicCreateRequest":
        if self.max_team_size < self.min_team_size:
            raise ValueError("max_team_size doit être supérieur ou égal à min_team_size.")
        return self


class TopicUpdateRequest(BaseModel):
    code: Optional[str] = Field(default=None, max_length=48)
    title: Optional[str] = None
    description: Optional[str] = None
    problem_statement: Optional[str] = None
    domain: Optional[str] = None
    secondary_domains: Optional[List[str]] = None
    required_skills: Optional[List[str]] = None
    preferred_skills: Optional[List[str]] = None
    required_technologies: Optional[List[str]] = None
    keywords: Optional[List[str]] = None
    expected_objectives: Optional[str] = None
    expected_deliverables: Optional[List[str]] = None
    difficulty_level: Optional[str] = None
    preferred_student_profile: Optional[str] = None
    min_team_size: Optional[int] = Field(default=None, ge=1, le=6)
    max_team_size: Optional[int] = Field(default=None, ge=1, le=6)
    available_capacity: Optional[int] = Field(default=None, ge=0, le=6)
    status: Optional[TopicStatus] = None


class TopicMetadataSuggestionRequest(BaseModel):
    title: str = Field(min_length=5, max_length=220)
    description: str = Field(min_length=10)
    problem_statement: str = ""


def _build_default_deliverables(difficulty_level: str) -> List[str]:
    if "l3" in difficulty_level.lower() or "interm" in difficulty_level.lower():
        return [
            "Cahier des charges et analyse des besoins",
            "Conception et modélisation",
            "Réalisation de l'application",
            "Mémoire de fin d'études",
        ]
    return [
        "État de l'art",
        "Conception et architecture",
        "Implémentation et prototype",
        "Évaluation expérimentale",
        "Mémoire de fin d'études",
    ]


@router.post("/suggest-metadata")
def suggest_topic_metadata(
    payload: TopicMetadataSuggestionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PROFESSOR, UserRole.ADMIN)),
) -> dict:
    """AI-assisted metadata extraction so professors can keep topic creation fast and effortless."""
    prof = db.query(Professor).filter(Professor.user_id == current_user.id).first()
    dept_id = prof.department_id if prof else current_user.department_id
    db_taxonomy = load_department_taxonomy(db, dept_id)
    analyzer = ProjectAnalyzer()
    combined_desc = f"{payload.description.strip()} {payload.problem_statement.strip()}".strip()
    analysis = analyzer.analyze(payload.title.strip(), combined_desc, db_taxonomy=db_taxonomy)

    techs = list(dict.fromkeys(analysis.programming_languages + analysis.frameworks))
    keywords = list(
        dict.fromkeys(
            ([analysis.main_domain] if analysis.main_domain else [])
            + analysis.research_areas[:4]
            + analysis.technical_skills[:4]
            + techs[:3]
        )
    )[:8]
    return {
        "domain": analysis.main_domain,
        "required_skills": analysis.technical_skills[:8],
        "required_technologies": techs[:8],
        "keywords": keywords,
        "research_areas": analysis.research_areas[:6],
        "expected_deliverables": _build_default_deliverables("Master 2"),
    }


@router.get("")
def list_topics(
    domain: Optional[str] = Query(default=None),
    skill: Optional[str] = Query(default=None),
    difficulty: Optional[str] = Query(default=None),
    professor_id: Optional[int] = Query(default=None),
    only_open: bool = Query(default=True),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> list:
    q = db.query(ProjectTopic).options(
        joinedload(ProjectTopic.professor).joinedload(Professor.user),
        joinedload(ProjectTopic.domains_rel),
    )
    if only_open:
        q = q.filter(ProjectTopic.status == TopicStatus.OPEN.value)
    if domain:
        q = q.filter(ProjectTopic.domain.ilike(f"%{domain.strip()}%"))
    if difficulty:
        q = q.filter(ProjectTopic.difficulty_level == difficulty)
    if professor_id:
        q = q.filter(ProjectTopic.professor_id == professor_id)

    topics = q.order_by(ProjectTopic.id.asc()).all()
    topics.sort(
        key=lambda t: (
            0 if (t.code and t.code.lower().startswith("projet-") and t.code.split("-", 1)[1].isdigit()) else 1,
            int(t.code.split("-", 1)[1])
            if (t.code and t.code.lower().startswith("projet-") and t.code.split("-", 1)[1].isdigit())
            else t.id,
            t.id,
        )
    )
    if skill:
        sk_lower = skill.lower().strip()
        topics = [
            t
            for t in topics
            if any(
                sk_lower in s.lower()
                for s in (
                    (t.required_skills or [])
                    + (t.preferred_skills or [])
                    + (t.required_technologies or [])
                    + (t.keywords or [])
                )
            )
        ]
    return [serialize_topic(t) for t in topics]


@router.get("/recommended")
def recommend_topics_for_student(
    limit: int = Query(default=20, ge=1, le=120),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
) -> dict:
    """AI Semantic + Skill Topic Recommendation personalized for the logged-in student's profile & LMD level."""
    st = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not st:
        raise HTTPException(status_code=404, detail="Profil étudiant introuvable.")

    return recommend_topics_for_student_profile(
        db,
        technical_skills=st.technical_skills or [],
        specialization=st.specialization or "",
        academic_year=st.academic_year or "",
        research_interests=st.research_interests or [],
        bio=st.bio or "",
        limit=limit,
    )


@router.post("", status_code=201)
def create_topic(
    payload: TopicCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PROFESSOR)),
) -> dict:
    assert_phase_open(db, "topic_publication")
    prof = db.query(Professor).filter(Professor.user_id == current_user.id).first()
    if not prof:
        raise HTTPException(status_code=404, detail="Profil enseignant introuvable.")

    req_skills = list(payload.required_skills)
    req_techs = list(payload.required_technologies)
    keywords = list(payload.keywords)
    if not req_skills or not req_techs or not keywords:
        db_taxonomy = load_department_taxonomy(db, prof.department_id)
        analysis = ProjectAnalyzer().analyze(
            payload.title.strip(),
            f"{payload.description.strip()} {payload.problem_statement.strip()}".strip(),
            db_taxonomy=db_taxonomy,
        )
        if not req_skills:
            req_skills = analysis.technical_skills[:8]
        if not req_techs:
            req_techs = list(dict.fromkeys(analysis.programming_languages + analysis.frameworks))[:8]
        if not keywords:
            keywords = list(
                dict.fromkeys(
                    ([payload.domain.strip()] if payload.domain.strip() else [])
                    + analysis.research_areas[:4]
                    + req_skills[:4]
                )
            )[:8]

    topic = ProjectTopic(
        code=payload.code.strip() if payload.code else None,
        professor_id=prof.id,
        department_id=prof.department_id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        problem_statement=payload.problem_statement.strip(),
        domain=payload.domain.strip(),
        required_skills=req_skills,
        preferred_skills=list(payload.preferred_skills),
        required_technologies=req_techs,
        keywords=keywords,
        expected_objectives=payload.expected_objectives.strip(),
        expected_deliverables=list(payload.expected_deliverables),
        difficulty_level=payload.difficulty_level,
        preferred_student_profile=payload.preferred_student_profile.strip(),
        min_team_size=payload.min_team_size,
        max_team_size=payload.max_team_size,
        available_capacity=payload.available_capacity,
        status=TopicStatus.OPEN.value,
    )
    db.add(topic)
    db.flush()
    sync_topic_taxonomies(db, topic, secondary_domains=payload.secondary_domains)
    db.commit()
    topic = (
        db.query(ProjectTopic)
        .options(
            joinedload(ProjectTopic.professor).joinedload(Professor.user),
            joinedload(ProjectTopic.domains_rel),
        )
        .filter(ProjectTopic.id == topic.id)
        .first()
    )
    return serialize_topic(topic)


@router.put("/{topic_id}")
def update_topic(
    topic_id: int,
    payload: TopicUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PROFESSOR, UserRole.ADMIN)),
) -> dict:
    topic = (
        db.query(ProjectTopic)
        .options(
            joinedload(ProjectTopic.professor).joinedload(Professor.user),
            joinedload(ProjectTopic.domains_rel),
        )
        .filter(ProjectTopic.id == topic_id)
        .first()
    )
    if not topic:
        raise HTTPException(status_code=404, detail="Sujet introuvable.")
    if current_user.role == UserRole.PROFESSOR.value:
        prof = db.query(Professor).filter(Professor.user_id == current_user.id).first()
        if not prof or topic.professor_id != prof.id:
            raise HTTPException(status_code=403, detail="Vous ne pouvez modifier que vos propres sujets.")

    next_min = payload.min_team_size if payload.min_team_size is not None else topic.min_team_size
    next_max = payload.max_team_size if payload.max_team_size is not None else topic.max_team_size
    if next_max < next_min:
        raise HTTPException(
            status_code=422, detail="max_team_size doit être supérieur ou égal à min_team_size."
        )

    for field_name in [
        "code",
        "title",
        "description",
        "problem_statement",
        "domain",
        "required_skills",
        "preferred_skills",
        "required_technologies",
        "keywords",
        "expected_objectives",
        "expected_deliverables",
        "difficulty_level",
        "preferred_student_profile",
        "min_team_size",
        "max_team_size",
        "available_capacity",
    ]:
        val = getattr(payload, field_name)
        if val is not None:
            setattr(topic, field_name, val)
    if payload.status is not None:
        topic.status = payload.status.value

    if any(
        getattr(payload, f) is not None
        for f in ("domain", "secondary_domains", "required_skills", "preferred_skills", "required_technologies")
    ):
        sync_topic_taxonomies(db, topic, secondary_domains=payload.secondary_domains)

    db.commit()
    topic = (
        db.query(ProjectTopic)
        .options(
            joinedload(ProjectTopic.professor).joinedload(Professor.user),
            joinedload(ProjectTopic.domains_rel),
        )
        .filter(ProjectTopic.id == topic.id)
        .first()
    )
    return serialize_topic(topic)


@router.delete("/{topic_id}", status_code=204)
def delete_topic(
    topic_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PROFESSOR, UserRole.ADMIN)),
) -> None:
    topic = db.query(ProjectTopic).filter(ProjectTopic.id == topic_id).first()
    if not topic:
        raise HTTPException(status_code=404, detail="Sujet introuvable.")
    if current_user.role == UserRole.PROFESSOR.value:
        prof = db.query(Professor).filter(Professor.user_id == current_user.id).first()
        if not prof or topic.professor_id != prof.id:
            raise HTTPException(status_code=403, detail="Accès refusé.")
    db.delete(topic)
    db.commit()
