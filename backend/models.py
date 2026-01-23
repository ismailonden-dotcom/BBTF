"""
İstanbul Üniversitesi BBTF - Database Models
Complete SQLAlchemy models with self-referencing tasks and vector embeddings
"""

from sqlalchemy import (
    Column, Integer, String, Text, Boolean, DateTime, Date,
    ForeignKey, DECIMAL, JSON, ARRAY, Enum as SQLEnum
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from pgvector.sqlalchemy import Vector
from database import Base
from datetime import datetime
import enum


# ============== ENUMS ==============

class RoleHierarchy(enum.Enum):
    DEKAN = 1
    DEKAN_YRD = 2
    BOLUM_BASKANI = 3
    BOLUM_BSK_YRD = 4
    BAS_ASISTAN = 5
    PERSONEL = 6


class TaskStatus(enum.Enum):
    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    CANCELLED = "cancelled"
    DELEGATED = "delegated"


class TaskPriority(enum.Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    URGENT = "urgent"


class MeetingStatus(enum.Enum):
    SCHEDULED = "scheduled"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class DocumentStatus(enum.Enum):
    DRAFT = "draft"
    PENDING_APPROVAL = "pending_approval"
    APPROVED = "approved"
    REJECTED = "rejected"
    PUBLISHED = "published"


# ============== MODELS ==============

class Role(Base):
    """User roles with hierarchical access levels"""
    __tablename__ = "roles"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False)
    hierarchy_level = Column(Integer, nullable=False)  # 1=Dekan (highest), 5=Personel (lowest)
    permissions = Column(JSON)  # {"workload": ["read", "write"], "meetings": ["read"]}
    description = Column(Text)
    created_at = Column(DateTime, default=func.now())
    
    # Relationships
    # users = relationship("User", back_populates="role")


class Department(Base):
    """Academic departments"""
    __tablename__ = "departments"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    code = Column(String(20), unique=True)
    head_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=func.now())
    
    # Relationships
    # users = relationship("User", back_populates="department", foreign_keys="User.department_id")
    # meetings = relationship("Meeting", back_populates="department")

    
class User(Base):
    """Users - Academic and Administrative staff"""
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    title = Column(String(100))
    
    role_id = Column(Integer, ForeignKey("roles.id"))
    secondary_role_ids = Column(JSON, default=list)  # List of additional role IDs [3, 4]
    department_id = Column(Integer, ForeignKey("departments.id"))
    
    administrative_duties = Column(JSON)  # List of duties e.g. ["Komisyon Başkanı"]
    
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=func.now())
    
    # Relationships
    # role = relationship("Role", back_populates="users")
    # department = relationship("Department", back_populates="users", foreign_keys=[department_id])
    # workloads = relationship("Workload", back_populates="user", foreign_keys="Workload.user_id")
    # assigned_tasks = relationship("Task", back_populates="assignee", foreign_keys="Task.assigned_to")
    # created_tasks = relationship("Task", back_populates="creator", foreign_keys="Task.assigned_by")
    # created_meetings = relationship("Meeting", back_populates="creator")


class WeightFactor(Base):
    """Weight factors for workload calculation"""
    __tablename__ = "weight_factors"
    
    id = Column(Integer, primary_key=True, index=True)
    task_type = Column(String(100), nullable=False, unique=True)
    weight = Column(DECIMAL(4, 2), nullable=False)  # e.g., 1.5, 2.0
    description = Column(Text)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=func.now())
    
    # Relationships
    # workloads = relationship("Workload", back_populates="weight_factor")


class Workload(Base):
    """Workload management with effort calculation"""
    __tablename__ = "workloads"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    task_name = Column(String(200), nullable=False)
    task_type = Column(String(100))
    weight_factor_id = Column(Integer, ForeignKey("weight_factors.id"))
    
    # Granular calculation columns
    frequency = Column(Integer, default=1)   # Haftalık Sıklık
    duration = Column(DECIMAL(5, 2), default=0.0) # Görev Süresi (Saat)
    difficulty = Column(Integer, default=1)  # Zorluk (1-5)
    
    weekly_hours = Column(DECIMAL(5, 2), nullable=False) # Total hours (Freq * Duration) or just entered
    # calculated_effort removed - not in Supabase schema
    
    semester = Column(String(20))  # "2024-2025-Güz"
    academic_year = Column(String(20))  # "2024-2025"
    
    created_by = Column(Integer, ForeignKey("users.id"))
    notes = Column(Text)
    
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())
    
    # Relationships
    # user = relationship("User", back_populates="workloads", foreign_keys=[user_id])
    # weight_factor = relationship("WeightFactor", back_populates="workloads")
    # assigner = relationship("User", foreign_keys=[created_by])


class Meeting(Base):
    """Meeting management"""
    __tablename__ = "meetings"
    
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    meeting_type = Column(String(100))  # Yönetim Kurulu, Fakülte Kurulu, Komisyon
    
    meeting_date = Column(DateTime(timezone=True), nullable=False)
    end_time = Column(DateTime)
    location = Column(String(255))
    agenda = Column(Text)
    # minutes_text = Column(Text)
    # minutes_file_path = Column(String(500))
    
    # status = Column(String(50), default=MeetingStatus.SCHEDULED.value)
    # department_id = Column(Integer, ForeignKey("departments.id"))
    # created_by = Column(Integer, ForeignKey("users.id"))
    
    # created_at = Column(DateTime, default=func.now())
    # updated_at = Column(DateTime, default=func.now(), onupdate=func.now())
    
    # Relationships
    # department = relationship("Department", back_populates="meetings")
    # creator = relationship("User", back_populates="created_meetings")
    # decisions = relationship("MeetingDecision", back_populates="meeting")
    # embeddings = relationship("MeetingEmbedding", back_populates="meeting")




class MeetingDecision(Base):
    """Decisions extracted from meetings"""
    __tablename__ = "meeting_decisions"
    
    id = Column(Integer, primary_key=True, index=True)
    meeting_id = Column(Integer, ForeignKey("meetings.id"), nullable=False)
    
    decision_number = Column(Integer)
    decision_text = Column(Text, nullable=False)
    assigned_to = Column(Integer, ForeignKey("users.id"))
    due_date = Column(Date)
    
    status = Column(String(50), default="pending")
    
    created_at = Column(DateTime, default=func.now())
    
    # Relationships
    # meeting = relationship("Meeting", back_populates="decisions")
    # tasks = relationship("Task", back_populates="source_decision")
    # official_documents = relationship("OfficialDocument", back_populates="source_decision")


class MeetingEmbedding(Base):
    """Vector embeddings for semantic search (Corporate Memory)"""
    __tablename__ = "meeting_embeddings"
    
    id = Column(Integer, primary_key=True, index=True)
    meeting_id = Column(Integer, ForeignKey("meetings.id"), nullable=False)
    
    content_chunk = Column(Text, nullable=False)
    chunk_index = Column(Integer, default=0)
    embedding = Column(Vector(768))  # Gemini embedding dimension
    
    created_at = Column(DateTime, default=func.now())
    
    # Relationships
    # meeting = relationship("Meeting", back_populates="embeddings")


class Task(Base):
    """Tasks with self-referencing for delegation (subtasks)"""
    __tablename__ = "tasks"
    
    id = Column(Integer, primary_key=True, index=True)
    
    # Self-referencing for subtasks
    parent_task_id = Column(Integer, ForeignKey("tasks.id"), nullable=True)
    
    title = Column(String(300), nullable=False)
    description = Column(Text)
    
    assigned_to = Column(Integer, ForeignKey("users.id"))
    assigned_by = Column(Integer, ForeignKey("users.id"))
    # delegated_from removed - not in Supabase schema
    
    # Source tracking
    source_type = Column(String(50))  # 'meeting', 'manual', 'ai_extracted'
    source_decision_id = Column(Integer, ForeignKey("meeting_decisions.id"))
    
    priority = Column(String(20), default=TaskPriority.MEDIUM.value)
    status = Column(String(50), default=TaskStatus.PENDING.value)
    
    due_date = Column(Date)
    completed_at = Column(DateTime)
    progress = Column(Integer, default=0)  # 0-100
    
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())
    
    # Relationships
    # parent_task = relationship("Task", remote_side=[id], backref="subtasks")
    # assignee = relationship("User", back_populates="assigned_tasks", foreign_keys=[assigned_to])
    # creator = relationship("User", back_populates="created_tasks", foreign_keys=[assigned_by])
    # delegator removed
    # source_decision = relationship("MeetingDecision", back_populates="tasks")


class OfficialDocument(Base):
    """Official documents generated from decisions (EBYS format)"""
    __tablename__ = "official_documents"
    
    id = Column(Integer, primary_key=True, index=True)
    
    document_number = Column(String(100))  # EBYS sayı
    document_date = Column(Date)
    
    subject = Column(String(500), nullable=False)
    content = Column(Text, nullable=False)
    
    source_decision_id = Column(Integer, ForeignKey("meeting_decisions.id"))
    template_type = Column(String(100))  # Üst Yazı, Karar, Duyuru
    
    created_by = Column(Integer, ForeignKey("users.id"))
    approved_by = Column(Integer, ForeignKey("users.id"))
    
    status = Column(String(50), default=DocumentStatus.DRAFT.value)
    file_path = Column(String(500))
    
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())
    
    # Relationships
    # source_decision = relationship("MeetingDecision", back_populates="official_documents")
    # creator = relationship("User", foreign_keys=[created_by])
    # approver = relationship("User", foreign_keys=[approved_by])


class CalendarEvent(Base):
    """Calendar events with external sync support"""
    __tablename__ = "calendar_events"
    
    id = Column(Integer, primary_key=True, index=True)
    
    title = Column(String(300), nullable=False)
    description = Column(Text)
    event_type = Column(String(100))  # meeting, task_deadline, personal
    
    start_time = Column(DateTime, nullable=False)
    end_time = Column(DateTime)
    all_day = Column(Boolean, default=False)
    location = Column(String(200))
    
    user_id = Column(Integer, ForeignKey("users.id"))
    department_id = Column(Integer, ForeignKey("departments.id"))
    
    # Links to other entities
    meeting_id = Column(Integer, ForeignKey("meetings.id"))
    task_id = Column(Integer, ForeignKey("tasks.id"))
    
    # Recurrence
    is_recurring = Column(Boolean, default=False)
    recurrence_rule = Column(String(200))  # iCal RRULE format
    
    # External sync
    external_id = Column(String(255))  # Google/Outlook event ID
    external_source = Column(String(50))  # google, outlook
    
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())


class AuditLog(Base):
    """Audit logging for compliance"""
    __tablename__ = "audit_logs"
    
    id = Column(Integer, primary_key=True, index=True)
    
    user_id = Column(Integer, ForeignKey("users.id"))
    action = Column(String(100), nullable=False)  # CREATE, UPDATE, DELETE, READ
    
    table_name = Column(String(100))
    record_id = Column(Integer)
    
    old_values = Column(JSON)
    new_values = Column(JSON)
    
    ip_address = Column(String(50))
    user_agent = Column(String(500))
    
    created_at = Column(DateTime, default=func.now())


class MeetingParticipant(Base):
    """Participants invited to a meeting"""
    __tablename__ = "meeting_participants"
    
    id = Column(Integer, primary_key=True, index=True)
    meeting_id = Column(Integer, ForeignKey("meetings.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    status = Column(String(50), default="pending")  # pending, accepted, rejected
    response_note = Column(Text)
    
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())


class Announcement(Base):
    """Announcements from Deans and Department Heads"""
    __tablename__ = "announcements"
    
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    content = Column(Text, nullable=False)
    
    # Scope: 'faculty' (everyone) or 'department' (specific dept)
    scope = Column(String(50), default="faculty")
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True)
    
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    is_active = Column(Boolean, default=True)
    priority = Column(String(20), default="normal")  # normal, important, urgent
    
    expires_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())
