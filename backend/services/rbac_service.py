"""
İstanbul Üniversitesi BBTF - RBAC Service
Role-Based Access Control with hierarchical permissions
"""

from typing import List, Optional, Callable
from functools import wraps
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from models import User, Role, Department


# Permission definitions
PERMISSIONS = {
    "workload": ["read", "write", "delete", "audit"],
    "meetings": ["read", "write", "delete", "manage_decisions"],
    "tasks": ["read", "write", "delete", "delegate"],
    "documents": ["read", "write", "delete", "approve"],
    "users": ["read", "write", "delete", "manage_roles"],
    "departments": ["read", "write", "delete"],
    "reports": ["read", "export"],
    "ai_features": ["semantic_search", "task_extraction", "document_generation"]
}


# Default role permissions
DEFAULT_ROLE_PERMISSIONS = {
    "Dekan": {
        "workload": ["read", "audit"],
        "meetings": ["read", "write", "manage_decisions"],
        "tasks": ["read", "write", "delegate"],
        "documents": ["read", "write", "approve"],
        "users": ["read", "write", "manage_roles"],
        "departments": ["read", "write"],
        "reports": ["read", "export"],
        "ai_features": ["semantic_search", "task_extraction", "document_generation"]
    },
    "Dekan Yardımcısı": {
        "workload": ["read", "audit"],
        "meetings": ["read", "write", "manage_decisions"],
        "tasks": ["read", "write", "delegate"],
        "documents": ["read", "write"],
        "users": ["read"],
        "departments": ["read"],
        "reports": ["read", "export"],
        "ai_features": ["semantic_search", "task_extraction", "document_generation"]
    },
    "Bölüm Başkanı": {
        "workload": ["read", "write"],  # Only for own department
        "meetings": ["read", "write", "manage_decisions"],
        "tasks": ["read", "write", "delegate"],
        "documents": ["read", "write"],
        "users": ["read"],
        "departments": ["read"],
        "reports": ["read", "export"],
        "ai_features": ["semantic_search", "task_extraction", "document_generation"]
    },
    "Bölüm Başkan Yardımcısı": {
        "workload": ["read", "write"],
        "meetings": ["read", "write"],
        "tasks": ["read", "write", "delegate"],
        "documents": ["read", "write"],
        "users": ["read"],
        "departments": ["read"],
        "reports": ["read"],
        "ai_features": ["semantic_search", "task_extraction"]
    },
    "Baş Asistan": {
        "workload": ["read", "write"],
        "meetings": ["read", "write"],
        "tasks": ["read", "write", "delegate"],
        "documents": ["read", "write"],
        "users": ["read"],
        "departments": ["read"],
        "reports": ["read"],
        "ai_features": ["semantic_search"]
    },
    "Personel": {
        "workload": ["read"],  # Only own workload
        "meetings": ["read"],
        "tasks": ["read", "write"],  # Only own tasks
        "documents": ["read"],
        "users": ["read"],  # Limited view
        "departments": ["read"],
        "reports": ["read"],  # Own reports only
        "ai_features": ["semantic_search"]
    }
}


class RBACService:
    """Role-Based Access Control Service"""
    
    @staticmethod
    def get_hierarchy_level(role_name: str) -> int:
        """Get hierarchy level for a role (lower = higher authority)"""
        hierarchy = {
            "Dekan": 1,
            "Dekan Yardımcısı": 2,
            "Bölüm Başkanı": 3,
            "Bölüm Başkan Yardımcısı": 4,
            "Baş Asistan": 5,
            "Personel": 6
        }
        return hierarchy.get(role_name, 99)
    
    @staticmethod
    def can_view_department(user: User, target_department_id: int) -> bool:
        """Check if user can view a department's data"""
        if not user.role:
            return False
        
        hierarchy_level = RBACService.get_hierarchy_level(user.role.name)
        
        # Dekan and Dekan Yrd can view all departments
        if hierarchy_level <= 2:
            return True
        
        # Others can only view their own department
        return user.department_id == target_department_id
    
    @staticmethod
    def can_manage_user(user: User, target_user: User) -> bool:
        """Check if user can manage another user"""
        # Use role_id based hierarchy since relationships are pruned
        # role_id typically maps: 1=Dekan, 2=Dekan Yrd, 3=Bölüm Başkanı, 4=Bölüm Bşk Yrd, 5=Baş Asistan, 6=Personel
        user_role_id = user.role_id or 99
        target_role_id = target_user.role_id or 99
        
        # Dekan (1) ve Dekan Yrd (2) herkesi yönetebilir
        if user_role_id <= 2:
            return True
        
        # Bölüm Başkanı (3) sadece kendi bölümündeki düşük rolleri yönetebilir
        if user_role_id == 3:
            if user.department_id != target_user.department_id:
                return False
            # Sadece yardımcı (4) ve personel (6) atayabilir
            return target_role_id in [4, 5, 6]
        
        # Bölüm Başkan Yardımcısı (4) rol atayamaz
        return False
    
    @staticmethod
    def has_permission(user: User, resource: str, action: str) -> bool:
        """Check if user has a specific permission"""
        if not user.role:
            return False
        
        permissions = user.role.permissions or DEFAULT_ROLE_PERMISSIONS.get(user.role.name, {})
        resource_permissions = permissions.get(resource, [])
        
        return action in resource_permissions
    
    @staticmethod
    def get_viewable_user_ids(user: User, db_users: List[User]) -> List[int]:
        """Get list of user IDs that the current user can view"""
        if not user.role:
            return [user.id]
        
        hierarchy_level = RBACService.get_hierarchy_level(user.role.name)
        
        # Dekan can view all
        if hierarchy_level <= 2:
            return [u.id for u in db_users]
        
        # Bölüm Başkanı can view department members
        if hierarchy_level <= 4:
            return [u.id for u in db_users if u.department_id == user.department_id]
        
        # Personnel can only view themselves
        return [user.id]
    
    @staticmethod
    def filter_by_access(user: User, items: List, department_field: str = "department_id") -> List:
        """Filter a list of items based on user's access level"""
        if not user.role:
            return []
        
        hierarchy_level = RBACService.get_hierarchy_level(user.role.name)
        
        # Dekan can see all
        if hierarchy_level <= 2:
            return items
        
        # Others can only see their department's items
        return [item for item in items if getattr(item, department_field, None) == user.department_id]
    
    @staticmethod
    def can_edit_workload(user: User, target_user: User) -> bool:
        """Check if user can edit workload for a target user"""
        if not user.role:
            return False
        
        hierarchy_level = RBACService.get_hierarchy_level(user.role.name)
        
        # Dekan: Read-only (audit mode)
        if hierarchy_level <= 2:
            return False
        
        # Bölüm Başkanı & Yrd: Can edit for their department
        if hierarchy_level in [3, 4]:
            return user.department_id == target_user.department_id
            
        # Baş Asistan: Can edit for Research Assistants in their department
        if hierarchy_level == 5:
            if user.department_id != target_user.department_id:
                return False
            # Check title for "Araştırma Görevlisi" (case insensitive)
            title = (target_user.title or "").lower()
            return "araştırma görevlisi" in title or "arş. gör" in title
        
        return False
    
    @staticmethod
    def can_delegate_task(user: User, target_user: User) -> bool:
        """Check if user can delegate a task to target user"""
        if not user.role or not target_user.role:
            return False
        
        user_level = RBACService.get_hierarchy_level(user.role.name)
        target_level = RBACService.get_hierarchy_level(target_user.role.name)
        
        # Can only delegate to lower hierarchy
        if user_level >= target_level:
            return False
        
        # Must be in same department (except for Dekan/Dekan Yrd)
        if user_level > 2 and user.department_id != target_user.department_id:
            return False
        
        return True


def require_permission(resource: str, action: str):
    """Decorator to require a specific permission"""
    def decorator(func: Callable):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            # Get current_user from kwargs
            current_user = kwargs.get("current_user")
            if not current_user:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Kimlik doğrulaması gerekli"
                )
            
            if not RBACService.has_permission(current_user, resource, action):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Bu işlem için yetkiniz yok: {resource}.{action}"
                )
            
            return await func(*args, **kwargs)
        return wrapper
    return decorator


def require_hierarchy_level(max_level: int):
    """Decorator to require a minimum hierarchy level"""
    def decorator(func: Callable):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            current_user = kwargs.get("current_user")
            if not current_user:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Kimlik doğrulaması gerekli"
                )
            
            user_level = RBACService.get_hierarchy_level(
                current_user.role.name if current_user.role else "Personel"
            )
            
            if user_level > max_level:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Bu işlem için yetki seviyeniz yetersiz"
                )
            
            return await func(*args, **kwargs)
        return wrapper
    return decorator


rbac_service = RBACService()
