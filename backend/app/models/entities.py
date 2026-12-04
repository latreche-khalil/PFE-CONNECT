"""
Relational SQLAlchemy ORM Models for PFE CONNECT

This module contains all database models for the PFE project management system.

**Models Organization:**
1. Association Tables (Many-to-Many relationships)
2. Taxonomy & Configuration (Skills, Domains, Academic Levels)
3. User & Authentication (User base model)
4. Academic Profiles (Student, Professor, Company)
5. Projects & Topics (Project, ProjectTopic, ProjectTeam)
6. Defense & Jury (DefenseSlot, JuryAssignment, DefenseResult)
7. Administrative (Department, Room, Availability)
8. System (AuditLog, Notifications)

**Note:** This file contains 30+ models (~1000 lines). Models are grouped by domain
with clear section markers for easy navigation.

Future refactoring may split into:
- user_models.py (User, Student, Professor, Company)
- project_models.py (Project, ProjectTopic, ProjectTeam, TeamMember)
- defense_models.py (DefenseSlot, JuryAssignment, DefenseResult)
- academic_models.py (Department, AcademicLevel, Room, AvailabilitySlot)
- taxonomy_models.py (Skill, ResearchInterest, AcademicDomain, AcademicProgram)
"""
from __future__ import annotations

from datetime import date, datetime, time, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Table,
    Text,
    Time,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

JSONB_TYPE = JSON().with_variant(JSONB(), "postgresql")

from app.core.database import Base
from app.domain.enums import (
    InterestStatus,
    JobStatus,
    MilestoneStatus,
    ProjectStatus,
    ProjectType,
    ProjectVisibility,
    RequestStatus,
    SkillCategory,
    TeamCohortPolicy,
    TopicStatus,
    UserRole,
)


def utcnow() -> datetime:
    """Return current UTC datetime."""
    return datetime.now(timezone.utc)


# =============================================================================
# ASSOCIATION TABLES (Many-to-Many Relationships)
# =============================================================================

student_skills = Table(
    "student_skills",
    Base.metadata,
    Column("student_id", ForeignKey("students.id", ondelete="CASCADE"), primary_key=True),
    Column("skill_id", ForeignKey("skills.id", ondelete="CASCADE"), primary_key=True),
)

professor_skills = Table(
    "professor_skills",
    Base.metadata,
    Column("professor_id", ForeignKey("professors.id", ondelete="CASCADE"), primary_key=True),
    Column("skill_id", ForeignKey("skills.id", ondelete="CASCADE"), primary_key=True),
)

project_skills = Table(
    "project_skills",
    Base.metadata,
    Column("project_id", ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True),
    Column("skill_id", ForeignKey("skills.id", ondelete="CASCADE"), primary_key=True),
)

project_topic_skills = Table(
    "project_topic_skills",
    Base.metadata,
    Column("topic_id", ForeignKey("project_topics.id", ondelete="CASCADE"), primary_key=True),
    Column("skill_id", ForeignKey("skills.id", ondelete="CASCADE"), primary_key=True),
)

student_research_interests = Table(
    "student_research_interests",
    Base.metadata,
    Column("student_id", ForeignKey("students.id", ondelete="CASCADE"), primary_key=True),
    Column("research_interest_id", ForeignKey("research_interests.id", ondelete="CASCADE"), primary_key=True),
)

professor_research_interests = Table(
    "professor_research_interests",
    Base.metadata,
    Column("professor_id", ForeignKey("professors.id", ondelete="CASCADE"), primary_key=True),
    Column("research_interest_id", ForeignKey("research_interests.id", ondelete="CASCADE"), primary_key=True),
)

project_research_interests = Table(
    "project_research_interests",
    Base.metadata,
    Column("project_id", ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True),
    Column("research_interest_id", ForeignKey("research_interests.id", ondelete="CASCADE"), primary_key=True),
)

project_topic_research_interests = Table(
    "project_topic_research_interests",
    Base.metadata,
    Column("topic_id", ForeignKey("project_topics.id", ondelete="CASCADE"), primary_key=True),
    Column("research_interest_id", ForeignKey("research_interests.id", ondelete="CASCADE"), primary_key=True),
)

professor_academic_domains = Table(
    "professor_academic_domains",
    Base.metadata,
    Column("professor_id", ForeignKey("professors.id", ondelete="CASCADE"), primary_key=True),
    Column("domain_id", ForeignKey("academic_domains.id", ondelete="CASCADE"), primary_key=True),
)

project_topic_programs = Table(
    "project_topic_programs",
    Base.metadata,
    Column("topic_id", ForeignKey("project_topics.id", ondelete="CASCADE"), primary_key=True),
    Column("program_id", ForeignKey("academic_programs.id", ondelete="CASCADE"), primary_key=True),
)

project_topic_domains = Table(
    "project_topic_domains",
    Base.metadata,
    Column("topic_id", ForeignKey("project_topics.id", ondelete="CASCADE"), primary_key=True),
    Column("domain_id", ForeignKey("academic_domains.id", ondelete="CASCADE"), primary_key=True),
)


# =============================================================================
# TAXONOMY & CONFIGURATION MODELS  
# =============================================================================
# Skills, Research Interests, Academic Domains, Programs, Levels

class AcademicYear(Base):
    """Academic campaign year (e.g., 2026/2027) enabling multi-year history & L3->M2 progression."""

    __tablename__ = "academic_years"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    code: Mapped[str] = mapped_column(String(24), nullable=False, unique=True)
    label: Mapped[str] = mapped_column(String(80), nullable=False)
    start_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    end_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    is_current: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class University(Base):
    __tablename__ = "universities"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(180), nullable=False, unique=True)
    code: Mapped[str] = mapped_column(String(24), nullable=False, unique=True)
    country_system: Mapped[str] = mapped_column(String(60), nullable=False, default="LMD")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    faculties: Mapped[List["Faculty"]] = relationship(back_populates="university", cascade="all, delete-orphan")


class Faculty(Base):
    __tablename__ = "faculties"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    university_id: Mapped[int] = mapped_column(
        ForeignKey("universities.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(180), nullable=False, unique=True)
    code: Mapped[str] = mapped_column(String(24), nullable=False, unique=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    university: Mapped["University"] = relationship(back_populates="faculties")
    departments: Mapped[List["Department"]] = relationship(back_populates="faculty")
    rooms: Mapped[List["Room"]] = relationship(back_populates="faculty")
    defense_slots: Mapped[List["DefenseSlot"]] = relationship(back_populates="faculty")


class Department(Base):
    __tablename__ = "departments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False, unique=True)
    code: Mapped[str] = mapped_column(String(24), nullable=False, unique=True)
    faculty_id: Mapped[int] = mapped_column(
        ForeignKey("faculties.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    # Deprecated denormalized label retained for transition compatibility
    faculty_name: Mapped[str] = mapped_column(String(180), nullable=False, default="")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    faculty: Mapped["Faculty"] = relationship(back_populates="departments")
    academic_levels: Mapped[List["AcademicLevel"]] = relationship(
        back_populates="department", cascade="all, delete-orphan"
    )
    academic_programs: Mapped[List["AcademicProgram"]] = relationship(
        back_populates="department", cascade="all, delete-orphan"
    )
    students: Mapped[List["Student"]] = relationship(back_populates="department")
    professors: Mapped[List["Professor"]] = relationship(back_populates="department")
    projects: Mapped[List["Project"]] = relationship(back_populates="department")
    project_topics: Mapped[List["ProjectTopic"]] = relationship(back_populates="department")
    matching_config: Mapped[Optional["DepartmentMatchingConfig"]] = relationship(
        back_populates="department", uselist=False, cascade="all, delete-orphan"
    )
    academic_rule: Mapped[Optional["DepartmentAcademicRule"]] = relationship(
        back_populates="department", uselist=False, cascade="all, delete-orphan"
    )


class AcademicLevel(Base):
    __tablename__ = "academic_levels"
    __table_args__ = (
        UniqueConstraint("department_id", "code", name="uq_academic_level_dept_code"),
        CheckConstraint("default_evaluators_count >= 1", name="ck_level_eval_count_pos"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    department_id: Mapped[int] = mapped_column(
        ForeignKey("departments.id", ondelete="CASCADE"), nullable=False, index=True
    )
    code: Mapped[str] = mapped_column(String(24), nullable=False)
    label: Mapped[str] = mapped_column(String(80), nullable=False)
    default_evaluators_count: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    department: Mapped["Department"] = relationship(back_populates="academic_levels")
    programs: Mapped[List["AcademicProgram"]] = relationship(back_populates="level", cascade="all, delete-orphan")


class AcademicProgram(Base):
    __tablename__ = "academic_programs"
    __table_args__ = (
        UniqueConstraint("department_id", "code", name="uq_academic_program_dept_code"),
        CheckConstraint("min_team_size >= 1", name="ck_program_min_team_pos"),
        CheckConstraint("max_team_size >= min_team_size", name="ck_program_max_ge_min"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    department_id: Mapped[int] = mapped_column(
        ForeignKey("departments.id", ondelete="CASCADE"), nullable=False, index=True
    )
    level_id: Mapped[int] = mapped_column(
        ForeignKey("academic_levels.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    code: Mapped[str] = mapped_column(String(48), nullable=False)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    min_team_size: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    max_team_size: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    department: Mapped["Department"] = relationship(back_populates="academic_programs")
    level: Mapped["AcademicLevel"] = relationship(back_populates="programs")
    students: Mapped[List["Student"]] = relationship(back_populates="program")
    projects: Mapped[List["Project"]] = relationship(back_populates="program")
    target_topics: Mapped[List["ProjectTopic"]] = relationship(
        secondary=project_topic_programs, back_populates="target_programs"
    )


# ---------------------------------------------------------------------------
# Data-Driven Academic Taxonomies (Shared or Department-Scoped)
# ---------------------------------------------------------------------------


class AcademicDomain(Base):
    __tablename__ = "academic_domains"
    __table_args__ = (
        UniqueConstraint("department_id", "name", name="uq_academic_domain_dept_name"),
        Index(
            "uq_academic_domain_shared_name",
            "name",
            unique=True,
            sqlite_where=text("department_id IS NULL"),
            postgresql_where=text("department_id IS NULL"),
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    department_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("departments.id", ondelete="CASCADE"), nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    slug: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    keywords: Mapped[List[str]] = mapped_column(JSONB_TYPE, default=list, nullable=False)
    subdomain_rules: Mapped[List[Dict[str, Any]]] = mapped_column(JSONB_TYPE, default=list, nullable=False)
    related_domains: Mapped[List[str]] = mapped_column(JSONB_TYPE, default=list, nullable=False)
    is_default: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class ProjectCategory(Base):
    __tablename__ = "project_categories"
    __table_args__ = (
        UniqueConstraint("department_id", "code", name="uq_project_category_dept_code"),
        Index(
            "uq_project_category_shared_code",
            "code",
            unique=True,
            sqlite_where=text("department_id IS NULL"),
            postgresql_where=text("department_id IS NULL"),
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    department_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("departments.id", ondelete="CASCADE"), nullable=True, index=True
    )
    domain_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("academic_domains.id", ondelete="SET NULL"), nullable=True, index=True
    )
    code: Mapped[str] = mapped_column(String(48), nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class Skill(Base):
    __tablename__ = "skills"
    __table_args__ = (
        UniqueConstraint("department_id", "normalized_name", name="uq_skill_dept_norm"),
        Index(
            "uq_skill_shared_norm",
            "normalized_name",
            unique=True,
            sqlite_where=text("department_id IS NULL"),
            postgresql_where=text("department_id IS NULL"),
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    department_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("departments.id", ondelete="CASCADE"), nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    normalized_name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(32), nullable=False, default=SkillCategory.COMPETENCY.value)
    aliases: Mapped[List[str]] = mapped_column(JSONB_TYPE, default=list, nullable=False)
    patterns: Mapped[List[str]] = mapped_column(JSONB_TYPE, default=list, nullable=False)
    related_domains: Mapped[List[str]] = mapped_column(JSONB_TYPE, default=list, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class ResearchInterest(Base):
    __tablename__ = "research_interests"
    __table_args__ = (
        UniqueConstraint("department_id", "normalized_name", name="uq_research_interest_dept_norm"),
        Index(
            "uq_research_interest_shared_norm",
            "normalized_name",
            unique=True,
            sqlite_where=text("department_id IS NULL"),
            postgresql_where=text("department_id IS NULL"),
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    department_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("departments.id", ondelete="CASCADE"), nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(String(140), nullable=False, index=True)
    normalized_name: Mapped[str] = mapped_column(String(140), nullable=False, index=True)
    aliases: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    patterns: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    related_domains: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class ConceptBridge(Base):
    __tablename__ = "concept_bridges"
    __table_args__ = (
        UniqueConstraint("department_id", "source_term", "target_term", name="uq_concept_bridge_terms"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    department_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("departments.id", ondelete="CASCADE"), nullable=True, index=True
    )
    source_term: Mapped[str] = mapped_column(String(100), nullable=False)
    target_term: Mapped[str] = mapped_column(String(100), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


# ---------------------------------------------------------------------------
# Department-Specific Configuration Entities (Data Only, No Executable Code)
# ---------------------------------------------------------------------------


class DepartmentMatchingConfig(Base):
    __tablename__ = "department_matching_configs"
    __table_args__ = (
        CheckConstraint("weight_skills >= 0.0 AND weight_skills <= 1.0", name="ck_dmc_w_skills"),
        CheckConstraint("weight_semantic >= 0.0 AND weight_semantic <= 1.0", name="ck_dmc_w_semantic"),
        CheckConstraint("weight_domain >= 0.0 AND weight_domain <= 1.0", name="ck_dmc_w_domain"),
        CheckConstraint("weight_research >= 0.0 AND weight_research <= 1.0", name="ck_dmc_w_research"),
        CheckConstraint("topic_weight_skills >= 0.0 AND topic_weight_skills <= 1.0", name="ck_dmc_tw_skills"),
        CheckConstraint("topic_weight_semantic >= 0.0 AND topic_weight_semantic <= 1.0", name="ck_dmc_tw_semantic"),
        CheckConstraint("topic_weight_domain >= 0.0 AND topic_weight_domain <= 1.0", name="ck_dmc_tw_domain"),
        CheckConstraint("topic_weight_research >= 0.0 AND topic_weight_research <= 1.0", name="ck_dmc_tw_research"),
        CheckConstraint("cross_department_penalty >= 0.0 AND cross_department_penalty <= 1.0", name="ck_dmc_cross_pen"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    department_id: Mapped[int] = mapped_column(
        ForeignKey("departments.id", ondelete="CASCADE"), nullable=False, unique=True, index=True
    )
    weight_skills: Mapped[float] = mapped_column(Float, nullable=False, default=0.45)
    weight_semantic: Mapped[float] = mapped_column(Float, nullable=False, default=0.25)
    weight_domain: Mapped[float] = mapped_column(Float, nullable=False, default=0.20)
    weight_research: Mapped[float] = mapped_column(Float, nullable=False, default=0.10)
    topic_weight_skills: Mapped[float] = mapped_column(Float, nullable=False, default=0.38)
    topic_weight_semantic: Mapped[float] = mapped_column(Float, nullable=False, default=0.32)
    topic_weight_domain: Mapped[float] = mapped_column(Float, nullable=False, default=0.20)
    topic_weight_research: Mapped[float] = mapped_column(Float, nullable=False, default=0.10)
    allow_cross_department_supervisors: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    cross_department_penalty: Mapped[float] = mapped_column(Float, nullable=False, default=0.15)
    default_domain_name: Mapped[str] = mapped_column(String(120), nullable=False, default="Général")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    department: Mapped["Department"] = relationship(back_populates="matching_config")


class DepartmentAcademicRule(Base):
    __tablename__ = "department_academic_rules"
    __table_args__ = (
        CheckConstraint("min_team_size >= 1", name="ck_dar_min_team"),
        CheckConstraint("max_team_size >= min_team_size", name="ck_dar_max_team"),
        CheckConstraint("default_professor_supervision_capacity >= 0", name="ck_dar_prof_sup_cap"),
        CheckConstraint("default_professor_jury_capacity >= 0", name="ck_dar_prof_jury_cap"),
        CheckConstraint("grading_scale_max > 0.0", name="ck_dar_grade_max"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    department_id: Mapped[int] = mapped_column(
        ForeignKey("departments.id", ondelete="CASCADE"), nullable=False, unique=True, index=True
    )
    academic_year_label: Mapped[str] = mapped_column(String(40), nullable=False, default="2026/2027")
    team_cohort_policy: Mapped[str] = mapped_column(
        String(32), nullable=False, default=TeamCohortPolicy.SAME_PROGRAM.value
    )
    min_team_size: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    max_team_size: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    allow_external_co_supervisor: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    president_eligible_grades: Mapped[List[str]] = mapped_column(JSONB_TYPE, default=lambda: ["Professeur"], nullable=False)
    jury_required_roles: Mapped[List[str]] = mapped_column(
        JSONB_TYPE, default=lambda: ["PRESIDENT", "EXAMINER"], nullable=False
    )
    enforce_department_jury_match: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    default_professor_supervision_capacity: Mapped[int] = mapped_column(Integer, nullable=False, default=4)
    default_professor_jury_capacity: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
    allowed_deliverable_types: Mapped[List[Dict[str, str]]] = mapped_column(JSONB_TYPE, default=list, nullable=False)
    allowed_file_extensions: Mapped[List[str]] = mapped_column(
        JSONB_TYPE, default=lambda: [".pdf", ".docx", ".doc", ".pptx", ".zip", ".txt", ".md"], nullable=False
    )
    grading_scale_max: Mapped[float] = mapped_column(Float, nullable=False, default=20.0)
    mention_thresholds: Mapped[List[Dict[str, Any]]] = mapped_column(JSONB_TYPE, default=list, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    department: Mapped["Department"] = relationship(back_populates="academic_rule")


class ProjectStageTemplate(Base):
    __tablename__ = "project_stage_templates"
    __table_args__ = (
        UniqueConstraint("department_id", "level_id", "order_index", name="uq_stage_tpl_dept_level_order"),
        CheckConstraint("order_index >= 1", name="ck_stage_order_pos"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    department_id: Mapped[int] = mapped_column(
        ForeignKey("departments.id", ondelete="CASCADE"), nullable=False, index=True
    )
    level_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("academic_levels.id", ondelete="CASCADE"), nullable=True, index=True
    )
    order_index: Mapped[int] = mapped_column(Integer, nullable=False)
    code: Mapped[str] = mapped_column(String(48), nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    default_offset_days: Mapped[int] = mapped_column(Integer, nullable=False, default=30)
    is_required: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class EvaluationRubric(Base):
    __tablename__ = "evaluation_rubrics"
    __table_args__ = (
        UniqueConstraint("department_id", "level_id", "name", name="uq_eval_rubric_dept_level_name"),
        CheckConstraint("max_score > 0.0", name="ck_eval_rubric_max_pos"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    department_id: Mapped[int] = mapped_column(
        ForeignKey("departments.id", ondelete="CASCADE"), nullable=False, index=True
    )
    level_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("academic_levels.id", ondelete="CASCADE"), nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    max_score: Mapped[float] = mapped_column(Float, nullable=False, default=20.0)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    criteria: Mapped[List["EvaluationCriterion"]] = relationship(
        back_populates="rubric", cascade="all, delete-orphan", order_by="EvaluationCriterion.order_index"
    )


class EvaluationCriterion(Base):
    __tablename__ = "evaluation_criteria"
    __table_args__ = (
        UniqueConstraint("rubric_id", "code", name="uq_eval_criterion_rubric_code"),
        CheckConstraint("weight >= 0.0 AND weight <= 100.0", name="ck_eval_criterion_weight"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    rubric_id: Mapped[int] = mapped_column(
        ForeignKey("evaluation_rubrics.id", ondelete="CASCADE"), nullable=False, index=True
    )
    code: Mapped[str] = mapped_column(String(60), nullable=False)
    label: Mapped[str] = mapped_column(String(160), nullable=False)
    weight: Mapped[float] = mapped_column(Float, nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=1)

    rubric: Mapped["EvaluationRubric"] = relationship(back_populates="criteria")


class DepartmentCampaignPhase(Base):
    __tablename__ = "department_campaign_phases"
    __table_args__ = (
        UniqueConstraint("department_id", "level_id", "phase_key", name="uq_campaign_dept_level_phase"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    department_id: Mapped[int] = mapped_column(
        ForeignKey("departments.id", ondelete="CASCADE"), nullable=False, index=True
    )
    level_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("academic_levels.id", ondelete="CASCADE"), nullable=True, index=True
    )
    phase_key: Mapped[str] = mapped_column(String(60), nullable=False)
    label: Mapped[str] = mapped_column(String(160), nullable=False)
    start_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    end_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    strict_mode: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=1)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    full_name: Mapped[str] = mapped_column(String(160), nullable=False)
    email: Mapped[str] = mapped_column(String(180), nullable=False, unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(32), nullable=False, default=UserRole.STUDENT.value, index=True)
    department_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("departments.id", ondelete="SET NULL"), nullable=True, index=True
    )
    is_super_admin: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    department: Mapped[Optional["Department"]] = relationship()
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
    __table_args__ = (
        UniqueConstraint("student_number", "department_id", name="uq_students_number_dept"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    student_number: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    department_id: Mapped[int] = mapped_column(ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False, index=True)
    level_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("academic_levels.id", ondelete="SET NULL"), nullable=True, index=True
    )
    program_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("academic_programs.id", ondelete="SET NULL"), nullable=True, index=True
    )
    academic_year: Mapped[str] = mapped_column(String(40), nullable=False, default="")
    specialization: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    technical_skills: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    research_interests: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    profile_visibility: Mapped[str] = mapped_column(
        String(20), nullable=False, default=ProjectVisibility.PRIVATE.value
    )
    bio: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    user: Mapped["User"] = relationship(back_populates="student_profile")
    department: Mapped["Department"] = relationship(back_populates="students")
    level: Mapped[Optional["AcademicLevel"]] = relationship()
    program: Mapped[Optional["AcademicProgram"]] = relationship(back_populates="students")
    projects: Mapped[List["Project"]] = relationship(back_populates="student", cascade="all, delete-orphan")
    skills_rel: Mapped[List["Skill"]] = relationship(secondary=student_skills)
    research_interests_rel: Mapped[List["ResearchInterest"]] = relationship(secondary=student_research_interests)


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
    department_id: Mapped[int] = mapped_column(ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False, index=True)
    academic_grade: Mapped[str] = mapped_column(String(80), nullable=False, default="")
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
    skills_rel: Mapped[List["Skill"]] = relationship(secondary=professor_skills)
    research_interests_rel: Mapped[List["ResearchInterest"]] = relationship(secondary=professor_research_interests)
    domains_rel: Mapped[List["AcademicDomain"]] = relationship(secondary=professor_academic_domains)


class Project(Base):
    __tablename__ = "projects"
    __table_args__ = (
        Index("ix_projects_status_domain", "status", "domain"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    department_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("departments.id", ondelete="RESTRICT"), nullable=True, index=True
    )
    level_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("academic_levels.id", ondelete="SET NULL"), nullable=True, index=True
    )
    program_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("academic_programs.id", ondelete="SET NULL"), nullable=True, index=True
    )
    domain_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("academic_domains.id", ondelete="SET NULL"), nullable=True, index=True
    )
    category_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("project_categories.id", ondelete="SET NULL"), nullable=True, index=True
    )
    academic_year_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("academic_years.id", ondelete="SET NULL"), nullable=True, index=True
    )
    source_topic_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("project_topics.id", ondelete="SET NULL"), nullable=True, index=True
    )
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
    department: Mapped[Optional["Department"]] = relationship(back_populates="projects")
    level: Mapped[Optional["AcademicLevel"]] = relationship()
    program: Mapped[Optional["AcademicProgram"]] = relationship(back_populates="projects")
    domain_rel: Mapped[Optional["AcademicDomain"]] = relationship()
    category: Mapped[Optional["ProjectCategory"]] = relationship()
    supervisor: Mapped[Optional["Professor"]] = relationship(back_populates="supervised_projects")
    skills_rel: Mapped[List["Skill"]] = relationship(secondary=project_skills)
    research_interests_rel: Mapped[List["ResearchInterest"]] = relationship(secondary=project_research_interests)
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
    __table_args__ = (
        CheckConstraint("min_team_size >= 1", name="ck_topic_min_team_pos"),
        CheckConstraint("max_team_size >= min_team_size", name="ck_topic_max_ge_min"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    code: Mapped[Optional[str]] = mapped_column(String(48), nullable=True, index=True)
    professor_id: Mapped[int] = mapped_column(
        ForeignKey("professors.id", ondelete="CASCADE"), nullable=False, index=True
    )
    department_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("departments.id", ondelete="RESTRICT"), nullable=True, index=True
    )
    domain_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("academic_domains.id", ondelete="SET NULL"), nullable=True, index=True
    )
    category_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("project_categories.id", ondelete="SET NULL"), nullable=True, index=True
    )
    level_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("academic_levels.id", ondelete="SET NULL"), nullable=True, index=True
    )
    academic_year_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("academic_years.id", ondelete="SET NULL"), nullable=True, index=True
    )
    title: Mapped[str] = mapped_column(String(220), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    problem_statement: Mapped[str] = mapped_column(Text, nullable=False, default="")
    domain: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    required_skills: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    preferred_skills: Mapped[List[str]] = mapped_column(JSONB_TYPE, default=list, nullable=False)
    required_technologies: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    keywords: Mapped[List[str]] = mapped_column(JSONB_TYPE, default=list, nullable=False)
    expected_objectives: Mapped[str] = mapped_column(Text, nullable=False, default="")
    expected_deliverables: Mapped[List[str]] = mapped_column(JSONB_TYPE, default=list, nullable=False)
    difficulty_level: Mapped[str] = mapped_column(String(40), nullable=False, default="Intermédiaire")
    preferred_student_profile: Mapped[str] = mapped_column(String(240), nullable=False, default="")
    min_team_size: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    max_team_size: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    available_capacity: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default=TopicStatus.OPEN.value, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    professor: Mapped["Professor"] = relationship(back_populates="topics")
    department: Mapped[Optional["Department"]] = relationship(back_populates="project_topics")
    domain_rel: Mapped[Optional["AcademicDomain"]] = relationship()
    domains_rel: Mapped[List["AcademicDomain"]] = relationship(secondary=project_topic_domains)
    category: Mapped[Optional["ProjectCategory"]] = relationship()
    target_programs: Mapped[List["AcademicProgram"]] = relationship(
        secondary=project_topic_programs, back_populates="target_topics"
    )
    skills_rel: Mapped[List["Skill"]] = relationship(secondary=project_topic_skills)
    research_interests_rel: Mapped[List["ResearchInterest"]] = relationship(secondary=project_topic_research_interests)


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
    faculty_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("faculties.id", ondelete="SET NULL"), nullable=True, index=True
    )
    department_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("departments.id", ondelete="SET NULL"), nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    capacity: Mapped[int] = mapped_column(Integer, nullable=False, default=30)
    location: Mapped[str] = mapped_column(String(160), nullable=False, default="")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    faculty: Mapped[Optional["Faculty"]] = relationship(back_populates="rooms")
    department: Mapped[Optional["Department"]] = relationship()


class DefenseSlot(Base):
    __tablename__ = "defense_slots"
    __table_args__ = (
        UniqueConstraint("department_id", "date", "start_time", "end_time", name="uq_defense_slot_dept_datetime"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    faculty_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("faculties.id", ondelete="SET NULL"), nullable=True, index=True
    )
    department_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("departments.id", ondelete="SET NULL"), nullable=True, index=True
    )
    academic_year_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("academic_years.id", ondelete="SET NULL"), nullable=True, index=True
    )
    date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    start_time: Mapped[time] = mapped_column(Time, nullable=False)
    end_time: Mapped[time] = mapped_column(Time, nullable=False)
    label: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)

    faculty: Mapped[Optional["Faculty"]] = relationship(back_populates="defense_slots")
    department: Mapped[Optional["Department"]] = relationship()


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
        UniqueConstraint("professor_id", "defense_slot_id", name="uq_jury_prof_slot"),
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
        CheckConstraint("weighted_score >= 0 AND weighted_score <= 20", name="ck_jury_eval_score_valid"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    professor_id: Mapped[int] = mapped_column(
        ForeignKey("professors.id", ondelete="CASCADE"), nullable=False, index=True
    )
    rubric_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("evaluation_rubrics.id", ondelete="SET NULL"), nullable=True, index=True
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
    __table_args__ = (
        CheckConstraint("final_score >= 0 AND final_score <= 20", name="ck_defense_result_score_valid"),
    )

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
    __table_args__ = (
        Index("ix_notifications_user_unread_created", "user_id", "is_read", "created_at"),
    )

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
    department_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("departments.id", ondelete="SET NULL"), nullable=True, index=True
    )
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


class ProfessorDepartment(Base):
    """Multi-department affiliation table allowing a professor to serve home + associate departments."""

    __tablename__ = "professor_departments"
    __table_args__ = (
        UniqueConstraint("professor_id", "department_id", name="uq_prof_dept_affiliation"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    professor_id: Mapped[int] = mapped_column(
        ForeignKey("professors.id", ondelete="CASCADE"), nullable=False, index=True
    )
    department_id: Mapped[int] = mapped_column(
        ForeignKey("departments.id", ondelete="CASCADE"), nullable=False, index=True
    )
    affiliation_type: Mapped[str] = mapped_column(String(24), nullable=False, default="HOME")  # HOME | ASSOCIATE | EXTERNAL_JURY
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class ProjectTeam(Base):
    """Formal PFE student group (Binôme / Trinôme) with strict one-team-per-student integrity."""

    __tablename__ = "project_teams"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    department_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("departments.id", ondelete="SET NULL"), nullable=True, index=True
    )
    academic_year_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("academic_years.id", ondelete="SET NULL"), nullable=True, index=True
    )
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
    """Stores scoped fallback configurations (matching weights, jury composition, calendars)."""

    __tablename__ = "system_configurations"
    __table_args__ = (
        UniqueConstraint("department_id", "level_id", "key", name="uq_syscfg_dept_level_key"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    department_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("departments.id", ondelete="CASCADE"), nullable=True, index=True
    )
    level_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("academic_levels.id", ondelete="CASCADE"), nullable=True, index=True
    )
    key: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    value: Mapped[Dict[str, Any]] = mapped_column(JSONB_TYPE, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class DepartmentDocument(Base):
    """Institutional department library & academic archive with role-based visibility and versioning."""

    __tablename__ = "department_documents"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    department_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("departments.id", ondelete="CASCADE"), nullable=True, index=True
    )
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

    department: Mapped[Optional["Department"]] = relationship()
    uploaded_by: Mapped[Optional["User"]] = relationship()
