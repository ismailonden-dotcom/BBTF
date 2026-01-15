"""
İstanbul Üniversitesi BBTF - Documents Router
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import Optional, List

from database import get_db
from models import User, OfficialDocument
from schemas import OfficialDocumentCreate, OfficialDocumentUpdate, OfficialDocumentResponse, DocumentGenerateRequest
from services.document_service import document_service

router = APIRouter(prefix="/documents", tags=["Documents"])


async def get_current_user_dependency(db: AsyncSession = Depends(get_db)) -> User:
    result = await db.execute(select(User).limit(1))
    return result.scalar_one_or_none()


@router.post("", response_model=OfficialDocumentResponse, status_code=status.HTTP_201_CREATED)
async def create_document(doc_data: OfficialDocumentCreate, current_user: User = Depends(get_current_user_dependency), db: AsyncSession = Depends(get_db)):
    document = await document_service.create_document(db, doc_data, current_user.id if current_user else None)
    return OfficialDocumentResponse(
        id=document.id, document_number=document.document_number, document_date=document.document_date,
        subject=document.subject, content=document.content, source_decision_id=document.source_decision_id,
        template_type=document.template_type, created_by=document.created_by, approved_by=document.approved_by,
        status=document.status, file_path=document.file_path, created_at=document.created_at
    )


@router.post("/generate", response_model=OfficialDocumentResponse)
async def generate_document_from_decision(gen_data: DocumentGenerateRequest, current_user: User = Depends(get_current_user_dependency), db: AsyncSession = Depends(get_db)):
    try:
        document = await document_service.generate_document_from_decision(
            db, gen_data.decision_id, gen_data.template_type, current_user.id if current_user else None,
            {"additional_context": gen_data.additional_context} if gen_data.additional_context else None
        )
        return OfficialDocumentResponse(
            id=document.id, document_number=document.document_number, document_date=document.document_date,
            subject=document.subject, content=document.content, source_decision_id=document.source_decision_id,
            template_type=document.template_type, created_by=document.created_by, approved_by=document.approved_by,
            status=document.status, file_path=document.file_path, created_at=document.created_at
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("", response_model=List[OfficialDocumentResponse])
async def list_documents(status: Optional[str] = None, template_type: Optional[str] = None, 
                        current_user: User = Depends(get_current_user_dependency), db: AsyncSession = Depends(get_db)):
    documents = await document_service.get_documents(db, current_user.id if current_user else None, status, template_type)
    return [OfficialDocumentResponse(
        id=d.id, document_number=d.document_number, document_date=d.document_date, subject=d.subject,
        content=d.content, source_decision_id=d.source_decision_id, template_type=d.template_type,
        created_by=d.created_by, approved_by=d.approved_by, status=d.status, file_path=d.file_path, created_at=d.created_at
    ) for d in documents]


@router.get("/{document_id}", response_model=OfficialDocumentResponse)
async def get_document(document_id: int, db: AsyncSession = Depends(get_db)):
    document = await document_service.get_document_by_id(db, document_id)
    if not document: raise HTTPException(status_code=404, detail="Belge bulunamadı")
    return OfficialDocumentResponse(
        id=document.id, document_number=document.document_number, document_date=document.document_date,
        subject=document.subject, content=document.content, source_decision_id=document.source_decision_id,
        template_type=document.template_type, created_by=document.created_by, approved_by=document.approved_by,
        status=document.status, file_path=document.file_path, created_at=document.created_at
    )


@router.put("/{document_id}", response_model=OfficialDocumentResponse)
async def update_document(document_id: int, update_data: OfficialDocumentUpdate, db: AsyncSession = Depends(get_db)):
    document = await document_service.update_document(db, document_id, update_data)
    if not document: raise HTTPException(status_code=404, detail="Belge bulunamadı")
    return OfficialDocumentResponse(
        id=document.id, document_number=document.document_number, document_date=document.document_date,
        subject=document.subject, content=document.content, source_decision_id=document.source_decision_id,
        template_type=document.template_type, created_by=document.created_by, approved_by=document.approved_by,
        status=document.status, file_path=document.file_path, created_at=document.created_at
    )


@router.post("/{document_id}/approve", response_model=OfficialDocumentResponse)
async def approve_document(document_id: int, current_user: User = Depends(get_current_user_dependency), db: AsyncSession = Depends(get_db)):
    if not current_user: raise HTTPException(status_code=401, detail="Giriş yapılmamış")
    document = await document_service.approve_document(db, document_id, current_user.id)
    if not document: raise HTTPException(status_code=404, detail="Belge bulunamadı")
    return OfficialDocumentResponse(
        id=document.id, document_number=document.document_number, document_date=document.document_date,
        subject=document.subject, content=document.content, source_decision_id=document.source_decision_id,
        template_type=document.template_type, created_by=document.created_by, approved_by=document.approved_by,
        status=document.status, file_path=document.file_path, created_at=document.created_at
    )
