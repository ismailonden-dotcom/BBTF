"""
İstanbul Üniversitesi BBTF - Announcements Router
Duyuru API endpoints
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, or_
from sqlalchemy.sql import func
from typing import List, Optional
from datetime import datetime

from database import get_db
from models import Announcement, User, Department
from schemas import AnnouncementCreate, AnnouncementResponse
from services.auth_service import get_current_user

router = APIRouter(prefix="/announcements", tags=["announcements"])


@router.post("", response_model=AnnouncementResponse)
async def create_announcement(
    data: AnnouncementCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Create a new announcement.
    - Dekan/Dekan Yrd can create faculty-wide announcements
    - Bölüm Başkanı/Yrd can create department announcements
    """
    # Get user's role hierarchy
    role_result = await db.execute(
        select(User.role_id).where(User.id == current_user.id)
    )
    
    # Check permission based on scope
    if data.scope == "faculty":
        # Only Dekan/Dekan Yrd (role hierarchy 1-2) can send faculty-wide
        role_q = await db.execute(
            select(User).where(User.id == current_user.id)
        )
        user = role_q.scalar_one_or_none()
        if not user or user.role_id not in [1, 2]:  # Assuming role_id 1=Dekan, 2=Dekan Yrd
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Fakülte geneli duyuru için yetkiniz yok"
            )
    elif data.scope == "department":
        # Bölüm Başkanı/Yrd (3-4) can send to their department
        if not current_user.department_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Bölüm bilginiz bulunamadı"
            )
        
        # Eğer kullanıcı Dekan/Dekan Yrd değilse, sadece kendi bölümüne atabilir
        if current_user.role_id not in [1, 2]:
            data.department_id = current_user.department_id
        
        # Use current user's department if not specified (for logic consistency)
        if not data.department_id:
            data.department_id = current_user.department_id
    
    announcement = Announcement(
        title=data.title,
        content=data.content,
        scope=data.scope,
        department_id=data.department_id if data.scope == "department" else None,
        created_by=current_user.id,
        priority=data.priority,
        expires_at=data.expires_at
    )
    
    db.add(announcement)
    await db.commit()
    await db.refresh(announcement)
    
    return AnnouncementResponse(
        id=announcement.id,
        title=announcement.title,
        content=announcement.content,
        scope=announcement.scope,
        department_id=announcement.department_id,
        created_by=announcement.created_by,
        creator_name=current_user.full_name,
        priority=announcement.priority,
        is_active=announcement.is_active,
        expires_at=announcement.expires_at,
        created_at=announcement.created_at
    )


@router.get("", response_model=List[AnnouncementResponse])
async def list_announcements(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    List announcements visible to current user.
    - Faculty-wide announcements visible to everyone
    - Department announcements visible to department members
    """
    now = datetime.utcnow()
    
    # Build query conditions
    conditions = [
        Announcement.is_active == True,
        or_(
            Announcement.expires_at == None,
            Announcement.expires_at > now
        )
    ]
    
    # Filter by scope
    scope_condition = or_(
        Announcement.scope == "faculty",  # Everyone sees faculty announcements
        and_(
            Announcement.scope == "department",
            Announcement.department_id == current_user.department_id
        )
    )
    conditions.append(scope_condition)
    
    query = (
        select(Announcement, User.full_name, Department.name)
        .outerjoin(User, User.id == Announcement.created_by)
        .outerjoin(Department, Department.id == Announcement.department_id)
        .where(and_(*conditions))
        .order_by(
            # Urgent first, then important, then normal
            Announcement.priority.desc(),
            Announcement.created_at.desc()
        )
        .limit(20)
    )
    
    result = await db.execute(query)
    rows = result.all()
    
    announcements = []
    for ann, creator_name, dept_name in rows:
        announcements.append(AnnouncementResponse(
            id=ann.id,
            title=ann.title,
            content=ann.content,
            scope=ann.scope,
            department_id=ann.department_id,
            department_name=dept_name,
            created_by=ann.created_by,
            creator_name=creator_name,
            priority=ann.priority,
            is_active=ann.is_active,
            expires_at=ann.expires_at,
            created_at=ann.created_at
        ))
    
    return announcements


@router.delete("/{announcement_id}")
async def delete_announcement(
    announcement_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete (deactivate) an announcement"""
    result = await db.execute(
        select(Announcement).where(Announcement.id == announcement_id)
    )
    announcement = result.scalar_one_or_none()
    
    if not announcement:
        raise HTTPException(status_code=404, detail="Duyuru bulunamadı")
    
    # Only creator or higher role can delete
    if announcement.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Bu duyuruyu silme yetkiniz yok")
    
    announcement.is_active = False
    await db.commit()
    
    return {"message": "Duyuru silindi"}
