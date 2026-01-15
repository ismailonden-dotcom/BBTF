"""
İstanbul Üniversitesi BBTF - Workload Service
Workload management with effort calculation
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
    def calculate_effort(weekly_hours: float, weight: float) -> float:
        """Calculate effort = weekly_hours * weight_factor"""
        return round(float(weekly_hours) * float(weight), 2)
    
    async def create_workload(
        self,
        db: AsyncSession,
        workload_data: WorkloadCreate,
        assigned_by: int
    ) -> Workload:
        """Create a new workload entry"""
        # Get weight factor
        weight = 1.0
        if workload_data.weight_factor_id:
            result = await db.execute(
                select(WeightFactor).where(WeightFactor.id == workload_data.weight_factor_id)
            )
            weight_factor = result.scalar_one_or_none()
            if weight_factor:
                weight = float(weight_factor.weight)
        
        # Calculate effort
        calculated_effort = self.calculate_effort(workload_data.weekly_hours, weight)
        
        workload = Workload(
            user_id=workload_data.user_id,
            task_name=workload_data.task_name,
            task_type=workload_data.task_type,
            weight_factor_id=workload_data.weight_factor_id,
            weekly_hours=workload_data.weekly_hours,
            calculated_effort=calculated_effort,
            semester=workload_data.semester,
            academic_year=workload_data.academic_year,
            assigned_by=assigned_by,
            notes=workload_data.notes
        )
        
        db.add(workload)
        await db.commit()
        await db.refresh(workload)
        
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
        
        for field, value in update_dict.items():
            setattr(workload, field, value)
        
        # Recalculate effort if hours or weight changed
        if 'weekly_hours' in update_dict or 'weight_factor_id' in update_dict:
            weight = 1.0
            weight_factor_id = update_dict.get('weight_factor_id', workload.weight_factor_id)
            
            if weight_factor_id:
                wf_result = await db.execute(
                    select(WeightFactor).where(WeightFactor.id == weight_factor_id)
                )
                weight_factor = wf_result.scalar_one_or_none()
                if weight_factor:
                    weight = float(weight_factor.weight)
            
            workload.calculated_effort = self.calculate_effort(
                float(workload.weekly_hours),
                weight
            )
        
        await db.commit()
        await db.refresh(workload)
        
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
        return result.scalar_one_or_none()
    
    async def get_user_workloads(
        self,
        db: AsyncSession,
        user_id: int,
        semester: Optional[str] = None,
        academic_year: Optional[str] = None
    ) -> List[Workload]:
        """Get all workloads for a user"""
        query = select(Workload).where(Workload.user_id == user_id)
        
        if semester:
            query = query.where(Workload.semester == semester)
        if academic_year:
            query = query.where(Workload.academic_year == academic_year)
        
        query = query.order_by(Workload.created_at.desc())
        
        result = await db.execute(query)
        return result.scalars().all()
    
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
        
        total_hours = sum(float(w.weekly_hours) for w in workloads)
        total_effort = sum(float(w.calculated_effort or 0) for w in workloads)
        
        return WorkloadSummary(
            user_id=user_id,
            user_name=user.full_name if user else "Bilinmeyen",
            total_hours=total_hours,
            total_effort=total_effort,
            task_count=len(workloads),
            workloads=[w for w in workloads]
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
            .join(User, User.id == Workload.user_id)
            .where(User.department_id == department_id)
        )
        
        if semester:
            query = query.where(Workload.semester == semester)
        if academic_year:
            query = query.where(Workload.academic_year == academic_year)
        
        result = await db.execute(query)
        return result.scalars().all()
    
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
