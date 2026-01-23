"""
İstanbul Üniversitesi BBTF - Task Service
Task management with hierarchical delegation
"""

from typing import List, Optional
from datetime import datetime
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, or_
from sqlalchemy.orm import selectinload

from models import Task, User, MeetingDecision, TaskStatus, TaskPriority
from schemas import TaskCreate, TaskUpdate, TaskDelegateRequest, TaskResponse
from services.rbac_service import RBACService


class TaskService:
    """Service for task management with delegation support"""
    
    async def create_task(
        self,
        db: AsyncSession,
        task_data: TaskCreate,
        created_by: int
    ) -> Task:
        """Create a new task"""
        task = Task(
            parent_task_id=task_data.parent_task_id,
            title=task_data.title,
            description=task_data.description,
            assigned_to=task_data.assigned_to,
            assigned_by=created_by,
            source_type=task_data.source_type,
            source_decision_id=task_data.source_decision_id,
            priority=task_data.priority.value if task_data.priority else TaskPriority.MEDIUM.value,
            due_date=task_data.due_date,
            status=TaskStatus.PENDING.value
        )
        
        db.add(task)
        await db.commit()
        await db.refresh(task)
        
        return task
    
    async def create_tasks_from_decision(
        self,
        db: AsyncSession,
        decision_id: int,
        created_by: int
    ) -> List[Task]:
        """Create tasks from a meeting decision"""
        decision_result = await db.execute(
            select(MeetingDecision).where(MeetingDecision.id == decision_id)
        )
        decision = decision_result.scalar_one_or_none()
        
        if not decision:
            return []
        
        tasks = []
        responsible_persons = decision.responsible_persons or []
        
        for person_id in responsible_persons:
            task = Task(
                title=f"Karar #{decision.decision_number}: {decision.decision_text[:100]}",
                description=decision.decision_text,
                assigned_to=person_id,
                assigned_by=created_by,
                source_type="meeting",
                source_decision_id=decision_id,
                priority=TaskPriority.MEDIUM.value,
                due_date=decision.deadline,
                status=TaskStatus.PENDING.value
            )
            db.add(task)
            tasks.append(task)
        
        await db.commit()
        
        for task in tasks:
            await db.refresh(task)
        
        return tasks
    
    async def update_task(
        self,
        db: AsyncSession,
        task_id: int,
        update_data: TaskUpdate
    ) -> Optional[Task]:
        """Update a task"""
        result = await db.execute(
            select(Task).where(Task.id == task_id)
        )
        task = result.scalar_one_or_none()
        
        if not task:
            return None
        
        update_dict = update_data.model_dump(exclude_unset=True)
        
        for field, value in update_dict.items():
            if field == "status" and value:
                value = value.value if hasattr(value, 'value') else value
                if value == TaskStatus.COMPLETED.value:
                    task.completed_at = datetime.utcnow()
            elif field == "priority" and value:
                value = value.value if hasattr(value, 'value') else value
            
            setattr(task, field, value)
        
        await db.commit()
        await db.refresh(task)
        
        return task
    
    async def delegate_task(
        self,
        db: AsyncSession,
        task_id: int,
        delegate_to: int,
        delegator_id: int,
        notes: Optional[str] = None
    ) -> Optional[Task]:
        """Delegate a task to another user (creates subtask)"""
        # Get original task
        result = await db.execute(
            select(Task).where(Task.id == task_id)
        )
        parent_task = result.scalar_one_or_none()
        
        if not parent_task:
            return None
        
        # Create subtask (delegated task)
        subtask = Task(
            parent_task_id=task_id,
            title=parent_task.title,
            description=f"{parent_task.description or ''}\n\n[Delege Notu]: {notes}" if notes else parent_task.description,
            assigned_to=delegate_to,
            assigned_by=delegator_id,
            # delegated_from removed
            source_type=parent_task.source_type,
            source_decision_id=parent_task.source_decision_id,
            priority=parent_task.priority,
            due_date=parent_task.due_date,
            status=TaskStatus.PENDING.value
        )
        
        db.add(subtask)
        
        # Update parent task status
        parent_task.status = TaskStatus.DELEGATED.value
        
        await db.commit()
        await db.refresh(subtask)
        
        return subtask
    
    async def get_task_by_id(
        self,
        db: AsyncSession,
        task_id: int,
        include_subtasks: bool = True
    ) -> Optional[Task]:
        """Get a task by ID with optional subtasks"""
        query = select(Task).where(Task.id == task_id)
        
        if include_subtasks:
            query = query.options(
                selectinload(Task.subtasks),
                selectinload(Task.assignee),
                selectinload(Task.creator)
            )
        
        result = await db.execute(query)
        return result.scalar_one_or_none()
    
    async def get_user_tasks(
        self,
        db: AsyncSession,
        user_id: int,
        include_delegated: bool = True,
        status_filter: Optional[List[str]] = None
    ) -> List[Task]:
        """Get all tasks assigned to a user"""
        query = select(Task).where(Task.assigned_to == user_id)
        
        if not include_delegated:
            query = query.where(Task.parent_task_id == None)
        
        if status_filter:
            query = query.where(Task.status.in_(status_filter))
        
        query = query.options(
            selectinload(Task.subtasks),
            selectinload(Task.parent_task)
        ).order_by(Task.due_date.asc().nullslast(), Task.priority.desc())
        
        result = await db.execute(query)
        return result.scalars().all()
    
    async def get_delegated_tasks(
        self,
        db: AsyncSession,
        delegator_id: int
    ) -> List[Task]:
        """Get tasks that were delegated by a user"""
        query = (
            select(Task)
            .where(Task.assigned_by == delegator_id)
            .where(Task.parent_task_id != None)
            .options(
                selectinload(Task.assignee),
                selectinload(Task.parent_task)
            )
            .order_by(Task.created_at.desc())
        )
        
        result = await db.execute(query)
        return result.scalars().all()
    
    async def get_task_hierarchy(
        self,
        db: AsyncSession,
        task_id: int
    ) -> dict:
        """Get complete task hierarchy (parent chain and subtasks)"""
        task = await self.get_task_by_id(db, task_id, include_subtasks=True)
        
        if not task:
            return {}
        
        # Build parent chain
        parent_chain = []
        current = task
        while current.parent_task_id:
            parent = await self.get_task_by_id(db, current.parent_task_id, include_subtasks=False)
            if parent:
                parent_chain.insert(0, {
                    "id": parent.id,
                    "title": parent.title,
                    "status": parent.status
                })
                current = parent
            else:
                break
        
        # Build subtask tree recursively
        async def build_subtask_tree(task: Task) -> dict:
            subtasks = []
            for subtask in task.subtasks or []:
                full_subtask = await self.get_task_by_id(db, subtask.id, include_subtasks=True)
                if full_subtask:
                    subtasks.append(await build_subtask_tree(full_subtask))
            
            return {
                "id": task.id,
                "title": task.title,
                "status": task.status,
                "progress": task.progress,
                "assignee_name": task.assignee.full_name if task.assignee else None,
                "due_date": task.due_date.isoformat() if task.due_date else None,
                "subtasks": subtasks
            }
        
        return {
            "parent_chain": parent_chain,
            "task": await build_subtask_tree(task)
        }
    
    async def get_overdue_tasks(
        self,
        db: AsyncSession,
        department_id: Optional[int] = None
    ) -> List[Task]:
        """Get overdue tasks"""
        query = (
            select(Task)
            .where(
                and_(
                    Task.due_date < datetime.utcnow().date(),
                    Task.status.not_in([TaskStatus.COMPLETED.value, TaskStatus.CANCELLED.value])
                )
            )
        )
        
        if department_id:
            query = query.join(User, User.id == Task.assigned_to).where(
                User.department_id == department_id
            )
        
        query = query.options(selectinload(Task.assignee))
        
        result = await db.execute(query)
        return result.scalars().all()
    
    async def get_task_stats(
        self,
        db: AsyncSession,
        user_id: Optional[int] = None,
        department_id: Optional[int] = None
    ) -> dict:
        """Get task statistics"""
        base_query = select(Task)
        
        if user_id:
            base_query = base_query.where(Task.assigned_to == user_id)
        elif department_id:
            base_query = base_query.join(User, User.id == Task.assigned_to).where(
                User.department_id == department_id
            )
        
        result = await db.execute(base_query)
        tasks = result.scalars().all()
        
        total = len(tasks)
        pending = len([t for t in tasks if t.status == TaskStatus.PENDING.value])
        in_progress = len([t for t in tasks if t.status == TaskStatus.IN_PROGRESS.value])
        completed = len([t for t in tasks if t.status == TaskStatus.COMPLETED.value])
        overdue = len([
            t for t in tasks
            if t.due_date and t.due_date < datetime.utcnow().date()
            and t.status not in [TaskStatus.COMPLETED.value, TaskStatus.CANCELLED.value]
        ])
        
        return {
            "total": total,
            "pending": pending,
            "in_progress": in_progress,
            "completed": completed,
            "overdue": overdue,
            "completion_rate": round((completed / total * 100) if total > 0 else 0, 1)
        }
    
    async def delete_task(self, db: AsyncSession, task_id: int) -> bool:
        """Delete a task and its subtasks"""
        task = await self.get_task_by_id(db, task_id, include_subtasks=True)
        
        if not task:
            return False
        
        # Delete subtasks first
        for subtask in task.subtasks or []:
            await self.delete_task(db, subtask.id)
        
        await db.delete(task)
        await db.commit()
        
        return True


# Singleton instance
task_service = TaskService()
