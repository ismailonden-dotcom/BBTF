"""
İstanbul Üniversitesi BBTF
AI Tabanlı Akademik Yönetim, İş Yükü ve Karar Destek Sistemi
FastAPI Main Application
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os

from config import settings
from database import init_db, close_db
from routers import (
    auth_router, users_router, workloads_router,
    meetings_router, tasks_router, documents_router, calendar_router
)
from routers.announcements import router as announcements_router
from routers.assistant_tasks import router as assistant_tasks_router
from routers.academic_terms import router as academic_terms_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    await init_db()
    os.makedirs("uploads/meetings", exist_ok=True)
    yield
    # Shutdown
    await close_db()


app = FastAPI(
    title="BBTF Akademik Yönetim Sistemi",
    description="İstanbul Üniversitesi Bilgisayar ve Bilişim Teknolojileri Fakültesi AI Tabanlı Akademik Yönetim Sistemi",
    version="1.0.0",
    lifespan=lifespan
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        "https://bbtfyonetim.vercel.app"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Static files for uploads
if os.path.exists("uploads"):
    app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

# Include routers
app.include_router(auth_router, prefix="/api")
app.include_router(users_router, prefix="/api")
app.include_router(workloads_router, prefix="/api")
app.include_router(meetings_router, prefix="/api")
app.include_router(tasks_router, prefix="/api")
app.include_router(documents_router, prefix="/api")
app.include_router(calendar_router, prefix="/api")
app.include_router(announcements_router, prefix="/api")
app.include_router(assistant_tasks_router, prefix="/api")
app.include_router(academic_terms_router, prefix="/api")


@app.get("/")
async def root():
    return {
        "message": "BBTF Akademik Yönetim Sistemi API",
        "version": "1.0.0",
        "docs": "/docs"
    }


@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "service": "BBTF API"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=settings.DEBUG)
