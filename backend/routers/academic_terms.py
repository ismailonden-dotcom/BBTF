"""
Akademik Dönemler API Router
"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import List, Optional
from sqlalchemy import text
from database import get_db

router = APIRouter(prefix="/terms", tags=["academic-terms"])


class AcademicTermResponse(BaseModel):
    id: int
    name: str
    year: str
    term_type: str
    is_active: bool


class CreateTermRequest(BaseModel):
    year: str
    term_type: str 


@router.get("", response_model=List[AcademicTermResponse])
async def list_terms(db=Depends(get_db)):
    """Tüm dönemleri listele"""
    result = await db.execute(text("SELECT * FROM academic_terms ORDER BY id DESC"))
    rows = result.fetchall()
    return [
        {
            "id": row.id,
            "name": row.name,
            "year": row.year,
            "term_type": row.term_type,
            "is_active": row.is_active
        }
        for row in rows
    ]


@router.get("/active", response_model=Optional[AcademicTermResponse])
async def get_active_term(db=Depends(get_db)):
    """Aktif dönemi getir"""
    result = await db.execute(text("SELECT * FROM academic_terms WHERE is_active = TRUE LIMIT 1"))
    row = result.fetchone()
    if not row:
        return None
        
    return {
        "id": row.id,
        "name": row.name,
        "year": row.year,
        "term_type": row.term_type,
        "is_active": row.is_active
    }


@router.post("/activate/{term_id}")
async def activate_term(term_id: int, db=Depends(get_db)):
    """Bir dönemi aktif hale getir (diğerlerini pasif yapar)"""
    try:
        # Önce hepsini pasif yap
        await db.execute(text("UPDATE academic_terms SET is_active = FALSE"))
        
        # Seçileni aktif yap
        await db.execute(text("UPDATE academic_terms SET is_active = TRUE WHERE id = :id"), {"id": term_id})
        await db.commit()
        return {"success": True}
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/next-term")
async def start_next_term(data: CreateTermRequest, db=Depends(get_db)):
    """Yeni bir dönem başlat"""
    try:
        # Dönem adını oluştur (örn: 2025-2026 Bahar)
        type_map = {"Fall": "Güz", "Spring": "Bahar", "Summer": "Yaz"}
        term_name = f"{data.year.replace('/', '-')} {type_map.get(data.term_type, data.term_type)}"
        
        # Hepsini pasif yap
        await db.execute(text("UPDATE academic_terms SET is_active = FALSE"))
        
        # Yeni dönemi ekle ve aktif yap
        result = await db.execute(
            text("""
                INSERT INTO academic_terms (name, year, term_type, is_active)
                VALUES (:name, :year, :term_type, TRUE)
                RETURNING id
            """),
            {
                "name": term_name,
                "year": data.year,
                "term_type": data.term_type
            }
        )
        new_id = result.fetchone()[0]
        await db.commit()
        return {"success": True, "id": new_id, "name": term_name}
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail=str(e))
