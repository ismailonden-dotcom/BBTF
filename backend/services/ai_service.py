"""
İstanbul Üniversitesi BBTF - AI Service
Gemini API integration with LangChain for semantic search and task extraction
"""

import os
import re
from typing import List, Optional, Tuple
from datetime import datetime
import google.generativeai as genai
from langchain_google_genai import GoogleGenerativeAIEmbeddings, ChatGoogleGenerativeAI
from langchain.text_splitter import RecursiveCharacterTextSplitter
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, text
import json

from config import settings
from models import MeetingEmbedding, User, MeetingDecision, Task


# Configure Gemini
genai.configure(api_key=settings.GEMINI_API_KEY)


class AIService:
    """AI Service for semantic search, task extraction, and document generation"""
    
    def __init__(self):
        self.embeddings_model = None
        self.chat_model = None
        self.text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=1000,
            chunk_overlap=200,
            separators=["\n\n", "\n", ". ", " ", ""]
        )
        
        if settings.GEMINI_API_KEY:
            self._initialize_models()
    
    def _initialize_models(self):
        """Initialize Gemini models"""
        try:
            self.embeddings_model = GoogleGenerativeAIEmbeddings(
                model="models/embedding-001",
                google_api_key=settings.GEMINI_API_KEY
            )
            self.chat_model = ChatGoogleGenerativeAI(
                model="gemini-pro",
                google_api_key=settings.GEMINI_API_KEY,
                temperature=0.3
            )
        except Exception as e:
            print(f"Failed to initialize AI models: {e}")
    
    async def generate_embeddings(self, text: str) -> List[float]:
        """Generate embeddings for a text using Gemini"""
        if not self.embeddings_model:
            raise ValueError("Embeddings model not initialized. Check GEMINI_API_KEY.")
        
        try:
            embedding = self.embeddings_model.embed_query(text)
            return embedding
        except Exception as e:
            raise Exception(f"Failed to generate embeddings: {e}")
    
    async def store_document_embeddings(
        self,
        db: AsyncSession,
        meeting_id: int,
        meeting_minute_id: int,
        text: str,
        metadata: Optional[dict] = None
    ) -> int:
        """Split document into chunks and store embeddings in pgvector"""
        chunks = self.text_splitter.split_text(text)
        stored_count = 0
        
        for i, chunk in enumerate(chunks):
            try:
                embedding = await self.generate_embeddings(chunk)
                
                chunk_metadata = {
                    "chunk_index": i,
                    "total_chunks": len(chunks),
                    **(metadata or {})
                }
                
                embedding_record = MeetingEmbedding(
                    meeting_id=meeting_id,
                    meeting_minute_id=meeting_minute_id,
                    content_chunk=chunk,
                    embedding=embedding,
                    metadata=chunk_metadata
                )
                
                db.add(embedding_record)
                stored_count += 1
            except Exception as e:
                print(f"Failed to store embedding for chunk {i}: {e}")
                continue
        
        await db.commit()
        return stored_count
    
    async def semantic_search(
        self,
        db: AsyncSession,
        query: str,
        top_k: int = 5,
        filters: Optional[dict] = None
    ) -> List[dict]:
        """Perform semantic search on meeting embeddings using pgvector"""
        query_embedding = await self.generate_embeddings(query)
        
        # Build the SQL query with cosine similarity
        sql = """
            SELECT 
                me.id,
                me.meeting_id,
                me.content_chunk,
                me.metadata,
                m.title as meeting_title,
                m.meeting_date,
                1 - (me.embedding <=> :query_embedding::vector) as similarity
            FROM meeting_embeddings me
            JOIN meetings m ON m.id = me.meeting_id
        """
        
        # Add filters if provided
        where_clauses = []
        params = {"query_embedding": str(query_embedding), "top_k": top_k}
        
        if filters:
            if "meeting_type" in filters:
                where_clauses.append("m.meeting_type = :meeting_type")
                params["meeting_type"] = filters["meeting_type"]
            if "year" in filters:
                where_clauses.append("EXTRACT(YEAR FROM m.meeting_date) = :year")
                params["year"] = filters["year"]
            if "department_id" in filters:
                where_clauses.append("m.department_id = :department_id")
                params["department_id"] = filters["department_id"]
        
        if where_clauses:
            sql += " WHERE " + " AND ".join(where_clauses)
        
        sql += """
            ORDER BY me.embedding <=> :query_embedding::vector
            LIMIT :top_k
        """
        
        result = await db.execute(text(sql), params)
        rows = result.fetchall()
        
        return [
            {
                "id": row.id,
                "meeting_id": row.meeting_id,
                "meeting_title": row.meeting_title,
                "meeting_date": row.meeting_date,
                "content_chunk": row.content_chunk,
                "similarity_score": float(row.similarity),
                "metadata": row.metadata
            }
            for row in rows
        ]
    
    async def generate_search_summary(self, query: str, results: List[dict]) -> str:
        """Generate AI summary of search results"""
        if not self.chat_model or not results:
            return ""
        
        context = "\n\n".join([
            f"Toplantı: {r['meeting_title']} ({r['meeting_date'].strftime('%d.%m.%Y') if r['meeting_date'] else 'Tarih yok'})\n{r['content_chunk']}"
            for r in results[:5]
        ])
        
        prompt = f"""Aşağıdaki toplantı tutanaklarından elde edilen bilgilere dayanarak, kullanıcının sorusuna kısa ve öz bir yanıt ver.

Kullanıcı Sorusu: {query}

İlgili Toplantı Kayıtları:
{context}

Yanıt (Türkçe, 2-3 cümle):"""
        
        try:
            response = self.chat_model.invoke(prompt)
            return response.content
        except Exception as e:
            print(f"Failed to generate summary: {e}")
            return ""
    
    async def extract_tasks_from_text(
        self,
        db: AsyncSession,
        text: str,
        meeting_id: int
    ) -> Tuple[List[dict], List[str]]:
        """Extract tasks from meeting minutes using AI with fuzzy name matching"""
        if not self.chat_model:
            return [], []
        
        # Get all users for name matching
        result = await db.execute(select(User).where(User.is_active == True))
        users = result.scalars().all()
        user_names = {u.full_name.lower(): u.id for u in users}
        
        prompt = f"""Aşağıdaki toplantı tutanağından görevleri çıkar. Her görev için şu bilgileri JSON formatında ver:
- title: Görevin kısa başlığı
- description: Görevin detaylı açıklaması
- responsible_person: Sorumlu kişinin adı (metinde geçtiği şekilde)
- deadline: Teslim tarihi (YYYY-MM-DD formatında, yoksa null)
- priority: Öncelik (low, medium, high, urgent)

Toplantı Tutanağı:
{text}

Yanıt (JSON array formatında):"""
        
        try:
            response = self.chat_model.invoke(prompt)
            content = response.content
            
            # Extract JSON from response
            json_match = re.search(r'\[.*\]', content, re.DOTALL)
            if not json_match:
                return [], []
            
            tasks_data = json.loads(json_match.group())
            
            extracted_tasks = []
            unmatched_names = []
            
            for task in tasks_data:
                responsible_name = task.get("responsible_person", "").lower()
                
                # Fuzzy name matching
                matched_user_id = None
                for name, user_id in user_names.items():
                    if responsible_name in name or name in responsible_name:
                        matched_user_id = user_id
                        break
                
                if not matched_user_id and responsible_name:
                    unmatched_names.append(task.get("responsible_person", ""))
                
                extracted_tasks.append({
                    "title": task.get("title", ""),
                    "description": task.get("description", ""),
                    "assigned_to": matched_user_id,
                    "due_date": task.get("deadline"),
                    "priority": task.get("priority", "medium"),
                    "source_type": "ai_extracted"
                })
            
            return extracted_tasks, list(set(unmatched_names))
        
        except Exception as e:
            print(f"Failed to extract tasks: {e}")
            return [], []
    
    async def extract_decisions_from_text(self, text: str) -> List[dict]:
        """Extract decisions from meeting minutes"""
        if not self.chat_model:
            return []
        
        prompt = f"""Aşağıdaki toplantı tutanağından alınan kararları çıkar. Her karar için şu bilgileri JSON formatında ver:
- decision_number: Karar numarası (varsa)
- decision_text: Kararın tam metni
- responsible_persons: Sorumlu kişilerin listesi
- deadline: Teslim tarihi (YYYY-MM-DD formatında, yoksa null)

Toplantı Tutanağı:
{text}

Yanıt (JSON array formatında):"""
        
        try:
            response = self.chat_model.invoke(prompt)
            content = response.content
            
            json_match = re.search(r'\[.*\]', content, re.DOTALL)
            if not json_match:
                return []
            
            return json.loads(json_match.group())
        
        except Exception as e:
            print(f"Failed to extract decisions: {e}")
            return []
    
    async def generate_official_document(
        self,
        decision_text: str,
        template_type: str = "ust_yazi",
        additional_context: Optional[str] = None
    ) -> str:
        """Generate official document from decision using EBYS format"""
        if not self.chat_model:
            return ""
        
        template_prompts = {
            "ust_yazi": """Sen bir üniversite resmi yazışma uzmanısın. Aşağıdaki karar metnini EBYS (Elektronik Belge Yönetim Sistemi) standartlarına uygun bir üst yazıya dönüştür.

Format:
- T.C. İSTANBUL ÜNİVERSİTESİ başlığı
- Bilgisayar ve Bilişim Teknolojileri Fakültesi alt başlığı
- Sayı: [SAYI ALANI]
- Konu: [KONU]
- İlgi: (varsa)
- Metin gövdesi (resmi dil, kısa ve öz)
- "Bilgilerinize arz/rica ederim." kapanışı
- Dekan imza alanı

Karar Metni:
{decision_text}

{additional_context}

Resmi Yazı:""",
            
            "karar": """Sen bir üniversite yönetim kurulu kararı yazım uzmanısın. Aşağıdaki karar metnini resmi karar formatına dönüştür.

Format:
- Karar No: [KARAR NO]
- Karar Tarihi: [TARİH]
- Toplantı No: [TOPLANTI NO]
- Karar metni
- Katılımcı listesi alanı
- Onay alanı

Karar Metni:
{decision_text}

{additional_context}

Resmi Karar:""",
            
            "duyuru": """Sen bir üniversite duyuru yazım uzmanısın. Aşağıdaki karar metnini fakülte duyurusu formatına dönüştür.

Format:
- DUYURU başlığı
- Konu
- Tarih
- İlgili açıklama
- Uyulması gereken kurallar (varsa)
- İletişim bilgileri

Karar Metni:
{decision_text}

{additional_context}

Duyuru:"""
        }
        
        prompt_template = template_prompts.get(template_type, template_prompts["ust_yazi"])
        prompt = prompt_template.format(
            decision_text=decision_text,
            additional_context=f"\nEk Bilgi: {additional_context}" if additional_context else ""
        )
        
        try:
            response = self.chat_model.invoke(prompt)
            return response.content
        except Exception as e:
            print(f"Failed to generate document: {e}")
            return ""


# Singleton instance
ai_service = AIService()
