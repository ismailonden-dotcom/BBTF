"""
İstanbul Üniversitesi BBTF - Workload Service
Workload management with detailed effort calculation
"""

from typing import List, Optional, Dict
from decimal import Decimal
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from sqlalchemy.orm import selectinload

from models import Workload, WeightFactor, User, Department
from schemas import WorkloadCreate, WorkloadUpdate, WorkloadSummary, DepartmentWorkloadReport
from services.rbac_service import RBACService


class WorkloadService:
    """Service for workload management and effort calculation"""
    
    @staticmethod
    def calculate_effort(frequency: int, duration: float, difficulty: int) -> float:
        """
        Calculate total effort score.
        Formula: Frequency * Duration * Difficulty
        Duration is typically in hours.
        """
        return round(float(frequency) * float(duration) * float(difficulty), 2)
    
    async def create_workload(
        self,
        db: AsyncSession,
        workload_data: WorkloadCreate,
        assigned_by: int
    ) -> Workload:
        """Create a new workload entry"""
        
        # Defaults if not provided in data (though schemas defaults handle this)
        freq = workload_data.frequency if workload_data.frequency else 1
        dur = workload_data.duration if workload_data.duration else 0.0
        diff = workload_data.difficulty if workload_data.difficulty else 1
        
        # Calculate weekly hours automatically
        weekly_hours = float(freq) * float(dur)
        
        # Calculate effort for return (not stored directly in DB, usually computed on read)
        calculated_effort = self.calculate_effort(freq, dur, diff)
        
        workload = Workload(
            user_id=workload_data.user_id,
            task_name=workload_data.task_name,
            task_type=workload_data.task_type,
            weight_factor_id=workload_data.weight_factor_id,
            
            # New Detailed Fields
            frequency=freq,
            duration=dur,
            difficulty=diff,
            
            weekly_hours=weekly_hours,
            
            semester=workload_data.semester,
            academic_year=workload_data.academic_year,
            created_by=assigned_by,
            notes=workload_data.notes
        )
        
        db.add(workload)
        await db.commit()
        await db.refresh(workload)
        
        # Attach calculated effort for response
        workload.calculated_effort = calculated_effort
        return workload
    
    async def update_workload(
        self,
        db: AsyncSession,
        workload_id: int,
        update_data: WorkloadUpdate
    ) -> Optional[Workload]:
        """Update a workload entry"""
        result = await db.execute(
            select(Workload).where(Workload.id == workload_id)
        )
        workload = result.scalar_one_or_none()
        
        if not workload:
            return None
        
        update_dict = update_data.model_dump(exclude_unset=True)
        
        # Update fields
        for field, value in update_dict.items():
            setattr(workload, field, value)
            
        # Recalculate derived fields if necessary
        # We need current values from object if not in update_dict
        current_freq = update_dict.get('frequency', workload.frequency) or 1
        current_dur = update_dict.get('duration', workload.duration) or 0.0
        current_diff = update_dict.get('difficulty', workload.difficulty) or 1
        
        # Auto-update weekly_hours if it wasn't manually overridden (or always override it?)
        # For this logic, let's always keep weekly_hours in sync with freq * duration
        workload.weekly_hours = float(current_freq) * float(current_dur)
        
        await db.commit()
        await db.refresh(workload)
        
        # Set transient prop
        workload.calculated_effort = self.calculate_effort(current_freq, current_dur, current_diff)
        
        return workload
    
    async def delete_workload(self, db: AsyncSession, workload_id: int) -> bool:
        """Delete a workload entry"""
        result = await db.execute(
            select(Workload).where(Workload.id == workload_id)
        )
        workload = result.scalar_one_or_none()
        
        if not workload:
            return False
        
        await db.delete(workload)
        await db.commit()
        
        return True
    
    async def get_workload_by_id(self, db: AsyncSession, workload_id: int) -> Optional[Workload]:
        """Get a workload by ID"""
        result = await db.execute(
            select(Workload)
            .options(selectinload(Workload.user), selectinload(Workload.weight_factor))
            .where(Workload.id == workload_id)
        )
        workload = result.scalar_one_or_none()
        if workload:
             # Default to 1/0 if None to avoid errors
            f = workload.frequency or 1
            d = workload.duration or 0.0
            diff = workload.difficulty or 1
            workload.calculated_effort = self.calculate_effort(f, d, diff)
            
        return workload
    
    async def get_user_workloads(
        self,
        db: AsyncSession,
        user_id: int,
        semester: Optional[str] = None,
        academic_year: Optional[str] = None
    ) -> List[Workload]:
        """Get all workloads for a user"""
        query = (
            select(Workload)
            .options(selectinload(Workload.weight_factor))
            .where(Workload.user_id == user_id)
        )
        
        if semester:
            query = query.where(Workload.semester == semester)
        if academic_year:
            query = query.where(Workload.academic_year == academic_year)
        
        query = query.order_by(Workload.created_at.desc())
        
        result = await db.execute(query)
        workloads = result.scalars().all()
        
        # Calculate effort dynamically
        for w in workloads:
            f = w.frequency or 1
            d = w.duration or 0.0
            diff = w.difficulty or 1
            w.calculated_effort = self.calculate_effort(f, d, diff)
            
        return workloads
    
    async def get_user_workload_summary(
        self,
        db: AsyncSession,
        user_id: int,
        semester: Optional[str] = None,
        academic_year: Optional[str] = None
    ) -> WorkloadSummary:
        """Get workload summary for a user"""
        user_result = await db.execute(select(User).where(User.id == user_id))
        user = user_result.scalar_one_or_none()
        
        workloads = await self.get_user_workloads(db, user_id, semester, academic_year)
        
        total_hours = sum(float(w.weekly_hours or 0) for w in workloads)
        total_effort = sum(float(w.calculated_effort or 0) for w in workloads)
        
        return WorkloadSummary(
            user_id=user_id,
            user_name=user.full_name if user else "Bilinmeyen",
            total_hours=total_hours,
            total_effort=total_effort,
            task_count=len(workloads),
            workloads=[
                {
                    "id": w.id,
                    "user_id": w.user_id,
                    "task_name": w.task_name,
                    "task_type": w.task_type,
                    "weight_factor_id": w.weight_factor_id,
                    "frequency": w.frequency,
                    "duration": w.duration,
                    "difficulty": w.difficulty,
                    "weekly_hours": float(w.weekly_hours or 0),
                    "calculated_effort": float(w.calculated_effort) if w.calculated_effort else 0.0,
                    "semester": w.semester,
                    "academic_year": w.academic_year,
                    "assigned_by": w.assigned_by,
                    "notes": w.notes,
                    "created_at": w.created_at,
                    "updated_at": w.updated_at
                } for w in workloads
            ]
        )
    
    async def get_department_workloads(
        self,
        db: AsyncSession,
        department_id: int,
        semester: Optional[str] = None,
        academic_year: Optional[str] = None
    ) -> List[Workload]:
        """Get all workloads for a department"""
        query = (
            select(Workload)
            .options(selectinload(Workload.weight_factor))
            .join(User, User.id == Workload.user_id)
            .where(User.department_id == department_id)
        )
        
        if semester:
            query = query.where(Workload.semester == semester)
        if academic_year:
            query = query.where(Workload.academic_year == academic_year)
        
        result = await db.execute(query)
        workloads = result.scalars().all()
        
        # Calculate effort dynamically
        for w in workloads:
            f = w.frequency or 1
            d = w.duration or 0.0
            diff = w.difficulty or 1
            w.calculated_effort = self.calculate_effort(f, d, diff)
            
        return workloads
    
    async def get_department_workload_report(
        self,
        db: AsyncSession,
        department_id: int,
        semester: Optional[str] = None,
        academic_year: Optional[str] = None
    ) -> DepartmentWorkloadReport:
        """Get comprehensive workload report for a department"""
        # Get department info
        dept_result = await db.execute(
            select(Department).where(Department.id == department_id)
        )
        department = dept_result.scalar_one_or_none()
        
        # Get all users in department
        users_result = await db.execute(
            select(User).where(
                and_(User.department_id == department_id, User.is_active == True)
            )
        )
        users = users_result.scalars().all()
        
        # Get workload summaries for each user
        user_summaries = []
        total_hours = 0
        total_effort = 0
        
        for user in users:
            summary = await self.get_user_workload_summary(
                db, user.id, semester, academic_year
            )
            user_summaries.append(summary)
            total_hours += summary.total_hours
            total_effort += summary.total_effort
        
        avg_effort = total_effort / len(users) if users else 0
        
        return DepartmentWorkloadReport(
            department_id=department_id,
            department_name=department.name if department else "Bilinmeyen",
            total_users=len(users),
            total_hours=total_hours,
            average_effort_per_user=round(avg_effort, 2),
            users=user_summaries
        )
    
    async def get_faculty_workload_report(
        self,
        db: AsyncSession,
        semester: Optional[str] = None,
        academic_year: Optional[str] = None
    ) -> List[DepartmentWorkloadReport]:
        """Get workload report for entire faculty (all departments)"""
        dept_result = await db.execute(select(Department))
        departments = dept_result.scalars().all()
        
        reports = []
        for dept in departments:
            report = await self.get_department_workload_report(
                db, dept.id, semester, academic_year
            )
            reports.append(report)
        
        return reports
    
    async def check_workload_balance(
        self,
        db: AsyncSession,
        department_id: int,
        threshold_percent: float = 20.0
    ) -> Dict:
        """Check workload balance within a department"""
        report = await self.get_department_workload_report(db, department_id)
        
        if not report.users:
            return {"balanced": True, "issues": []}
        
        avg_effort = report.average_effort_per_user
        issues = []
        
        for user_summary in report.users:
            if avg_effort > 0:
                deviation = ((user_summary.total_effort - avg_effort) / avg_effort) * 100
                
                if abs(deviation) > threshold_percent:
                    status = "yüksek" if deviation > 0 else "düşük"
                    issues.append({
                        "user_id": user_summary.user_id,
                        "user_name": user_summary.user_name,
                        "effort": user_summary.total_effort,
                        "deviation_percent": round(deviation, 1),
                        "status": status
                    })
        
        return {
            "balanced": len(issues) == 0,
            "average_effort": avg_effort,
            "issues": issues
        }


# Singleton instance
workload_service = WorkloadService()
