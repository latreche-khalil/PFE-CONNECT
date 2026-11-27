"""Relational SQLAlchemy ORM models for PFE CONNECT."""
from __future__ import annotations

from datetime import date, datetime, time, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    Time,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.domain.enums import (
    InterestStatus,
    JobStatus,
    MilestoneStatus,
    ProjectStatus,
    ProjectType,
    ProjectVisibility,
    RequestStatus,
    TopicStatus,
    UserRole,
)


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Department(Base):
    __tablename__ = "departments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False, unique=True)
    code: Mapped[str] = mapped_column(String(24), nullable=False, unique=True)
    faculty_id: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    faculty_name: Mapped[str] = mapped_column(
        String(180), nullable=False, default="Faculté d'Informatique et des Mathématiques"
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    students: Mapped[List["Student"]] = relationship(back_populates="department")
    professors: Mapped[List["Professor"]] = relationship(back_populates="department")


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    full_name: Mapped[str] = mapped_column(String(160), nullable=False)
    email: Mapped[str] = mapped_column(String(180), nullable=False, unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(32), nullable=False, default=UserRole.STUDENT.value, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    student_profile: Mapped[Optional["Student"]] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    professor_profile: Mapped[Optional["Professor"]] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    notifications: Mapped[List["Notification"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class Student(Base):
    __tablename__ = "students"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    student_number: Mapped[str] = mapped_column(String(40), nullable=False, unique=True, index=True)
    department_id: Mapped[int] = mapped_column(ForeignKey("departments.id"), nullable=False, index=True)
    academic_year: Mapped[str] = mapped_column(String(40), nullable=False, default="Master 2 - 2026/2027")
    specialization: Mapped[str] = mapped_column(String(120), nullable=False, default="Informatique")
    technical_skills: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    research_interests: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    profile_visibility: Mapped[str] = mapped_column(
        String(20), nullable=False, default=ProjectVisibility.PRIVATE.value
    )
    bio: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    user: Mapped["User"] = relationship(back_populates="student_profile")
    department: Mapped["Department"] = relationship(back_populates="students")
    projects: Mapped[List["Project"]] = relationship(back_populates="student", cascade="all, delete-orphan")


class Professor(Base):
    __tablename__ = "professors"
    __table_args__ = (
        CheckConstraint("maximum_supervision_capacity >= 0", name="ck_prof_max_sup_nonneg"),
        CheckConstraint("current_supervision_count >= 0", name="ck_prof_cur_sup_nonneg"),
        CheckConstraint(
            "current_supervision_count <= maximum_supervision_capacity",
            name="ck_prof_cur_le_max_sup",
        ),
        CheckConstraint("maximum_jury_capacity >= 0", name="ck_prof_max_jury_nonneg"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    department_id: Mapped[int] = mapped_column(ForeignKey("departments.id"), nullable=False, index=True)
    academic_grade: Mapped[str] = mapped_column(String(80), nullable=False, default="Maître de Conférences A")
    academic_specialization: Mapped[str] = mapped_column(String(160), nullable=False)
    domains: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    technical_skills: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    programming_languages: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    frameworks: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    research_interests: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    previous_experience: Mapped[str] = mapped_column(Text, nullable=False, default="")
    supervision_history: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    maximum_supervision_capacity: Mapped[int] = mapped_column(Integer, nullable=False, default=4)
    maximum_jury_capacity: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
    current_supervision_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    availability: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    is_jury_eligible: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    user: Mapped["User"] = relationship(back_populates="professor_profile")
    department: Mapped["Department"] = relationship(back_populates="professors")
    supervised_projects: Mapped[List["Project"]] = relationship(back_populates="supervisor")
    topics: Mapped[List["ProjectTopic"]] = relationship(back_populates="professor", cascade="all, delete-orphan")
    supervision_requests: Mapped[List["SupervisionRequest"]] = relationship(back_populates="professor")
    availability_slots: Mapped[List["AvailabilitySlot"]] = relationship(
        back_populates="professor", cascade="all, delete-orphan"
    )
    jury_assignments: Mapped[List["JuryAssignment"]] = relationship(back_populates="professor")


class Project(Base):
    __tablename__ = "projects"
    __table_args__ = (
        Index("ix_projects_status_domain", "status", "domain"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(220), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    domain: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    subdomain: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    extracted_skills: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    preferred_technologies: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    research_interests: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    project_type: Mapped[str] = mapped_column(String(20), nullable=False, default=ProjectType.INDIVIDUAL.value)
    team_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("project_teams.id", ondelete="SET NULL"), nullable=True, index=True
    )
    team_member_names: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default=ProjectStatus.SUBMITTED.value, index=True)
    visibility: Mapped[str] = mapped_column(String(20), nullable=False, default=ProjectVisibility.PRIVATE.value)
    supervisor_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("professors.id", ondelete="SET NULL"), nullable=True, index=True
    )
    defense_eligible: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    student: Mapped["Student"] = relationship(back_populates="projects")
    supervisor: Mapped[Optional["Professor"]] = relationship(back_populates="supervised_projects")
    supervision_requests: Mapped[List["SupervisionRequest"]] = relationship(
        back_populates="project", cascade="all, delete-orphan"
    )
    professor_interests: Mapped[List["ProfessorInterest"]] = relationship(
        back_populates="project", cascade="all, delete-orphan"
    )
    milestones: Mapped[List["ProjectMilestone"]] = relationship(
        back_populates="project", cascade="all, delete-orphan"
    )
    jury_assignments: Mapped[List["JuryAssignment"]] = relationship(
        back_populates="project", cascade="all, delete-orphan"
    )
    conflict_restrictions: Mapped[List["ConflictRestriction"]] = relationship(
        back_populates="project", cascade="all, delete-orphan"
    )


class ProjectTopic(Base):
    __tablename__ = "project_topics"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    professor_id: Mapped[int] = mapped_column(
        ForeignKey("professors.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(220), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    domain: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    required_skills: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    required_technologies: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    expected_objectives: Mapped[str] = mapped_column(Text, nullable=False, default="")
    difficulty_level: Mapped[str] = mapped_column(String(40), nullable=False, default="Intermédiaire")
    preferred_student_profile: Mapped[str] = mapped_column(String(240), nullable=False, default="")
    available_capacity: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default=TopicStatus.OPEN.value, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    professor: Mapped["Professor"] = relationship(back_populates="topics")


class SupervisionRequest(Base):
    __tablename__ = "supervision_requests"
    __table_args__ = (
        Index("ix_sup_req_project_prof_status", "project_id", "professor_id", "status"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    professor_id: Mapped[int] = mapped_column(
        ForeignKey("professors.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(String(24), nullable=False, default=RequestStatus.PENDING.value, index=True)
    message: Mapped[str] = mapped_column(Text, nullable=False, default="")
    professor_response_note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    compatibility_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    response_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    project: Mapped["Project"] = relationship(back_populates="supervision_requests")
    professor: Mapped["Professor"] = relationship(back_populates="supervision_requests")


class ProfessorInterest(Base):
    """Bidirectional discovery: professor expresses interest in an opt-in public student project."""

    __tablename__ = "professor_interests"
    __table_args__ = (
        UniqueConstraint("project_id", "professor_id", name="uq_prof_interest_project_prof"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    professor_id: Mapped[int] = mapped_column(
        ForeignKey("professors.id", ondelete="CASCADE"), nullable=False, index=True
    )
    message: Mapped[str] = mapped_column(Text, nullable=False, default="")
    status: Mapped[str] = mapped_column(String(24), nullable=False, default=InterestStatus.PENDING.value)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    responded_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    project: Mapped["Project"] = relationship(back_populates="professor_interests")
    professor: Mapped["Professor"] = relationship()


class Room(Base):
    __tablename__ = "rooms"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    capacity: Mapped[int] = mapped_column(Integer, nullable=False, default=30)
    location: Mapped[str] = mapped_column(String(160), nullable=False, default="Bloc Informatique")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class DefenseSlot(Base):
    __tablename__ = "defense_slots"
    __table_args__ = (
        UniqueConstraint("date", "start_time", "end_time", name="uq_defense_slot_datetime"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    start_time: Mapped[time] = mapped_column(Time, nullable=False)
    end_time: Mapped[time] = mapped_column(Time, nullable=False)
    label: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)


class AvailabilitySlot(Base):
    __tablename__ = "availability_slots"
    __table_args__ = (
        UniqueConstraint("professor_id", "date", "start_time", "end_time", name="uq_prof_avail_slot"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    professor_id: Mapped[int] = mapped_column(
        ForeignKey("professors.id", ondelete="CASCADE"), nullable=False, index=True
    )
    date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    start_time: Mapped[time] = mapped_column(Time, nullable=False)
    end_time: Mapped[time] = mapped_column(Time, nullable=False)
    is_available: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    professor: Mapped["Professor"] = relationship(back_populates="availability_slots")


class ConflictRestriction(Base):
    __tablename__ = "conflict_restrictions"
    __table_args__ = (
        UniqueConstraint("project_id", "professor_id", name="uq_conflict_project_prof"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    professor_id: Mapped[int] = mapped_column(
        ForeignKey("professors.id", ondelete="CASCADE"), nullable=False, index=True
    )
    reason: Mapped[str] = mapped_column(String(240), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    project: Mapped["Project"] = relationship(back_populates="conflict_restrictions")
    professor: Mapped["Professor"] = relationship()


class JuryAssignment(Base):
    __tablename__ = "jury_assignments"
    __table_args__ = (
        UniqueConstraint("project_id", "professor_id", name="uq_jury_project_professor"),
        UniqueConstraint("project_id", "role", name="uq_jury_project_role"),
        Index("ix_jury_slot_room", "defense_slot_id", "room_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    professor_id: Mapped[int] = mapped_column(
        ForeignKey("professors.id", ondelete="CASCADE"), nullable=False, index=True
    )
    role: Mapped[str] = mapped_column(String(32), nullable=False)
    room_id: Mapped[int] = mapped_column(ForeignKey("rooms.id", ondelete="RESTRICT"), nullable=False, index=True)
    defense_slot_id: Mapped[int] = mapped_column(
        ForeignKey("defense_slots.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    compatibility_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    explanation: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    optimization_job_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("optimization_jobs.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    project: Mapped["Project"] = relationship(back_populates="jury_assignments")
    professor: Mapped["Professor"] = relationship(back_populates="jury_assignments")
    room: Mapped["Room"] = relationship()
    defense_slot: Mapped["DefenseSlot"] = relationship()


class ProjectMilestone(Base):
    __tablename__ = "project_milestones"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    due_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default=MilestoneStatus.NOT_STARTED.value)
    progress_pct: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    deliverable_link: Mapped[Optional[str]] = mapped_column(String(300), nullable=True)
    student_note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    professor_feedback: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    submitted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    reviewed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    project: Mapped["Project"] = relationship(back_populates="milestones")


class JuryEvaluation(Base):
    """Per-jury-member rubric grading (AI never decides grades; jury members enter scores)."""

    __tablename__ = "jury_evaluations"
    __table_args__ = (
        UniqueConstraint("project_id", "professor_id", name="uq_jury_eval_project_prof"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    professor_id: Mapped[int] = mapped_column(
        ForeignKey("professors.id", ondelete="CASCADE"), nullable=False, index=True
    )
    jury_role: Mapped[str] = mapped_column(String(32), nullable=False)
    criteria_scores: Mapped[Dict[str, float]] = mapped_column(JSON, default=dict, nullable=False)
    weighted_score: Mapped[float] = mapped_column(Float, nullable=False)
    comments: Mapped[str] = mapped_column(Text, nullable=False, default="")
    submitted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    project: Mapped["Project"] = relationship()
    professor: Mapped["Professor"] = relationship()


class DefenseResult(Base):
    """Official computed PFE defense result with Head-of-Department / Admin approval."""

    __tablename__ = "defense_results"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    project_id: Mapped[int] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, unique=True, index=True
    )
    final_score: Mapped[float] = mapped_column(Float, nullable=False)
    mention: Mapped[str] = mapped_column(String(40), nullable=False)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="DRAFT")  # DRAFT | APPROVED
    organized_feedback: Mapped[List[Dict[str, str]]] = mapped_column(JSON, default=list, nullable=False)
    approved_by_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    approved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    project: Mapped["Project"] = relationship()


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    user: Mapped["User"] = relationship(back_populates="notifications")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    action: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    entity_type: Mapped[str] = mapped_column(String(80), nullable=False)
    entity_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    details: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    previous_hash: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    entry_hash: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class OptimizationJob(Base):
    __tablename__ = "optimization_jobs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    job_type: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default=JobStatus.QUEUED.value, index=True)
    triggered_by_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    input_reference: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    output_reference: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    execution_time: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)


class RecommendationFeedback(Base):
    """Stores explicit relevance feedback for offline recommendation evaluation and calibration."""

    __tablename__ = "recommendation_feedback"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    professor_id: Mapped[int] = mapped_column(
        ForeignKey("professors.id", ondelete="CASCADE"), nullable=False, index=True
    )
    rating: Mapped[str] = mapped_column(String(32), nullable=False)
    comment: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    displayed_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class EmbeddingCache(Base):
    """Persistent cache for professor and project text embeddings (pgvector-ready design)."""

    __tablename__ = "embedding_cache"
    __table_args__ = (
        UniqueConstraint("entity_type", "entity_id", "model_name", name="uq_embedding_entity_model"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    entity_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    entity_id: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    model_name: Mapped[str] = mapped_column(String(160), nullable=False)
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    vector: Mapped[List[float]] = mapped_column(JSON, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class ProjectTeam(Base):
    """Formal PFE student group (Binôme / Trinôme) with strict one-team-per-student integrity."""

    __tablename__ = "project_teams"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    leader_student_id: Mapped[int] = mapped_column(
        ForeignKey("students.id", ondelete="CASCADE"), nullable=False, unique=True, index=True
    )
    max_size: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    members: Mapped[List["TeamMember"]] = relationship(back_populates="team", cascade="all, delete-orphan")
    invitations: Mapped[List["TeamInvitation"]] = relationship(back_populates="team", cascade="all, delete-orphan")


class TeamMember(Base):
    """Unique student_id guarantees a student can NEVER belong to two groups simultaneously."""

    __tablename__ = "team_members"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    team_id: Mapped[int] = mapped_column(
        ForeignKey("project_teams.id", ondelete="CASCADE"), nullable=False, index=True
    )
    student_id: Mapped[int] = mapped_column(
        ForeignKey("students.id", ondelete="CASCADE"), nullable=False, unique=True, index=True
    )
    role: Mapped[str] = mapped_column(String(20), nullable=False, default="MEMBER")  # LEADER | MEMBER
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    team: Mapped["ProjectTeam"] = relationship(back_populates="members")
    student: Mapped["Student"] = relationship()


class TeamInvitation(Base):
    """Peer invitation workflow between registered students."""

    __tablename__ = "team_invitations"
    __table_args__ = (
        Index("ix_team_inv_invited_status", "invited_student_id", "status"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    team_id: Mapped[int] = mapped_column(
        ForeignKey("project_teams.id", ondelete="CASCADE"), nullable=False, index=True
    )
    inviter_student_id: Mapped[int] = mapped_column(
        ForeignKey("students.id", ondelete="CASCADE"), nullable=False
    )
    invited_student_id: Mapped[int] = mapped_column(
        ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True
    )
    message: Mapped[str] = mapped_column(Text, nullable=False, default="")
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="PENDING")  # PENDING | ACCEPTED | DECLINED | CANCELLED
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    responded_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    team: Mapped["ProjectTeam"] = relationship(back_populates="invitations")
    inviter: Mapped["Student"] = relationship(foreign_keys=[inviter_student_id])
    invited: Mapped["Student"] = relationship(foreign_keys=[invited_student_id])


class ProjectDocument(Base):
    """Versioned PFE deliverable (Proposal, Requirements, Design, Interim/Final Report)."""

    __tablename__ = "project_documents"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    project_id: Mapped[int] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    uploaded_by_user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    doc_type: Mapped[str] = mapped_column(
        String(40), nullable=False, default="PROPOSAL"
    )  # PROPOSAL | REQUIREMENTS | DESIGN | INTERIM_REPORT | FINAL_REPORT | CODE_REPO
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    version_number: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    file_url: Mapped[str] = mapped_column(String(400), nullable=False)
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    status: Mapped[str] = mapped_column(
        String(24), nullable=False, default="SUBMITTED"
    )  # SUBMITTED | APPROVED | REVISION_REQUESTED
    supervisor_feedback: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    reviewed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    project: Mapped["Project"] = relationship()
    uploaded_by: Mapped["User"] = relationship()


class ProjectTask(Base):
    """Lightweight task tracker inside the unified Project Workspace."""

    __tablename__ = "project_tasks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    project_id: Mapped[int] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    assignee_name: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="TODO"
    )  # TODO | IN_PROGRESS | DONE
    due_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    project: Mapped["Project"] = relationship()


class ProjectComment(Base):
    """Shared discussion and supervision feedback log inside the unified Project Workspace."""

    __tablename__ = "project_comments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    project_id: Mapped[int] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    author_user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    author_role_label: Mapped[str] = mapped_column(String(40), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    project: Mapped["Project"] = relationship()
    author: Mapped["User"] = relationship()


class SystemConfiguration(Base):
    """Stores configurable matching weights and jury composition rules."""

    __tablename__ = "system_configurations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    key: Mapped[str] = mapped_column(String(80), nullable=False, unique=True, index=True)
    value: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class DepartmentDocument(Base):
    """Institutional department library & academic archive with role-based visibility and versioning."""

    __tablename__ = "department_documents"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(220), nullable=False)
    category: Mapped[str] = mapped_column(
        String(40), nullable=False, index=True, default="ACADEMIC_GUIDE"
    )  # ACADEMIC_GUIDE | TEMPLATE | REGULATION | DEFENSE_DOC | EVALUATION_FORM | ARCHIVE
    academic_year: Mapped[str] = mapped_column(String(24), nullable=False, default="2026/2027", index=True)
    visibility: Mapped[str] = mapped_column(
        String(32), nullable=False, default="ALL_USERS", index=True
    )  # ALL_USERS | PROFESSORS_ONLY | ADMIN_ONLY
    version_number: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    file_name: Mapped[str] = mapped_column(String(240), nullable=False)
    stored_path: Mapped[str] = mapped_column(String(400), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    mime_type: Mapped[str] = mapped_column(String(120), nullable=False, default="application/octet-stream")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    uploaded_by_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    uploaded_by_name: Mapped[str] = mapped_column(String(140), nullable=False, default="Administration")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    uploaded_by: Mapped[Optional["User"]] = relationship()
