"""
İstanbul Üniversitesi BBTF - Users Router
"""

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from typing import Optional, List

from database import get_db
from models import User, Role, Department
from schemas import (
    UserResponse, UserUpdate, UserListResponse,
    RoleResponse, DepartmentResponse, PaginationParams
)
from services.rbac_service import RBACService, require_permission

router = APIRouter(prefix="/users", tags=["Users"])


async def get_current_user_dependency(db: AsyncSession = Depends(get_db)) -> User:
    """Placeholder for current user dependency - will be properly implemented"""
    # In production, this would decode JWT and get user
    result = await db.execute(select(User).limit(1))
    return result.scalar_one_or_none()


@router.get("/me", response_model=UserResponse)
async def get_current_user(
    current_user: User = Depends(get_current_user_dependency),
    db: AsyncSession = Depends(get_db)
):
    """Get current user profile"""
    if not current_user:
        raise HTTPException(status_code=401, detail="Giriş yapılmamış")
    
    # Load relationships
    if current_user.role_id:
        role_result = await db.execute(select(Role).where(Role.id == current_user.role_id))
        role = role_result.scalar_one_or_none()
        role_name = role.name if role else None
    else:
        role_name = None
    
    if current_user.department_id:
        dept_result = await db.execute(select(Department).where(Department.id == current_user.department_id))
        dept = dept_result.scalar_one_or_none()
        dept_name = dept.name if dept else None
    else:
        dept_name = None
    
    return UserResponse(
        id=current_user.id,
        email=current_user.email,
        full_name=current_user.full_name,
        title=current_user.title,
        role_id=current_user.role_id,
        department_id=current_user.department_id,
        dynamic_roles=current_user.dynamic_roles or [],
        is_active=current_user.is_active,
        last_login=current_user.last_login,
        created_at=current_user.created_at,
        role_name=role_name,
        department_name=dept_name
    )


@router.get("", response_model=UserListResponse)
async def list_users(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    department_id: Optional[int] = None,
    role_id: Optional[int] = None,
    search: Optional[str] = None,
    current_user: User = Depends(get_current_user_dependency),
    db: AsyncSession = Depends(get_db)
):
    """List users with filtering and pagination"""
    query = select(User).where(User.is_active == True)
    
    # Apply RBAC filtering
    if current_user and current_user.role:
        hierarchy_level = RBACService.get_hierarchy_level(current_user.role.name)
        
        # Non-admin users can only see their department
        if hierarchy_level > 2:
            query = query.where(User.department_id == current_user.department_id)
    
    # Apply filters
    if department_id:
        query = query.where(User.department_id == department_id)
    if role_id:
        query = query.where(User.role_id == role_id)
    if search:
        query = query.where(
            User.full_name.ilike(f"%{search}%") | User.email.ilike(f"%{search}%")
        )
    
    # Count total
    count_result = await db.execute(select(User.id).where(User.is_active == True))
    total = len(count_result.scalars().all())
    
    # Pagination
    offset = (page - 1) * page_size
    query = query.offset(offset).limit(page_size).order_by(User.full_name)
    
    result = await db.execute(query)
    users = result.scalars().all()
    
    user_responses = []
    for user in users:
        user_responses.append(UserResponse(
            id=user.id,
            email=user.email,
            full_name=user.full_name,
            title=user.title,
            role_id=user.role_id,
            department_id=user.department_id,
            dynamic_roles=user.dynamic_roles or [],
            is_active=user.is_active,
            last_login=user.last_login,
            created_at=user.created_at
        ))
    
    return UserListResponse(
        users=user_responses,
        total=total,
        page=page,
        page_size=page_size
    )


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(
    user_id: int,
    current_user: User = Depends(get_current_user_dependency),
    db: AsyncSession = Depends(get_db)
):
    """Get a specific user"""
    result = await db.execute(
        select(User)
        .options(selectinload(User.role), selectinload(User.department))
        .where(User.id == user_id)
    )
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı")
    
    # Check access permission
    if current_user and current_user.role:
        if not RBACService.can_view_department(current_user, user.department_id):
            raise HTTPException(status_code=403, detail="Bu kullanıcıyı görme yetkiniz yok")
    
    return UserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        title=user.title,
        role_id=user.role_id,
        department_id=user.department_id,
        dynamic_roles=user.dynamic_roles or [],
        is_active=user.is_active,
        last_login=user.last_login,
        created_at=user.created_at,
        role_name=user.role.name if user.role else None,
        department_name=user.department.name if user.department else None
    )


@router.put("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: int,
    update_data: UserUpdate,
    current_user: User = Depends(get_current_user_dependency),
    db: AsyncSession = Depends(get_db)
):
    """Update a user"""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı")
    
    # Check permission
    if current_user and user.id != current_user.id:
        if not RBACService.can_manage_user(current_user, user):
            raise HTTPException(status_code=403, detail="Bu kullanıcıyı düzenleme yetkiniz yok")
    
    update_dict = update_data.model_dump(exclude_unset=True)
    for field, value in update_dict.items():
        setattr(user, field, value)
    
    await db.commit()
    await db.refresh(user)
    
    return UserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        title=user.title,
        role_id=user.role_id,
        department_id=user.department_id,
        dynamic_roles=user.dynamic_roles or [],
        is_active=user.is_active,
        last_login=user.last_login,
        created_at=user.created_at
    )


# ============== Roles ==============

@router.get("/roles/list", response_model=List[RoleResponse])
async def list_roles(db: AsyncSession = Depends(get_db)):
    """List all roles"""
    result = await db.execute(select(Role).order_by(Role.hierarchy_level))
    roles = result.scalars().all()
    
    return [RoleResponse(
        id=role.id,
        name=role.name,
        hierarchy_level=role.hierarchy_level,
        permissions=role.permissions,
        description=role.description,
        created_at=role.created_at
    ) for role in roles]


# ============== Departments ==============

@router.get("/departments/list", response_model=List[DepartmentResponse])
async def list_departments(db: AsyncSession = Depends(get_db)):
    """List all departments"""
    result = await db.execute(select(Department).order_by(Department.name))
    departments = result.scalars().all()
    
    return [DepartmentResponse(
        id=dept.id,
        name=dept.name,
        code=dept.code,
        head_id=dept.head_id,
        created_at=dept.created_at
    ) for dept in departments]
