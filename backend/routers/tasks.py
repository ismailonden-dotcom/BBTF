"""
İstanbul Üniversitesi BBTF - Tasks Router
"""

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import Optional, List

from database import get_db
from models import User, Task
from schemas import TaskCreate, TaskUpdate, TaskResponse, TaskDelegateRequest, SubTaskResponse
from services.task_service import task_service
from services.rbac_service import RBACService

router = APIRouter(prefix="/tasks", tags=["Tasks"])


async def get_current_user_dependency(db: AsyncSession = Depends(get_db)) -> User:
    result = await db.execute(select(User).limit(1))
    return result.scalar_one_or_none()


def task_to_response(task: Task, include_subtasks: bool = False) -> TaskResponse:
    subtasks = []
    if include_subtasks and task.subtasks:
        for st in task.subtasks:
            subtasks.append(SubTaskResponse(
                id=st.id, title=st.title, status=st.status,
                progress=st.progress or 0,
                assignee_name=st.assignee.full_name if st.assignee else None,
                due_date=st.due_date, subtasks=[]
            ))
    
    return TaskResponse(
        id=task.id, parent_task_id=task.parent_task_id, title=task.title,
        description=task.description, assigned_to=task.assigned_to,
        assigned_by=task.assigned_by, delegated_from=task.delegated_from,
        source_type=task.source_type, source_decision_id=task.source_decision_id,
        priority=task.priority, status=task.status, due_date=task.due_date,
        progress=task.progress or 0, completed_at=task.completed_at,
        created_at=task.created_at, updated_at=task.updated_at,
        assignee_name=task.assignee.full_name if task.assignee else None,
        creator_name=task.creator.full_name if task.creator else None,
        delegator_name=task.delegator.full_name if task.delegator else None,
        parent_task_title=task.parent_task.title if task.parent_task else None,
        subtasks=subtasks
    )


@router.post("", response_model=TaskResponse, status_code=status.HTTP_201_CREATED)
async def create_task(task_data: TaskCreate, current_user: User = Depends(get_current_user_dependency), db: AsyncSession = Depends(get_db)):
    task = await task_service.create_task(db, task_data, current_user.id if current_user else None)
    task = await task_service.get_task_by_id(db, task.id)
    return task_to_response(task)


@router.get("", response_model=List[TaskResponse])
async def list_tasks(user_id: Optional[int] = None, status: Optional[List[str]] = Query(None), 
                     include_delegated: bool = True, current_user: User = Depends(get_current_user_dependency), db: AsyncSession = Depends(get_db)):
    target_user_id = user_id or (current_user.id if current_user else None)
    if not target_user_id: return []
    tasks = await task_service.get_user_tasks(db, target_user_id, include_delegated, status)
    return [task_to_response(t, include_subtasks=True) for t in tasks]


@router.get("/my-tasks", response_model=List[TaskResponse])
async def get_my_tasks(status: Optional[List[str]] = Query(None), current_user: User = Depends(get_current_user_dependency), db: AsyncSession = Depends(get_db)):
    if not current_user: raise HTTPException(status_code=401, detail="Giriş yapılmamış")
    tasks = await task_service.get_user_tasks(db, current_user.id, True, status)
    return [task_to_response(t, include_subtasks=True) for t in tasks]


@router.get("/delegated", response_model=List[TaskResponse])
async def get_delegated_tasks(current_user: User = Depends(get_current_user_dependency), db: AsyncSession = Depends(get_db)):
    if not current_user: raise HTTPException(status_code=401, detail="Giriş yapılmamış")
    tasks = await task_service.get_delegated_tasks(db, current_user.id)
    return [task_to_response(t) for t in tasks]


@router.get("/stats")
async def get_task_stats(user_id: Optional[int] = None, department_id: Optional[int] = None, 
                        current_user: User = Depends(get_current_user_dependency), db: AsyncSession = Depends(get_db)):
    target_user_id = user_id or (current_user.id if current_user else None)
    return await task_service.get_task_stats(db, target_user_id, department_id)


@router.get("/{task_id}", response_model=TaskResponse)
async def get_task(task_id: int, db: AsyncSession = Depends(get_db)):
    task = await task_service.get_task_by_id(db, task_id, include_subtasks=True)
    if not task: raise HTTPException(status_code=404, detail="Görev bulunamadı")
    return task_to_response(task, include_subtasks=True)


@router.get("/{task_id}/hierarchy")
async def get_task_hierarchy(task_id: int, db: AsyncSession = Depends(get_db)):
    hierarchy = await task_service.get_task_hierarchy(db, task_id)
    if not hierarchy: raise HTTPException(status_code=404, detail="Görev bulunamadı")
    return hierarchy


@router.put("/{task_id}", response_model=TaskResponse)
async def update_task(task_id: int, update_data: TaskUpdate, db: AsyncSession = Depends(get_db)):
    task = await task_service.update_task(db, task_id, update_data)
    if not task: raise HTTPException(status_code=404, detail="Görev bulunamadı")
    task = await task_service.get_task_by_id(db, task_id)
    return task_to_response(task)


@router.post("/{task_id}/delegate", response_model=TaskResponse)
async def delegate_task(task_id: int, delegate_data: TaskDelegateRequest, 
                       current_user: User = Depends(get_current_user_dependency), db: AsyncSession = Depends(get_db)):
    if not current_user: raise HTTPException(status_code=401, detail="Giriş yapılmamış")
    target_result = await db.execute(select(User).where(User.id == delegate_data.delegate_to))
    target_user = target_result.scalar_one_or_none()
    if not target_user: raise HTTPException(status_code=404, detail="Hedef kullanıcı bulunamadı")
    subtask = await task_service.delegate_task(db, task_id, delegate_data.delegate_to, current_user.id, delegate_data.notes)
    if not subtask: raise HTTPException(status_code=404, detail="Görev bulunamadı")
    subtask = await task_service.get_task_by_id(db, subtask.id)
    return task_to_response(subtask)


@router.delete("/{task_id}")
async def delete_task(task_id: int, db: AsyncSession = Depends(get_db)):
    success = await task_service.delete_task(db, task_id)
    if not success: raise HTTPException(status_code=404, detail="Görev bulunamadı")
    return {"success": True, "message": "Görev silindi"}
