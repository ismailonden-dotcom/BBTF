"""
İstanbul Üniversitesi BBTF - Calendar Router
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from typing import Optional, List
from datetime import datetime, date, timedelta
from icalendar import Calendar, Event as ICalEvent, vText

from database import get_db
from models import User, CalendarEvent, Meeting, Task, MeetingParticipant
from schemas import CalendarEventCreate, CalendarEventResponse, ICalExportRequest

router = APIRouter(prefix="/calendar", tags=["Calendar"])


async def get_current_user_dependency(db: AsyncSession = Depends(get_db)) -> User:
    result = await db.execute(select(User).limit(1))
    return result.scalar_one_or_none()


@router.post("", response_model=CalendarEventResponse)
async def create_event(event_data: CalendarEventCreate, current_user: User = Depends(get_current_user_dependency), db: AsyncSession = Depends(get_db)):
    event = CalendarEvent(
        title=event_data.title, description=event_data.description, event_type=event_data.event_type,
        start_time=event_data.start_time, end_time=event_data.end_time, all_day=event_data.all_day,
        location=event_data.location, user_id=current_user.id if current_user else None,
        meeting_id=event_data.meeting_id, task_id=event_data.task_id,
        is_recurring=event_data.is_recurring, recurrence_rule=event_data.recurrence_rule
    )
    db.add(event)
    await db.commit()
    await db.refresh(event)
    return CalendarEventResponse(
        id=event.id, title=event.title, description=event.description, event_type=event.event_type,
        start_time=event.start_time, end_time=event.end_time, all_day=event.all_day, location=event.location,
        user_id=event.user_id, department_id=event.department_id, meeting_id=event.meeting_id,
        task_id=event.task_id, is_recurring=event.is_recurring, recurrence_rule=event.recurrence_rule, created_at=event.created_at
    )


@router.get("", response_model=List[CalendarEventResponse])
async def list_events(start_date: Optional[datetime] = None, end_date: Optional[datetime] = None,
                     current_user: User = Depends(get_current_user_dependency), db: AsyncSession = Depends(get_db)):
    query = select(CalendarEvent)
    if current_user:
        query = query.where(CalendarEvent.user_id == current_user.id)
    if start_date:
        query = query.where(CalendarEvent.start_time >= start_date)
    if end_date:
        query = query.where(CalendarEvent.start_time <= end_date)
    result = await db.execute(query.order_by(CalendarEvent.start_time))
    events = result.scalars().all()
    response_events = [CalendarEventResponse(
        id=e.id, title=e.title, description=e.description, event_type=e.event_type,
        start_time=e.start_time, end_time=e.end_time, all_day=e.all_day, location=e.location,
        user_id=e.user_id, department_id=e.department_id, meeting_id=e.meeting_id,
        task_id=e.task_id, is_recurring=e.is_recurring, recurrence_rule=e.recurrence_rule, created_at=e.created_at
    ) for e in events]

    # Add meetings where user is a participant
    if current_user:
        meeting_query = select(Meeting).join(MeetingParticipant, Meeting.id == MeetingParticipant.meeting_id)\
            .where(MeetingParticipant.user_id == current_user.id)
        
        if start_date: meeting_query = meeting_query.where(Meeting.meeting_date >= start_date)
        if end_date: meeting_query = meeting_query.where(Meeting.meeting_date <= end_date)
            
        m_result = await db.execute(meeting_query)
        meetings = m_result.scalars().all()
        
        for m in meetings:
            end_t = m.end_time if m.end_time else (m.meeting_date + timedelta(hours=1))
            response_events.append(CalendarEventResponse(
                id=m.id + 100000, # Avoid ID collision visually
                title=f"[Toplantı] {m.title}",
                description=m.agenda or "Toplantı",
                event_type="meeting",
                start_time=m.meeting_date,
                end_time=end_t,
                all_day=False,
                location=m.location,
                user_id=current_user.id,
                meeting_id=m.id,
                created_at=m.created_at or datetime.utcnow(),
                is_recurring=False
            ))

    return response_events


@router.get("/export")
async def export_ical(start_date: date, end_date: date, include_meetings: bool = True, include_tasks: bool = True,
                     current_user: User = Depends(get_current_user_dependency), db: AsyncSession = Depends(get_db)):
    cal = Calendar()
    cal.add('prodid', '-//BBTF Akademik Yönetim//TR')
    cal.add('version', '2.0')
    cal.add('calscale', 'GREGORIAN')
    
    # Add calendar events
    result = await db.execute(select(CalendarEvent).where(
        and_(CalendarEvent.start_time >= datetime.combine(start_date, datetime.min.time()),
             CalendarEvent.start_time <= datetime.combine(end_date, datetime.max.time()))
    ))
    for event in result.scalars().all():
        ical_event = ICalEvent()
        ical_event.add('summary', event.title)
        ical_event.add('dtstart', event.start_time)
        if event.end_time: ical_event.add('dtend', event.end_time)
        if event.description: ical_event.add('description', event.description)
        if event.location: ical_event['location'] = vText(event.location)
        ical_event.add('uid', f'event-{event.id}@bbtf.istanbul.edu.tr')
        cal.add_component(ical_event)
    
    # Add meetings
    if include_meetings:
        result = await db.execute(select(Meeting).where(
            and_(Meeting.meeting_date >= datetime.combine(start_date, datetime.min.time()),
                 Meeting.meeting_date <= datetime.combine(end_date, datetime.max.time()))
        ))
        for meeting in result.scalars().all():
            ical_event = ICalEvent()
            ical_event.add('summary', f'[Toplantı] {meeting.title}')
            ical_event.add('dtstart', meeting.meeting_date)
            end_t = meeting.end_time if meeting.end_time else (meeting.meeting_date + timedelta(hours=1))
            ical_event.add('dtend', end_t)
            if meeting.agenda: ical_event.add('description', meeting.agenda)
            if meeting.location: ical_event['location'] = vText(meeting.location)
            ical_event.add('uid', f'meeting-{meeting.id}@bbtf.istanbul.edu.tr')
            cal.add_component(ical_event)
    
    return Response(content=cal.to_ical(), media_type='text/calendar',
                   headers={'Content-Disposition': 'attachment; filename="bbtf_calendar.ics"'})


@router.delete("/{event_id}")
async def delete_event(event_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(CalendarEvent).where(CalendarEvent.id == event_id))
    event = result.scalar_one_or_none()
    if not event: raise HTTPException(status_code=404, detail="Etkinlik bulunamadı")
    await db.delete(event)
    await db.commit()
    return {"success": True, "message": "Etkinlik silindi"}
