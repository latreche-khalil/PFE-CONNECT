"""Core domain enumerations."""
from __future__ import annotations

from enum import Enum


class UserRole(str, Enum):
    STUDENT = "STUDENT"
    PROFESSOR = "PROFESSOR"
    ADMIN = "ADMIN"


class ProjectStatus(str, Enum):
    DRAFT = "DRAFT"
    SUBMITTED = "SUBMITTED"
    SUPERVISED = "SUPERVISED"
    IN_PROGRESS = "IN_PROGRESS"
    READY_FOR_DEFENSE = "READY_FOR_DEFENSE"
    SCHEDULED = "SCHEDULED"
    DEFENDED = "DEFENDED"
    ARCHIVED = "ARCHIVED"


class ProjectVisibility(str, Enum):
    PRIVATE = "PRIVATE"
    PUBLIC = "PUBLIC"


class ProjectType(str, Enum):
    INDIVIDUAL = "INDIVIDUAL"
    TEAM = "TEAM"


class TopicStatus(str, Enum):
    OPEN = "OPEN"
    FILLED = "FILLED"
    CLOSED = "CLOSED"


class RequestStatus(str, Enum):
    PENDING = "PENDING"
    REVISION_REQUESTED = "REVISION_REQUESTED"
    ACCEPTED = "ACCEPTED"
    REJECTED = "REJECTED"
    CANCELLED = "CANCELLED"


class InterestStatus(str, Enum):
    PENDING = "PENDING"
    ACCEPTED = "ACCEPTED"
    DECLINED = "DECLINED"


class JuryRole(str, Enum):
    PRESIDENT = "PRESIDENT"
    EXAMINER = "EXAMINER"
    RAPPORTEUR = "RAPPORTEUR"
    SUPERVISOR = "SUPERVISOR"


class MilestoneStatus(str, Enum):
    NOT_STARTED = "NOT_STARTED"
    IN_PROGRESS = "IN_PROGRESS"
    SUBMITTED = "SUBMITTED"
    APPROVED = "APPROVED"
    REVISION_REQUESTED = "REVISION_REQUESTED"


class JobStatus(str, Enum):
    QUEUED = "QUEUED"
    RUNNING = "RUNNING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class FeedbackRating(str, Enum):
    RELEVANT = "RELEVANT"
    PARTIALLY_RELEVANT = "PARTIALLY_RELEVANT"
    NOT_RELEVANT = "NOT_RELEVANT"


class SkillCategory(str, Enum):
    COMPETENCY = "COMPETENCY"
    TOOL = "TOOL"
    METHODOLOGY = "METHODOLOGY"
    LANGUAGE = "LANGUAGE"


class TeamCohortPolicy(str, Enum):
    SAME_PROGRAM = "SAME_PROGRAM"
    SAME_LEVEL = "SAME_LEVEL"
    SAME_DEPARTMENT = "SAME_DEPARTMENT"
    CROSS_DEPARTMENT = "CROSS_DEPARTMENT"
