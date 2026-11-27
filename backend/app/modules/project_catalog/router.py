"""Project Catalog module: professor-published PFE topics and student exploration."""
from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload

from app.ai.embeddings import semantic_provider
from app.ai.taxonomy import canonicalize_skill, normalize_text
from app.core.calendar_rules import assert_phase_open
from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.domain.enums import TopicStatus, UserRole
from app.models.entities import Professor, ProjectTopic, Student, User

router = APIRouter(prefix="/topics", tags=["Catalogue de Sujets PFE"])


class TopicCreateRequest(BaseModel):
    title: str = Field(min_length=5, max_length=220)
    description: str = Field(min_length=15)
    domain: str = Field(min_length=2, max_length=120)
    required_skills: List[str] = Field(default_factory=list)
    required_technologies: List[str] = Field(default_factory=list)
    expected_objectives: str = ""
    difficulty_level: str = "Intermédiaire"
    preferred_student_profile: str = ""
    available_capacity: int = Field(default=1, ge=1, le=6)


class TopicUpdateRequest(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    domain: Optional[str] = None
    required_skills: Optional[List[str]] = None
    required_technologies: Optional[List[str]] = None
    expected_objectives: Optional[str] = None
    difficulty_level: Optional[str] = None
    preferred_student_profile: Optional[str] = None
    available_capacity: Optional[int] = Field(default=None, ge=0, le=6)
    status: Optional[TopicStatus] = None


def _serialize_topic(t: ProjectTopic) -> dict:
    return {
        "id": t.id,
        "professor_id": t.professor_id,
        "professor_name": t.professor.user.full_name,
        "professor_email": t.professor.user.email,
        "professor_specialization": t.professor.academic_specialization,
        "professor_remaining_capacity": max(
            0, t.professor.maximum_supervision_capacity - t.professor.current_supervision_count
        ),
        "title": t.title,
        "description": t.description,
        "domain": t.domain,
        "required_skills": t.required_skills,
        "required_technologies": t.required_technologies,
        "expected_objectives": t.expected_objectives,
        "difficulty_level": t.difficulty_level,
        "preferred_student_profile": t.preferred_student_profile,
        "available_capacity": t.available_capacity,
        "status": t.status,
        "created_at": t.created_at.isoformat(),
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
    q = db.query(ProjectTopic).options(joinedload(ProjectTopic.professor).joinedload(Professor.user))
    if only_open:
        q = q.filter(ProjectTopic.status == TopicStatus.OPEN.value)
    if domain:
        q = q.filter(ProjectTopic.domain.ilike(f"%{domain.strip()}%"))
    if difficulty:
        q = q.filter(ProjectTopic.difficulty_level == difficulty)
    if professor_id:
        q = q.filter(ProjectTopic.professor_id == professor_id)

    topics = q.order_by(ProjectTopic.created_at.desc()).all()
    if skill:
        sk_lower = skill.lower().strip()
        topics = [
            t
            for t in topics
            if any(sk_lower in s.lower() for s in (t.required_skills + t.required_technologies))
        ]
    return [_serialize_topic(t) for t in topics]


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

    topics = (
        db.query(ProjectTopic)
        .options(joinedload(ProjectTopic.professor).joinedload(Professor.user))
        .filter(ProjectTopic.status == TopicStatus.OPEN.value)
        .all()
    )
    if not topics:
        return {"semantic_backend": semantic_provider.active_backend, "items": []}

    student_skills_norm = {normalize_text(canonicalize_skill(s)) for s in (st.technical_skills or [])}
    student_text = " ".join(
        [
            st.specialization or "",
            st.academic_year or "",
            " ".join(st.technical_skills or []),
            " ".join(st.research_interests or []),
            st.bio or "",
        ]
    ).strip()

    topic_texts = [
        " ".join(
            [
                tp.title,
                tp.description,
                tp.domain,
                " ".join(tp.required_skills or []),
                " ".join(tp.required_technologies or []),
                tp.preferred_student_profile or "",
            ]
        )
        for tp in topics
    ]
    sims, backend_name = semantic_provider.compute_similarities(student_text, topic_texts)

    is_l3 = "licence" in normalize_text(f"{st.academic_year} {st.specialization}")
    spec_norm = normalize_text(st.specialization or "")

    # Map Algerian LMD specialization -> canonical track tag for precise topic-to-track matching
    track_tags: List[str] = []
    if is_l3:
        if "isil" in spec_norm:
            track_tags.extend(["licence3_isil", "isil"])
        else:
            track_tags.extend(["licence3_si", "l3"])
    else:
        if "intelligence artificielle" in spec_norm or "(ia)" in spec_norm:
            track_tags.extend(["master2_ia", "ia"])
        elif "securite" in spec_norm or "cyber" in spec_norm:
            track_tags.extend(["master2_sec", "sec"])
        elif "reseaux" in spec_norm or "rsd" in spec_norm:
            track_tags.extend(["master2_rsd", "rsd"])
        elif "donnees" in spec_norm or "data" in spec_norm:
            track_tags.extend(["master2_ds", "data"])
        elif "genie logiciel" in spec_norm or "(gl)" in spec_norm:
            track_tags.extend(["master2_gl", "gl"])
        elif "systemes d information" in spec_norm or "(si)" in spec_norm:
            track_tags.extend(["master2_si", "si"])

    # Compute IDF across all open topics so rare skills give stronger signal
    import math as _math
    topic_skill_df: dict[str, int] = {}
    for tp in topics:
        seen_tp = {
            normalize_text(canonicalize_skill(s))
            for s in ((tp.required_skills or []) + (tp.required_technologies or []))
        }
        for sk in seen_tp:
            topic_skill_df[sk] = topic_skill_df.get(sk, 0) + 1
    n_topics = max(1, len(topics))

    scored = []
    for tp, sem_sim in zip(topics, sims):
        req_all = list(dict.fromkeys((tp.required_skills or []) + (tp.required_technologies or [])))
        matched_sk: List[str] = []
        missing_sk: List[str] = []
        w_hits = 0.0
        w_tot = 0.0
        for s in req_all:
            sk_norm = normalize_text(canonicalize_skill(s))
            w_idf = _math.log((n_topics + 1.0) / (topic_skill_df.get(sk_norm, 1) + 1.0)) + 1.0
            w_tot += w_idf
            if sk_norm in student_skills_norm:
                matched_sk.append(s)
                w_hits += w_idf
            else:
                missing_sk.append(s)
        skill_ratio = (w_hits / w_tot) if w_tot > 0 else 0.4

        prof_target = normalize_text(tp.preferred_student_profile or "")
        track_matched = any(tag in prof_target for tag in track_tags)
        level_score = 0.65
        if track_matched:
            level_score = 1.0
        elif is_l3 and "licence" in prof_target:
            level_score = 0.9
        elif (not is_l3) and "master" in prof_target:
            level_score = 0.85
        elif is_l3 and "master" in prof_target and "licence" not in prof_target:
            level_score = 0.15
        elif (not is_l3) and "licence" in prof_target and "master" not in prof_target:
            level_score = 0.25

        dom_norm = normalize_text(tp.domain)
        dom_bonus = (
            1.0
            if dom_norm in spec_norm
            or any(tok in dom_norm for tok in spec_norm.split() if len(tok) >= 4)
            else 0.4
        )

        # Availability gentle tie-breaker bonus (only +3% if supervisor has free slots)
        has_slots = tp.professor and tp.professor.availability and (
            tp.professor.current_supervision_count < tp.professor.maximum_supervision_capacity
        )
        combined = 0.38 * skill_ratio + 0.32 * sem_sim + 0.20 * level_score + 0.10 * dom_bonus
        if not has_slots:
            combined *= 0.85

        reasons: List[str] = []
        if track_matched:
            reasons.append(f"Filière exactement alignée ({track_tags[0]})")
        if matched_sk:
            reasons.append(f"Compétences maîtrisées : {', '.join(matched_sk[:4])}")
        if sem_sim >= 0.45:
            reasons.append(f"Forte proximité sémantique ({round(sem_sim * 100)}%)")
        if not reasons:
            reasons.append("Sujet ouvert compatible avec votre niveau académique")

        row = _serialize_topic(tp)
        row["match_score"] = round(min(100.0, combined * 100.0), 1)
        row["matched_skills"] = matched_sk
        row["missing_skills"] = missing_sk
        row["skill_coverage_pct"] = round((len(matched_sk) / len(req_all)) * 100) if req_all else 0
        row["match_reasons"] = reasons
        scored.append(row)

    scored.sort(key=lambda x: (-x["match_score"], -x["professor_remaining_capacity"], x["id"]))
    return {
        "semantic_backend": backend_name,
        "student_specialization": st.specialization,
        "items": scored[:limit],
    }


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
    topic = ProjectTopic(
        professor_id=prof.id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        domain=payload.domain.strip(),
        required_skills=payload.required_skills,
        required_technologies=payload.required_technologies,
        expected_objectives=payload.expected_objectives.strip(),
        difficulty_level=payload.difficulty_level,
        preferred_student_profile=payload.preferred_student_profile.strip(),
        available_capacity=payload.available_capacity,
        status=TopicStatus.OPEN.value,
    )
    db.add(topic)
    db.commit()
    topic = (
        db.query(ProjectTopic)
        .options(joinedload(ProjectTopic.professor).joinedload(Professor.user))
        .filter(ProjectTopic.id == topic.id)
        .first()
    )
    return _serialize_topic(topic)


@router.put("/{topic_id}")
def update_topic(
    topic_id: int,
    payload: TopicUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PROFESSOR, UserRole.ADMIN)),
) -> dict:
    topic = (
        db.query(ProjectTopic)
        .options(joinedload(ProjectTopic.professor).joinedload(Professor.user))
        .filter(ProjectTopic.id == topic_id)
        .first()
    )
    if not topic:
        raise HTTPException(status_code=404, detail="Sujet introuvable.")
    if current_user.role == UserRole.PROFESSOR.value:
        prof = db.query(Professor).filter(Professor.user_id == current_user.id).first()
        if not prof or topic.professor_id != prof.id:
            raise HTTPException(status_code=403, detail="Vous ne pouvez modifier que vos propres sujets.")

    for field_name in [
        "title",
        "description",
        "domain",
        "required_skills",
        "required_technologies",
        "expected_objectives",
        "difficulty_level",
        "preferred_student_profile",
        "available_capacity",
    ]:
        val = getattr(payload, field_name)
        if val is not None:
            setattr(topic, field_name, val)
    if payload.status is not None:
        topic.status = payload.status.value

    db.commit()
    db.refresh(topic)
    return _serialize_topic(topic)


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
