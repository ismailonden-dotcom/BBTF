"""
İstanbul Üniversitesi BBTF - Workloads Router
"""

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import Optional, List

from database import get_db
from models import User, Workload, WeightFactor
from schemas import (
    WorkloadCreate, WorkloadUpdate, WorkloadResponse,
    WorkloadSummary, DepartmentWorkloadReport,
    WeightFactorCreate, WeightFactorResponse
)
from services.workload_service import workload_service
from services.rbac_service import RBACService

router = APIRouter(prefix="/workloads", tags=["Workloads"])


async def get_current_user_dependency(db: AsyncSession = Depends(get_db)) -> User:
    """Placeholder for current user dependency"""
    result = await db.execute(select(User).limit(1))
    return result.scalar_one_or_none()


@router.post("", response_model=WorkloadResponse, status_code=status.HTTP_201_CREATED)
async def create_workload(
    workload_data: WorkloadCreate,
    current_user: User = Depends(get_current_user_dependency),
    db: AsyncSession = Depends(get_db)
):
    """Create a new workload entry"""
    # Get target user to check department
    target_result = await db.execute(select(User).where(User.id == workload_data.user_id))
    target_user = target_result.scalar_one_or_none()
    
    if not target_user:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı")
    
    # Check permission
    if current_user and current_user.role:
        if not RBACService.can_edit_workload(current_user, workload_data.user_id, target_user.department_id):
            raise HTTPException(
                status_code=403,
                detail="Bu kullanıcının iş yükünü düzenleme yetkiniz yok"
            )
    
    workload = await workload_service.create_workload(
        db, workload_data, current_user.id if current_user else None
    )
    
    return WorkloadResponse(
        id=workload.id,
        user_id=workload.user_id,
        task_name=workload.task_name,
        task_type=workload.task_type,
        weight_factor_id=workload.weight_factor_id,
        weekly_hours=float(workload.weekly_hours),
        calculated_effort=float(workload.calculated_effort) if workload.calculated_effort else None,
        semester=workload.semester,
        academic_year=workload.academic_year,
        assigned_by=workload.assigned_by,
        notes=workload.notes,
        created_at=workload.created_at,
        updated_at=workload.updated_at
    )


@router.get("", response_model=List[WorkloadResponse])
async def list_workloads(
    user_id: Optional[int] = None,
    department_id: Optional[int] = None,
    semester: Optional[str] = None,
    academic_year: Optional[str] = None,
    current_user: User = Depends(get_current_user_dependency),
    db: AsyncSession = Depends(get_db)
):
    """List workloads with filtering"""
    if user_id:
        workloads = await workload_service.get_user_workloads(db, user_id, semester, academic_year)
    elif department_id:
        workloads = await workload_service.get_department_workloads(db, department_id, semester, academic_year)
    else:
        # Default to current user's workloads
        if current_user:
            workloads = await workload_service.get_user_workloads(db, current_user.id, semester, academic_year)
        else:
            workloads = []
    
    return [WorkloadResponse(
        id=w.id,
        user_id=w.user_id,
        task_name=w.task_name,
        task_type=w.task_type,
        weight_factor_id=w.weight_factor_id,
        weekly_hours=float(w.weekly_hours),
        calculated_effort=float(w.calculated_effort) if w.calculated_effort else None,
        semester=w.semester,
        academic_year=w.academic_year,
        assigned_by=w.assigned_by,
        notes=w.notes,
        created_at=w.created_at,
        updated_at=w.updated_at
    ) for w in workloads]


@router.get("/summary/{user_id}", response_model=WorkloadSummary)
async def get_user_workload_summary(
    user_id: int,
    semester: Optional[str] = None,
    academic_year: Optional[str] = None,
    db: AsyncSession = Depends(get_db)
):
    """Get workload summary for a user"""
    summary = await workload_service.get_user_workload_summary(db, user_id, semester, academic_year)
    return summary


@router.get("/department/{department_id}/report", response_model=DepartmentWorkloadReport)
async def get_department_workload_report(
    department_id: int,
    semester: Optional[str] = None,
    academic_year: Optional[str] = None,
    current_user: User = Depends(get_current_user_dependency),
    db: AsyncSession = Depends(get_db)
):
    """Get comprehensive workload report for a department"""
    # Check access
    if current_user and current_user.role:
        if not RBACService.can_view_department(current_user, department_id):
            raise HTTPException(status_code=403, detail="Bu bölümü görme yetkiniz yok")
    
    report = await workload_service.get_department_workload_report(db, department_id, semester, academic_year)
    return report


@router.get("/faculty/report", response_model=List[DepartmentWorkloadReport])
async def get_faculty_workload_report(
    semester: Optional[str] = None,
    academic_year: Optional[str] = None,
    current_user: User = Depends(get_current_user_dependency),
    db: AsyncSession = Depends(get_db)
):
    """Get workload report for entire faculty (Dekan only)"""
    if current_user and current_user.role:
        hierarchy_level = RBACService.get_hierarchy_level(current_user.role.name)
        if hierarchy_level > 2:
            raise HTTPException(status_code=403, detail="Fakülte raporunu görme yetkiniz yok")
    
    reports = await workload_service.get_faculty_workload_report(db, semester, academic_year)
    return reports


@router.put("/{workload_id}", response_model=WorkloadResponse)
async def update_workload(
    workload_id: int,
    update_data: WorkloadUpdate,
    current_user: User = Depends(get_current_user_dependency),
    db: AsyncSession = Depends(get_db)
):
    """Update a workload entry"""
    workload = await workload_service.get_workload_by_id(db, workload_id)
    
    if not workload:
        raise HTTPException(status_code=404, detail="İş yükü bulunamadı")
    
    # Get user's department for permission check
    user_result = await db.execute(select(User).where(User.id == workload.user_id))
    target_user = user_result.scalar_one_or_none()
    
    if current_user and current_user.role and target_user:
        if not RBACService.can_edit_workload(current_user, workload.user_id, target_user.department_id):
            raise HTTPException(status_code=403, detail="Bu iş yükünü düzenleme yetkiniz yok")
    
    updated = await workload_service.update_workload(db, workload_id, update_data)
    
    return WorkloadResponse(
        id=updated.id,
        user_id=updated.user_id,
        task_name=updated.task_name,
        task_type=updated.task_type,
        weight_factor_id=updated.weight_factor_id,
        weekly_hours=float(updated.weekly_hours),
        calculated_effort=float(updated.calculated_effort) if updated.calculated_effort else None,
        semester=updated.semester,
        academic_year=updated.academic_year,
        assigned_by=updated.assigned_by,
        notes=updated.notes,
        created_at=updated.created_at,
        updated_at=updated.updated_at
    )


@router.delete("/{workload_id}")
async def delete_workload(
    workload_id: int,
    current_user: User = Depends(get_current_user_dependency),
    db: AsyncSession = Depends(get_db)
):
    """Delete a workload entry"""
    success = await workload_service.delete_workload(db, workload_id)
    
    if not success:
        raise HTTPException(status_code=404, detail="İş yükü bulunamadı")
    
    return {"success": True, "message": "İş yükü silindi"}


# ============== Weight Factors ==============

@router.get("/weight-factors", response_model=List[WeightFactorResponse])
async def list_weight_factors(db: AsyncSession = Depends(get_db)):
    """List all weight factors"""
    result = await db.execute(select(WeightFactor).where(WeightFactor.is_active == True))
    factors = result.scalars().all()
    
    return [WeightFactorResponse(
        id=f.id,
        task_type=f.task_type,
        weight=float(f.weight),
        description=f.description,
        is_active=f.is_active,
        created_at=f.created_at
    ) for f in factors]


@router.post("/weight-factors", response_model=WeightFactorResponse, status_code=status.HTTP_201_CREATED)
async def create_weight_factor(
    factor_data: WeightFactorCreate,
    db: AsyncSession = Depends(get_db)
):
    """Create a new weight factor"""
    factor = WeightFactor(
        task_type=factor_data.task_type,
        weight=factor_data.weight,
        description=factor_data.description
    )
    
    db.add(factor)
    await db.commit()
    await db.refresh(factor)
    
    return WeightFactorResponse(
        id=factor.id,
        task_type=factor.task_type,
        weight=float(factor.weight),
        description=factor.description,
        is_active=factor.is_active,
        created_at=factor.created_at
    )
