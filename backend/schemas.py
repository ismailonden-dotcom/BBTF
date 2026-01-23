"""
İstanbul Üniversitesi BBTF - Pydantic Schemas
Request/Response models for API endpoints
"""

from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List, Any
from datetime import datetime, date
from enum import Enum


# ============== ENUMS ==============

class RoleHierarchyEnum(str, Enum):
    DEKAN = "dekan"
    DEKAN_YRD = "dekan_yrd"
    BOLUM_BASKANI = "bolum_baskani"
    BOLUM_BSK_YRD = "bolum_bsk_yrd"
    PERSONEL = "personel"


class TaskStatusEnum(str, Enum):
    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    CANCELLED = "cancelled"
    DELEGATED = "delegated"


class TaskPriorityEnum(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    URGENT = "urgent"


class MeetingStatusEnum(str, Enum):
    SCHEDULED = "scheduled"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class DocumentStatusEnum(str, Enum):
    DRAFT = "draft"
    PENDING_APPROVAL = "pending_approval"
    APPROVED = "approved"
    REJECTED = "rejected"
    PUBLISHED = "published"


# ============== AUTH SCHEMAS ==============

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class TokenData(BaseModel):
    user_id: Optional[int] = None
    email: Optional[str] = None
    role: Optional[str] = None
    department_id: Optional[int] = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=8)


# ============== USER SCHEMAS ==============

class UserBase(BaseModel):
    email: EmailStr
    full_name: str
    title: Optional[str] = None
    role_id: Optional[int] = None
    department_id: Optional[int] = None
    dynamic_roles: Optional[List[str]] = []
    secondary_role_ids: Optional[List[int]] = []  # List of additional role IDs

class UserCreate(UserBase):
    password: str = Field(..., min_length=8)

class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    title: Optional[str] = None
    role_id: Optional[int] = None
    department_id: Optional[int] = None
    dynamic_roles: Optional[List[str]] = None
    secondary_role_ids: Optional[List[int]] = None
    administrative_duties: Optional[List[str]] = None
    is_active: Optional[bool] = None

class UserResponse(UserBase):
    id: int
    is_active: bool
    last_login: Optional[datetime] = None
    created_at: Optional[datetime] = None
    role_name: Optional[str] = None
    department_name: Optional[str] = None
    administrative_duties: Optional[List[str]] = None
    secondary_role_ids: Optional[List[int]] = []
    
    class Config:
        from_attributes = True


class UserListResponse(BaseModel):
    users: List[UserResponse]
    total: int
    page: int
    page_size: int


# ============== ROLE SCHEMAS ==============

class RoleBase(BaseModel):
    name: str
    hierarchy_level: int
    permissions: Optional[Any] = None
    description: Optional[str] = None


class RoleCreate(RoleBase):
    pass


class RoleResponse(RoleBase):
    id: int
    created_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True


# ============== DEPARTMENT SCHEMAS ==============

class DepartmentBase(BaseModel):
    name: str
    code: Optional[str] = None


class DepartmentCreate(DepartmentBase):
    head_id: Optional[int] = None


class DepartmentResponse(DepartmentBase):
    id: int
    head_id: Optional[int] = None
    head_name: Optional[str] = None
    user_count: Optional[int] = None
    created_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True


# ============== WEIGHT FACTOR SCHEMAS ==============

class WeightFactorBase(BaseModel):
    task_type: str
    weight: float = Field(..., ge=0.1, le=10.0)
    description: Optional[str] = None


class WeightFactorCreate(WeightFactorBase):
    pass


class WeightFactorResponse(WeightFactorBase):
    id: int
    is_active: bool
    created_at: datetime
    
    class Config:
        from_attributes = True


# ============== WORKLOAD SCHEMAS ==============

class WorkloadBase(BaseModel):
    task_name: str
    task_type: Optional[str] = None
    weight_factor_id: Optional[int] = None
    frequency: Optional[int] = 1
    duration: Optional[float] = 0.0
    difficulty: Optional[int] = 1
    weekly_hours: Optional[float] = None  # Calculated: frequency * duration
    semester: Optional[str] = None
    academic_year: Optional[str] = None
    notes: Optional[str] = None


class WorkloadCreate(WorkloadBase):
    user_id: int
    # task_name required in Base


class WorkloadUpdate(BaseModel):
    task_name: Optional[str] = None
    task_type: Optional[str] = None
    weight_factor_id: Optional[int] = None
    frequency: Optional[int] = None
    duration: Optional[float] = None
    difficulty: Optional[int] = None
    weekly_hours: Optional[float] = None
    semester: Optional[str] = None
    academic_year: Optional[str] = None
    notes: Optional[str] = None


class WorkloadResponse(WorkloadBase):
    id: int
    user_id: int
    calculated_effort: Optional[float] = None
    assigned_by: Optional[int] = None
    user_name: Optional[str] = None
    assigner_name: Optional[str] = None
    weight_factor_value: Optional[float] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True


class WorkloadSummary(BaseModel):
    user_id: int
    user_name: str
    total_hours: float
    total_effort: float
    task_count: int
    workloads: List[WorkloadResponse]


class DepartmentWorkloadReport(BaseModel):
    department_id: int
    department_name: str
    total_users: int
    total_hours: float
    average_effort_per_user: float
    users: List[WorkloadSummary]


# ============== MEETING SCHEMAS ==============

class MeetingBase(BaseModel):
    title: str
    meeting_type: Optional[str] = None
    meeting_date: datetime
    end_time: Optional[datetime] = None
    location: Optional[str] = None
    agenda: Optional[str] = None


class MeetingCreate(MeetingBase):
    department_id: Optional[int] = None
    attendees: Optional[List[int]] = []


class MeetingUpdate(BaseModel):
    title: Optional[str] = None
    meeting_type: Optional[str] = None
    meeting_date: Optional[datetime] = None
    end_time: Optional[datetime] = None
    location: Optional[str] = None
    agenda: Optional[str] = None
    status: Optional[MeetingStatusEnum] = None
    attendees: Optional[List[int]] = None


class MeetingResponse(MeetingBase):
    id: int
    department_id: Optional[int] = None
    organizer_id: Optional[int] = None
    attendees: Optional[List[int]] = []
    status: str
    department_name: Optional[str] = None
    organizer_name: Optional[str] = None
    decision_count: Optional[int] = None
    created_at: datetime
    
    class Config:
        from_attributes = False


# ============== MEETING DECISION SCHEMAS ==============

class MeetingDecisionBase(BaseModel):
    decision_number: Optional[int] = None
    decision_text: str
    responsible_persons: Optional[List[int]] = []
    deadline: Optional[date] = None


class MeetingDecisionCreate(MeetingDecisionBase):
    meeting_id: int


class MeetingDecisionResponse(MeetingDecisionBase):
    id: int
    meeting_id: int
    status: str
    responsible_names: Optional[List[str]] = []
    created_at: datetime
    
    class Config:
        from_attributes = True


class MeetingMinuteItem(BaseModel):
    decision_text: str
    assigned_user_id: Optional[int] = None
    due_date: Optional[date] = None


class MeetingMinutesCreate(BaseModel):
    items: List[MeetingMinuteItem]


# ============== TASK SCHEMAS ==============

class TaskBase(BaseModel):
    title: str
    description: Optional[str] = None
    priority: TaskPriorityEnum = TaskPriorityEnum.MEDIUM
    due_date: Optional[date] = None


class TaskCreate(TaskBase):
    assigned_to: int
    parent_task_id: Optional[int] = None
    source_type: Optional[str] = None
    source_decision_id: Optional[int] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    priority: Optional[TaskPriorityEnum] = None
    status: Optional[TaskStatusEnum] = None
    due_date: Optional[date] = None
    progress: Optional[int] = Field(None, ge=0, le=100)


class TaskDelegateRequest(BaseModel):
    delegate_to: int
    notes: Optional[str] = None


class SubTaskResponse(BaseModel):
    """Nested subtask response for hierarchy display"""
    id: int
    title: str
    status: str
    progress: int
    assignee_name: Optional[str] = None
    due_date: Optional[date] = None
    subtasks: List["SubTaskResponse"] = []
    
    class Config:
        from_attributes = True


class TaskResponse(TaskBase):
    id: int
    parent_task_id: Optional[int] = None
    assigned_to: Optional[int] = None
    assigned_by: Optional[int] = None
    delegated_from: Optional[int] = None
    source_type: Optional[str] = None
    source_decision_id: Optional[int] = None
    status: str
    progress: int
    completed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    
    # Resolved names
    assignee_name: Optional[str] = None
    creator_name: Optional[str] = None
    delegator_name: Optional[str] = None
    parent_task_title: Optional[str] = None
    
    # Subtasks
    subtasks: List[SubTaskResponse] = []
    
    class Config:
        from_attributes = True


# Self-referencing model update
SubTaskResponse.model_rebuild()


# ============== DOCUMENT SCHEMAS ==============

class OfficialDocumentBase(BaseModel):
    subject: str
    template_type: Optional[str] = None


class OfficialDocumentCreate(OfficialDocumentBase):
    source_decision_id: int
    content: Optional[str] = None  # If not provided, AI generates


class OfficialDocumentUpdate(BaseModel):
    subject: Optional[str] = None
    content: Optional[str] = None
    status: Optional[DocumentStatusEnum] = None


class OfficialDocumentResponse(OfficialDocumentBase):
    id: int
    document_number: Optional[str] = None
    document_date: Optional[date] = None
    content: str
    source_decision_id: Optional[int] = None
    created_by: Optional[int] = None
    approved_by: Optional[int] = None
    status: str
    file_path: Optional[str] = None
    creator_name: Optional[str] = None
    approver_name: Optional[str] = None
    created_at: datetime
    
    class Config:
        from_attributes = True


class DocumentGenerateRequest(BaseModel):
    decision_id: int
    template_type: str = "ust_yazi"
    additional_context: Optional[str] = None


# ============== CALENDAR SCHEMAS ==============

class CalendarEventBase(BaseModel):
    title: str
    description: Optional[str] = None
    event_type: Optional[str] = None
    start_time: datetime
    end_time: Optional[datetime] = None
    all_day: bool = False
    location: Optional[str] = None


class CalendarEventCreate(CalendarEventBase):
    meeting_id: Optional[int] = None
    task_id: Optional[int] = None
    is_recurring: bool = False
    recurrence_rule: Optional[str] = None


class CalendarEventResponse(CalendarEventBase):
    id: int
    user_id: Optional[int] = None
    department_id: Optional[int] = None
    meeting_id: Optional[int] = None
    task_id: Optional[int] = None
    is_recurring: bool
    recurrence_rule: Optional[str] = None
    created_at: datetime
    
    class Config:
        from_attributes = True


class ICalExportRequest(BaseModel):
    start_date: date
    end_date: date
    include_meetings: bool = True
    include_tasks: bool = True


# ============== AI / SEMANTIC SEARCH SCHEMAS ==============

class SemanticSearchRequest(BaseModel):
    query: str
    top_k: int = Field(5, ge=1, le=20)
    filters: Optional[dict] = None  # {"meeting_type": "komisyon", "year": 2024}


class SemanticSearchResult(BaseModel):
    meeting_id: int
    meeting_title: str
    meeting_date: datetime
    content_chunk: str
    similarity_score: float
    metadata: Optional[dict] = None


class SemanticSearchResponse(BaseModel):
    query: str
    results: List[SemanticSearchResult]
    ai_summary: Optional[str] = None  # AI-generated summary of results


class DocumentUploadResponse(BaseModel):
    meeting_id: int
    file_name: str
    extracted_text_preview: str
    chunk_count: int
    extracted_decisions: List[MeetingDecisionResponse]
    extracted_tasks: List[TaskResponse]


class AITaskExtractionRequest(BaseModel):
    meeting_id: int
    text: str
    auto_assign: bool = True


class AITaskExtractionResponse(BaseModel):
    tasks: List[TaskCreate]
    confidence_scores: List[float]
    unmatched_names: List[str]  # Names that couldn't be matched to users


# ============== DASHBOARD SCHEMAS ==============

class DashboardStats(BaseModel):
    total_tasks: int
    pending_tasks: int
    completed_tasks: int
    overdue_tasks: int
    total_meetings: int
    upcoming_meetings: int
    total_workload_hours: float
    total_effort: float


class DeanDashboard(DashboardStats):
    """Dekan Dashboard - Full faculty view"""
    departments: List[DepartmentWorkloadReport]
    faculty_meetings: List[MeetingResponse]
    recent_decisions: List[MeetingDecisionResponse]


class DepartmentHeadDashboard(DashboardStats):
    """Bölüm Başkanı Dashboard - Department view with R/W"""
    department_id: int
    department_name: str
    staff_workloads: List[WorkloadSummary]
    department_meetings: List[MeetingResponse]
    department_tasks: List[TaskResponse]


class StaffDashboard(DashboardStats):
    """Personel Dashboard - Personal view only"""
    my_workloads: List[WorkloadResponse]
    my_tasks: List[TaskResponse]
    my_meetings: List[MeetingResponse]


# ============== COMMON SCHEMAS ==============

class PaginationParams(BaseModel):
    page: int = Field(1, ge=1)
    page_size: int = Field(20, ge=1, le=100)


class SuccessResponse(BaseModel):
    success: bool = True
    message: str


class ErrorResponse(BaseModel):
    success: bool = False
    error: str
    detail: Optional[str] = None


# ============== ANNOUNCEMENT SCHEMAS ==============

class AnnouncementCreate(BaseModel):
    title: str
    content: str
    scope: str = "faculty"  # 'faculty' or 'department'
    department_id: Optional[int] = None
    priority: str = "normal"  # normal, important, urgent
    expires_at: Optional[datetime] = None


class AnnouncementResponse(BaseModel):
    id: int
    title: str
    content: str
    scope: str
    department_id: Optional[int] = None
    department_name: Optional[str] = None
    created_by: int
    creator_name: Optional[str] = None
    priority: str
    is_active: bool
    expires_at: Optional[datetime] = None
    created_at: datetime
    
    class Config:
        from_attributes = True
