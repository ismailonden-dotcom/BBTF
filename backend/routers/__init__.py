"""Routers package initialization"""
from routers.auth import router as auth_router
from routers.users import router as users_router
from routers.workloads import router as workloads_router
from routers.meetings import router as meetings_router
from routers.tasks import router as tasks_router
from routers.documents import router as documents_router
from routers.calendar import router as calendar_router
from routers.academic_terms import router as academic_terms_router
