"""
İstanbul Üniversitesi BBTF - Meetings Router
"""

from fastapi import APIRouter, Depends, HTTPException, status, Query, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from typing import Optional, List
from datetime import datetime
import os
import uuid

from database import get_db
from models import User, Meeting, MeetingMinute, MeetingDecision, MeetingStatus
from schemas import (
    MeetingCreate, MeetingUpdate, MeetingResponse,
    MeetingDecisionCreate, MeetingDecisionResponse,
    DocumentUploadResponse, SemanticSearchRequest, SemanticSearchResponse
)
from services.ai_service import ai_service
from services.ocr_service import ocr_service
from services.rbac_service import RBACService

router = APIRouter(prefix="/meetings", tags=["Meetings"])

# Upload directory
UPLOAD_DIR = "uploads/meetings"
os.makedirs(UPLOAD_DIR, exist_ok=True)


async def get_current_user_dependency(db: AsyncSession = Depends(get_db)) -> User:
    """Placeholder for current user dependency"""
    result = await db.execute(select(User).limit(1))
    return result.scalar_one_or_none()


@router.post("", response_model=MeetingResponse, status_code=status.HTTP_201_CREATED)
async def create_meeting(
    meeting_data: MeetingCreate,
    current_user: User = Depends(get_current_user_dependency),
    db: AsyncSession = Depends(get_db)
):
    """Create a new meeting"""
    meeting = Meeting(
        title=meeting_data.title,
        meeting_type=meeting_data.meeting_type,
        meeting_date=meeting_data.meeting_date,
        end_time=meeting_data.end_time,
        location=meeting_data.location,
        department_id=meeting_data.department_id or (current_user.department_id if current_user else None),
        organizer_id=current_user.id if current_user else None,
        attendees=meeting_data.attendees or [],
        agenda=meeting_data.agenda,
        status=MeetingStatus.SCHEDULED.value
    )
    
    db.add(meeting)
    await db.commit()
    await db.refresh(meeting)
    
    return MeetingResponse(
        id=meeting.id,
        title=meeting.title,
        meeting_type=meeting.meeting_type,
        meeting_date=meeting.meeting_date,
        end_time=meeting.end_time,
        location=meeting.location,
        department_id=meeting.department_id,
        organizer_id=meeting.organizer_id,
        attendees=meeting.attendees,
        status=meeting.status,
        agenda=meeting.agenda,
        created_at=meeting.created_at
    )


@router.get("", response_model=List[MeetingResponse])
async def list_meetings(
    department_id: Optional[int] = None,
    status: Optional[str] = None,
    from_date: Optional[datetime] = None,
    to_date: Optional[datetime] = None,
    current_user: User = Depends(get_current_user_dependency),
    db: AsyncSession = Depends(get_db)
):
    """List meetings with filtering"""
    query = select(Meeting)
    
    # Apply RBAC filtering
    if current_user and current_user.role:
        hierarchy_level = RBACService.get_hierarchy_level(current_user.role.name)
        if hierarchy_level > 2:
            query = query.where(Meeting.department_id == current_user.department_id)
    
    if department_id:
        query = query.where(Meeting.department_id == department_id)
    if status:
        query = query.where(Meeting.status == status)
    if from_date:
        query = query.where(Meeting.meeting_date >= from_date)
    if to_date:
        query = query.where(Meeting.meeting_date <= to_date)
    
    query = query.order_by(Meeting.meeting_date.desc())
    
    result = await db.execute(query)
    meetings = result.scalars().all()
    
    return [MeetingResponse(
        id=m.id,
        title=m.title,
        meeting_type=m.meeting_type,
        meeting_date=m.meeting_date,
        end_time=m.end_time,
        location=m.location,
        department_id=m.department_id,
        organizer_id=m.organizer_id,
        attendees=m.attendees,
        status=m.status,
        agenda=m.agenda,
        created_at=m.created_at
    ) for m in meetings]


@router.get("/{meeting_id}", response_model=MeetingResponse)
async def get_meeting(
    meeting_id: int,
    db: AsyncSession = Depends(get_db)
):
    """Get a specific meeting"""
    result = await db.execute(
        select(Meeting)
        .options(selectinload(Meeting.decisions), selectinload(Meeting.minutes))
        .where(Meeting.id == meeting_id)
    )
    meeting = result.scalar_one_or_none()
    
    if not meeting:
        raise HTTPException(status_code=404, detail="Toplantı bulunamadı")
    
    return MeetingResponse(
        id=meeting.id,
        title=meeting.title,
        meeting_type=meeting.meeting_type,
        meeting_date=meeting.meeting_date,
        end_time=meeting.end_time,
        location=meeting.location,
        department_id=meeting.department_id,
        organizer_id=meeting.organizer_id,
        attendees=meeting.attendees,
        status=meeting.status,
        agenda=meeting.agenda,
        decision_count=len(meeting.decisions) if meeting.decisions else 0,
        created_at=meeting.created_at
    )


@router.put("/{meeting_id}", response_model=MeetingResponse)
async def update_meeting(
    meeting_id: int,
    update_data: MeetingUpdate,
    db: AsyncSession = Depends(get_db)
):
    """Update a meeting"""
    result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
    meeting = result.scalar_one_or_none()
    
    if not meeting:
        raise HTTPException(status_code=404, detail="Toplantı bulunamadı")
    
    update_dict = update_data.model_dump(exclude_unset=True)
    for field, value in update_dict.items():
        if field == "status" and value:
            value = value.value if hasattr(value, 'value') else value
        setattr(meeting, field, value)
    
    await db.commit()
    await db.refresh(meeting)
    
    return MeetingResponse(
        id=meeting.id,
        title=meeting.title,
        meeting_type=meeting.meeting_type,
        meeting_date=meeting.meeting_date,
        end_time=meeting.end_time,
        location=meeting.location,
        department_id=meeting.department_id,
        organizer_id=meeting.organizer_id,
        attendees=meeting.attendees,
        status=meeting.status,
        agenda=meeting.agenda,
        created_at=meeting.created_at
    )


@router.post("/{meeting_id}/upload-minutes", response_model=DocumentUploadResponse)
async def upload_meeting_minutes(
    meeting_id: int,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user_dependency),
    db: AsyncSession = Depends(get_db)
):
    """Upload meeting minutes (PDF/Word) and process with AI"""
    # Validate meeting exists
    result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
    meeting = result.scalar_one_or_none()
    
    if not meeting:
        raise HTTPException(status_code=404, detail="Toplantı bulunamadı")
    
    # Validate file type
    allowed_types = [".pdf", ".docx", ".doc"]
    file_ext = os.path.splitext(file.filename)[1].lower()
    
    if file_ext not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail=f"Desteklenmeyen dosya türü. İzin verilenler: {', '.join(allowed_types)}"
        )
    
    # Save file
    file_id = str(uuid.uuid4())
    file_path = os.path.join(UPLOAD_DIR, f"{file_id}{file_ext}")
    
    content = await file.read()
    with open(file_path, "wb") as f:
        f.write(content)
    
    # Extract text with OCR
    try:
        extracted_text = await ocr_service.extract_text_from_upload(content, file.filename)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Metin çıkarma hatası: {str(e)}")
    
    # Save meeting minute record
    minute = MeetingMinute(
        meeting_id=meeting_id,
        file_path=file_path,
        file_name=file.filename,
        file_type=file_ext,
        extracted_text=extracted_text,
        uploaded_by=current_user.id if current_user else None
    )
    
    db.add(minute)
    await db.commit()
    await db.refresh(minute)
    
    # Store embeddings for semantic search
    try:
        chunk_count = await ai_service.store_document_embeddings(
            db=db,
            meeting_id=meeting_id,
            meeting_minute_id=minute.id,
            text=extracted_text,
            metadata={
                "meeting_title": meeting.title,
                "meeting_date": meeting.meeting_date.isoformat(),
                "meeting_type": meeting.meeting_type
            }
        )
    except Exception as e:
        chunk_count = 0
        print(f"Failed to store embeddings: {e}")
    
    # Extract decisions and tasks with AI
    extracted_decisions = []
    extracted_tasks = []
    
    try:
        decisions_data = await ai_service.extract_decisions_from_text(extracted_text)
        
        for dec_data in decisions_data:
            decision = MeetingDecision(
                meeting_id=meeting_id,
                decision_number=dec_data.get("decision_number"),
                decision_text=dec_data.get("decision_text", ""),
                responsible_persons=[],
                deadline=None,
                status="pending"
            )
            db.add(decision)
            extracted_decisions.append(decision)
        
        await db.commit()
        
        # Extract tasks
        tasks_data, unmatched = await ai_service.extract_tasks_from_text(db, extracted_text, meeting_id)
        extracted_tasks = tasks_data
        
    except Exception as e:
        print(f"AI extraction failed: {e}")
    
    return DocumentUploadResponse(
        meeting_id=meeting_id,
        file_name=file.filename,
        extracted_text_preview=ocr_service.get_text_preview(extracted_text),
        chunk_count=chunk_count,
        extracted_decisions=[MeetingDecisionResponse(
            id=d.id,
            meeting_id=d.meeting_id,
            decision_number=d.decision_number,
            decision_text=d.decision_text,
            responsible_persons=d.responsible_persons or [],
            deadline=d.deadline,
            status=d.status,
            created_at=d.created_at
        ) for d in extracted_decisions],
        extracted_tasks=extracted_tasks
    )


# ============== Decisions ==============

@router.get("/{meeting_id}/decisions", response_model=List[MeetingDecisionResponse])
async def list_meeting_decisions(
    meeting_id: int,
    db: AsyncSession = Depends(get_db)
):
    """List decisions for a meeting"""
    result = await db.execute(
        select(MeetingDecision)
        .where(MeetingDecision.meeting_id == meeting_id)
        .order_by(MeetingDecision.decision_number)
    )
    decisions = result.scalars().all()
    
    return [MeetingDecisionResponse(
        id=d.id,
        meeting_id=d.meeting_id,
        decision_number=d.decision_number,
        decision_text=d.decision_text,
        responsible_persons=d.responsible_persons or [],
        deadline=d.deadline,
        status=d.status,
        created_at=d.created_at
    ) for d in decisions]


@router.post("/{meeting_id}/decisions", response_model=MeetingDecisionResponse, status_code=status.HTTP_201_CREATED)
async def create_meeting_decision(
    meeting_id: int,
    decision_data: MeetingDecisionCreate,
    db: AsyncSession = Depends(get_db)
):
    """Create a new decision for a meeting"""
    # Verify meeting exists
    result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Toplantı bulunamadı")
    
    decision = MeetingDecision(
        meeting_id=meeting_id,
        decision_number=decision_data.decision_number,
        decision_text=decision_data.decision_text,
        responsible_persons=decision_data.responsible_persons or [],
        deadline=decision_data.deadline,
        status="pending"
    )
    
    db.add(decision)
    await db.commit()
    await db.refresh(decision)
    
    return MeetingDecisionResponse(
        id=decision.id,
        meeting_id=decision.meeting_id,
        decision_number=decision.decision_number,
        decision_text=decision.decision_text,
        responsible_persons=decision.responsible_persons or [],
        deadline=decision.deadline,
        status=decision.status,
        created_at=decision.created_at
    )


# ============== Semantic Search ==============

@router.post("/search", response_model=SemanticSearchResponse)
async def semantic_search(
    search_data: SemanticSearchRequest,
    db: AsyncSession = Depends(get_db)
):
    """Search meeting minutes using semantic search (Corporate Memory)"""
    try:
        results = await ai_service.semantic_search(
            db=db,
            query=search_data.query,
            top_k=search_data.top_k,
            filters=search_data.filters
        )
        
        # Generate AI summary
        ai_summary = await ai_service.generate_search_summary(search_data.query, results)
        
        return SemanticSearchResponse(
            query=search_data.query,
            results=[{
                "meeting_id": r["meeting_id"],
                "meeting_title": r["meeting_title"],
                "meeting_date": r["meeting_date"],
                "content_chunk": r["content_chunk"],
                "similarity_score": r["similarity_score"],
                "metadata": r["metadata"]
            } for r in results],
            ai_summary=ai_summary
        )
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Arama hatası: {str(e)}")
