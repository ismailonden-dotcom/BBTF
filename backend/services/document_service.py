"""
İstanbul Üniversitesi BBTF - Document Service
Official document generation with EBYS format templates
"""

from typing import Optional
from datetime import datetime, date
from jinja2 import Template
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import os

from models import OfficialDocument, MeetingDecision, User, DocumentStatus
from schemas import OfficialDocumentCreate, OfficialDocumentUpdate
from services.ai_service import ai_service


# EBYS Document Templates
DOCUMENT_TEMPLATES = {
    "ust_yazi": """
T.C.
İSTANBUL ÜNİVERSİTESİ
BİLGİSAYAR VE BİLİŞİM TEKNOLOJİLERİ FAKÜLTESİ

Sayı  : {{ document_number }}
Konu  : {{ subject }}

{% if ilgi %}
İlgi  : {{ ilgi }}
{% endif %}

{{ content }}

Bilgilerinize {% if is_request %}rica{% else %}arz{% endif %} ederim.

                                                    {{ approver_title }}
                                                    {{ approver_name }}
                                                    Dekan{% if is_vekil %} V.{% endif %}

Ek    : {% if attachments %}{{ attachments }}{% else %}Yoktur{% endif %}
Dağıtım: {{ distribution }}
""",

    "karar": """
T.C.
İSTANBUL ÜNİVERSİTESİ
BİLGİSAYAR VE BİLİŞİM TEKNOLOJİLERİ FAKÜLTESİ
YÖNETİM KURULU KARARI

Karar No     : {{ decision_number }}
Karar Tarihi : {{ decision_date }}
Toplantı No  : {{ meeting_number }}

KARAR:

{{ content }}

İşbu karar, Fakülte Yönetim Kurulu'nun {{ meeting_date }} tarihli toplantısında 
oybirliği/oyçokluğu ile alınmıştır.

KATILIMCILAR:
{% for participant in participants %}
- {{ participant }}
{% endfor %}

                                                    Dekan
                                                    {{ approver_name }}
""",

    "duyuru": """
T.C.
İSTANBUL ÜNİVERSİTESİ
BİLGİSAYAR VE BİLİŞİM TEKNOLOJİLERİ FAKÜLTESİ

                            D U Y U R U

Tarih : {{ document_date }}
Konu  : {{ subject }}

{{ content }}

{% if deadline %}
Son Başvuru/Teslim Tarihi: {{ deadline }}
{% endif %}

{% if contact_info %}
İletişim:
{{ contact_info }}
{% endif %}

                                                    Dekanlık
"""
}


class DocumentService:
    """Service for official document generation"""
    
    def __init__(self):
        self.templates = DOCUMENT_TEMPLATES
    
    def generate_document_number(self, prefix: str = "E") -> str:
        """Generate EBYS-style document number"""
        now = datetime.now()
        return f"{prefix}-{now.year}{now.month:02d}{now.day:02d}-{now.hour:02d}{now.minute:02d}{now.second:02d}"
    
    async def create_document(
        self,
        db: AsyncSession,
        doc_data: OfficialDocumentCreate,
        created_by: int
    ) -> OfficialDocument:
        """Create a new official document"""
        # Get decision if linked
        decision_text = ""
        if doc_data.source_decision_id:
            result = await db.execute(
                select(MeetingDecision).where(MeetingDecision.id == doc_data.source_decision_id)
            )
            decision = result.scalar_one_or_none()
            if decision:
                decision_text = decision.decision_text
        
        # Generate content with AI if not provided
        content = doc_data.content
        if not content and decision_text:
            content = await ai_service.generate_official_document(
                decision_text=decision_text,
                template_type=doc_data.template_type or "ust_yazi"
            )
        
        document = OfficialDocument(
            document_number=self.generate_document_number(),
            document_date=date.today(),
            subject=doc_data.subject,
            content=content or "",
            source_decision_id=doc_data.source_decision_id,
            template_type=doc_data.template_type,
            created_by=created_by,
            status=DocumentStatus.DRAFT.value
        )
        
        db.add(document)
        await db.commit()
        await db.refresh(document)
        
        return document
    
    async def update_document(
        self,
        db: AsyncSession,
        document_id: int,
        update_data: OfficialDocumentUpdate
    ) -> Optional[OfficialDocument]:
        """Update a document"""
        result = await db.execute(
            select(OfficialDocument).where(OfficialDocument.id == document_id)
        )
        document = result.scalar_one_or_none()
        
        if not document:
            return None
        
        update_dict = update_data.model_dump(exclude_unset=True)
        
        for field, value in update_dict.items():
            if field == "status" and value:
                value = value.value if hasattr(value, 'value') else value
            setattr(document, field, value)
        
        await db.commit()
        await db.refresh(document)
        
        return document
    
    async def approve_document(
        self,
        db: AsyncSession,
        document_id: int,
        approver_id: int
    ) -> Optional[OfficialDocument]:
        """Approve a document"""
        result = await db.execute(
            select(OfficialDocument).where(OfficialDocument.id == document_id)
        )
        document = result.scalar_one_or_none()
        
        if not document:
            return None
        
        document.approved_by = approver_id
        document.status = DocumentStatus.APPROVED.value
        
        await db.commit()
        await db.refresh(document)
        
        return document
    
    def render_template(
        self,
        template_type: str,
        context: dict
    ) -> str:
        """Render a document template with given context"""
        template_str = self.templates.get(template_type, self.templates["ust_yazi"])
        template = Template(template_str)
        return template.render(**context)
    
    async def generate_document_from_decision(
        self,
        db: AsyncSession,
        decision_id: int,
        template_type: str,
        created_by: int,
        additional_context: Optional[dict] = None
    ) -> OfficialDocument:
        """Generate a complete document from a meeting decision"""
        # Get decision
        result = await db.execute(
            select(MeetingDecision).where(MeetingDecision.id == decision_id)
        )
        decision = result.scalar_one_or_none()
        
        if not decision:
            raise ValueError("Karar bulunamadı")
        
        # Get creator info
        creator_result = await db.execute(
            select(User).where(User.id == created_by)
        )
        creator = creator_result.scalar_one_or_none()
        
        # Generate content with AI
        ai_content = await ai_service.generate_official_document(
            decision_text=decision.decision_text,
            template_type=template_type,
            additional_context=str(additional_context) if additional_context else None
        )
        
        # Create context for template
        context = {
            "document_number": self.generate_document_number(),
            "document_date": date.today().strftime("%d.%m.%Y"),
            "subject": decision.decision_text[:100],
            "content": ai_content,
            "decision_number": decision.decision_number,
            "decision_date": date.today().strftime("%d.%m.%Y"),
            "approver_name": creator.full_name if creator else "",
            "approver_title": creator.title if creator else "",
            **(additional_context or {})
        }
        
        # Render final content
        final_content = self.render_template(template_type, context)
        
        # Create document record
        document = OfficialDocument(
            document_number=context["document_number"],
            document_date=date.today(),
            subject=context["subject"],
            content=final_content,
            source_decision_id=decision_id,
            template_type=template_type,
            created_by=created_by,
            status=DocumentStatus.DRAFT.value
        )
        
        db.add(document)
        await db.commit()
        await db.refresh(document)
        
        return document
    
    async def get_document_by_id(
        self,
        db: AsyncSession,
        document_id: int
    ) -> Optional[OfficialDocument]:
        """Get a document by ID"""
        result = await db.execute(
            select(OfficialDocument).where(OfficialDocument.id == document_id)
        )
        return result.scalar_one_or_none()
    
    async def get_documents(
        self,
        db: AsyncSession,
        created_by: Optional[int] = None,
        status: Optional[str] = None,
        template_type: Optional[str] = None
    ) -> list:
        """Get documents with optional filters"""
        query = select(OfficialDocument)
        
        if created_by:
            query = query.where(OfficialDocument.created_by == created_by)
        if status:
            query = query.where(OfficialDocument.status == status)
        if template_type:
            query = query.where(OfficialDocument.template_type == template_type)
        
        query = query.order_by(OfficialDocument.created_at.desc())
        
        result = await db.execute(query)
        return result.scalars().all()


# Singleton instance
document_service = DocumentService()
