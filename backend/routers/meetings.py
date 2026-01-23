"""
İstanbul Üniversitesi BBTF - Meetings Router
Updated to match Supabase schema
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
from models import User, Meeting, MeetingDecision, MeetingStatus, Task, TaskStatus, MeetingParticipant
from schemas import (
    MeetingCreate, MeetingUpdate, MeetingResponse,
    MeetingDecisionCreate, MeetingDecisionResponse,
    DocumentUploadResponse, SemanticSearchRequest, SemanticSearchResponse,
    MeetingMinutesCreate
)
from services.ai_service import ai_service
from services.ocr_service import ocr_service
from services.rbac_service import RBACService
import logging
import traceback

# Configure debug logger
logger = logging.getLogger("meetings_debug")
logger.setLevel(logging.DEBUG)
handler = logging.FileHandler("meetings_debug.log", mode='w')
formatter = logging.Formatter('%(asctime)s - %(name)s - %(levelname)s - %(message)s')
handler.setFormatter(formatter)
logger.addHandler(handler)

router = APIRouter(prefix="/meetings", tags=["Meetings"])

# Upload directory
UPLOAD_DIR = "uploads/meetings"
os.makedirs(UPLOAD_DIR, exist_ok=True)


async def get_current_user_dependency(db: AsyncSession = Depends(get_db)) -> User:
    """Placeholder for current user dependency"""
    try:
        # Use select(User.id) to test connectivity without triggering full object mapping if possible,
        # but the return type is User, so we stick to User but catch errors.
        result = await db.execute(select(User).limit(1))
        return result.scalar_one_or_none()
    except Exception as e:
        logger.error(f"CRITICAL ERROR in get_current_user_dependency: {e}")
        logger.error(traceback.format_exc())
        return None


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_meeting(
    meeting_data: MeetingCreate,
    current_user: User = Depends(get_current_user_dependency),
    db: AsyncSession = Depends(get_db)
):
    """Create a new meeting"""
    try:
        meeting = Meeting(
            title=meeting_data.title,
            meeting_date=meeting_data.meeting_date,
            # Other fields commented out
        )
        
        db.add(meeting)
        await db.commit()
        await db.refresh(meeting)

        # Add attendees
        if meeting_data.attendees:
            for user_id in meeting_data.attendees:
                participant = MeetingParticipant(
                    meeting_id=meeting.id,
                    user_id=user_id,
                    status="pending"
                )
                db.add(participant)
            await db.commit()
        
        # Re-fetch meeting
        result = await db.execute(select(Meeting).where(Meeting.id == meeting.id))
        meeting = result.scalar_one()
        
        return {"id": meeting.id, "message": "Success"}
    except Exception as e:
        import traceback
        print(f"CRITICAL ERROR in create_meeting: {e}")
        print(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Internal Server Error: {str(e)}")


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
    logger.info("Entering list_meetings")
    try:
        query = select(Meeting)
        
        # Apply RBAC filtering
        # if current_user and current_user.role:
        #    hierarchy_level = RBACService.get_hierarchy_level(current_user.role.name)
        #    if hierarchy_level > 2:
        #        # Assuming department_id is available in user
        #        pass # query = query.where(Meeting.department_id == current_user.department_id)
        
        if department_id:
            pass # query = query.where(Meeting.department_id == department_id)
        if status:
            pass # query = query.where(Meeting.status == status)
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
            meeting_type=None,
            meeting_date=m.meeting_date,
            end_time=None,
            location=None,
            department_id=None,
            organizer_id=None,
            attendees=[],
            status="scheduled",
            agenda=None,
            decision_count=0,
            department_name=None,
            organizer_name=None,
            created_at=m.meeting_date
        ) for m in meetings]
    except Exception as e:
        logger.error(f"CRITICAL ERROR in list_meetings: {e}")
        logger.error(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Internal Server Error: {str(e)}")


@router.post("/{meeting_id}/minutes", status_code=status.HTTP_201_CREATED)
async def create_meeting_minutes(
    meeting_id: int,
    minutes_data: MeetingMinutesCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency)
):
    """Create meeting minutes and assign tasks"""
    logger.info(f"Creating minutes for meeting {meeting_id}")
    try:
        # Check meeting exists
        meeting_check = await db.execute(select(Meeting.id).where(Meeting.id == meeting_id))
        if not meeting_check.scalar_one_or_none():
             raise HTTPException(status_code=404, detail="Toplantı bulunamadı")

        for item in minutes_data.items:
            # Create Decision
            decision = MeetingDecision(
                meeting_id=meeting_id,
                decision_text=item.decision_text,
                assigned_to=item.assigned_user_id,
                due_date=item.due_date,
                status="pending"
            )
            db.add(decision)
            await db.flush() # To get decision.id

            # Create Task if assigned
            if item.assigned_user_id:
                task = Task(
                    title=f"Toplantı Kararı: {item.decision_text[:50]}...",
                    description=f"Toplantı kararı gereği oluşturulmuştur:\n\n{item.decision_text}",
                    assigned_to=item.assigned_user_id,
                    assigned_by=current_user.id if current_user else None,
                    due_date=item.due_date,
                    source_decision_id=decision.id,
                    status="pending",
                    created_at=datetime.utcnow()
                )
                db.add(task)
        
        await db.commit()
        logger.info("Minutes created successfully")
        return {"message": "Tutanak kaydedildi ve görevler atandı"}
    except Exception as e:
        await db.rollback()
        logger.error(f"Error creating minutes: {e}")
        logger.error(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Internal Server Error: {str(e)}")


@router.get("/{meeting_id}", response_model=MeetingResponse)
async def get_meeting(
    meeting_id: int,
    db: AsyncSession = Depends(get_db)
):
    """Get a specific meeting"""
    result = await db.execute(
        select(Meeting)
        .options(selectinload(Meeting.decisions))
        .where(Meeting.id == meeting_id)
    )
    meeting = result.scalar_one_or_none()
    
    if not meeting:
        raise HTTPException(status_code=404, detail="Toplantı bulunamadı")
    
    return MeetingResponse(
        id=meeting.id,
        title=meeting.title,
        meeting_type=None,
        meeting_date=meeting.meeting_date,
        end_time=None,
        location=None,
        department_id=None,
        organizer_id=None,
        attendees=[],
        status="scheduled",
        agenda=None,
        decision_count=len(meeting.decisions) if meeting.decisions else 0,
        department_name=None,
        organizer_name=None,
        created_at=meeting.meeting_date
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
        if field == "attendees" or field == "end_time":
            continue  # Skip attendees and end_time (missing in DB)
        setattr(meeting, field, value)
    
    await db.commit()
    
    # Re-fetch meeting
    result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
    meeting = result.scalar_one()
    
    return MeetingResponse(
        id=meeting.id,
        title=meeting.title,
        meeting_type=None,
        meeting_date=meeting.meeting_date,
        end_time=None,
        location=None,
        department_id=None,
        organizer_id=None,
        attendees=[],
        status="scheduled",
        agenda=None,
        decision_count=0,
        department_name=None,
        organizer_name=None,
        created_at=meeting.meeting_date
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
    
    # Update meeting with minutes info
    meeting.minutes_text = extracted_text
    meeting.minutes_file_path = file_path
    
    await db.commit()
    
    # Store embeddings for semantic search
    chunk_count = 0
    try:
        chunk_count = await ai_service.store_document_embeddings(
            db=db,
            meeting_id=meeting_id,
            text=extracted_text
        )
    except Exception as e:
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
                assigned_to=None,
                due_date=None,
                status="pending"
            )
            db.add(decision)
            extracted_decisions.append(decision)
        
        await db.commit()
        
        # Refresh decisions to get IDs
        for d in extracted_decisions:
            await db.refresh(d)
        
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
            responsible_persons=[],
            deadline=d.due_date,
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
        responsible_persons=[d.assigned_to] if d.assigned_to else [],
        deadline=d.due_date,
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
        assigned_to=decision_data.responsible_persons[0] if decision_data.responsible_persons else None,
        due_date=decision_data.deadline,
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
        responsible_persons=[decision.assigned_to] if decision.assigned_to else [],
        deadline=decision.due_date,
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
                "metadata": r.get("metadata")
            } for r in results],
            ai_summary=ai_summary
        )
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Arama hatası: {str(e)}")
