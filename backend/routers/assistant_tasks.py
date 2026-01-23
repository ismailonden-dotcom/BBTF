"""
Asistan Görevleri API Router
"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import List, Optional
from sqlalchemy import text
from database import get_db

router = APIRouter(prefix="/assistant-tasks", tags=["assistant-tasks"])


class AssistantTaskCreate(BaseModel):
    task_name: str
    assigned_person_id: int
    monthly_frequency: float = 1
    single_task_load: float = 1
    difficulty: int = 3


class AssistantTaskResponse(BaseModel):
    id: int
    task_name: str
    assigned_person_id: int
    monthly_frequency: float
    single_task_load: float
    difficulty: int
    department_id: Optional[int] = None
    term_id: Optional[int] = None


class AssistantTaskBulkSave(BaseModel):
    tasks: List[AssistantTaskCreate]
    department_id: int
    term_id: Optional[int] = None


async def get_active_term_id(db):
    result = await db.execute(text("SELECT id FROM academic_terms WHERE is_active = TRUE LIMIT 1"))
    row = result.fetchone()
    return row.id if row else None


@router.get("", response_model=List[AssistantTaskResponse])
async def list_assistant_tasks(
    department_id: Optional[int] = None, 
    term_id: Optional[int] = None, 
    db=Depends(get_db)
):
    """Asistan görevlerini listele. term_id belirtilmezse aktif döneminkileri getirir."""
    try:
        # Eğer term_id yoksa aktif dönemi al
        if not term_id:
            term_id = await get_active_term_id(db)
        
        # Filtreleri hazırla
        query = "SELECT * FROM assistant_tasks WHERE 1=1"
        params = {}
        
        if department_id:
            query += " AND department_id = :dept_id"
            params["dept_id"] = department_id
            
        if term_id:
            query += " AND term_id = :term_id"
            params["term_id"] = term_id
            
        query += " ORDER BY id"
            
        result = await db.execute(text(query), params)
        
        rows = result.fetchall()
        return [
            {
                "id": row.id,
                "task_name": row.task_name,
                "assigned_person_id": row.assigned_person_id,
                "monthly_frequency": row.monthly_frequency,
                "single_task_load": row.single_task_load,
                "difficulty": row.difficulty,
                "department_id": row.department_id,
                "term_id": row.term_id
            }
            for row in rows
        ]
    except Exception as e:
        print(f"Error listing assistant tasks: {e}")
        return []


@router.post("/bulk-save")
async def bulk_save_assistant_tasks(data: AssistantTaskBulkSave, db=Depends(get_db)):
    """Tüm asistan görevlerini kaydet. term_id'ye göre işlem yapar."""
    try:
        # Dönem ID belirle
        target_term_id = data.term_id
        if not target_term_id:
            target_term_id = await get_active_term_id(db)
            
        if not target_term_id:
            raise HTTPException(status_code=400, detail="Aktif dönem bulunamadı ve dönem ID belirtilmedi")

        # Mevcut görevleri sil (SADECE BU DÖNEM VE DEPARTMAN İÇİN)
        await db.execute(
            text("DELETE FROM assistant_tasks WHERE department_id = :dept_id AND term_id = :term_id"),
            {"dept_id": data.department_id, "term_id": target_term_id}
        )
        
        # Yeni görevleri ekle
        count = 0
        for task in data.tasks:
            if task.task_name and task.assigned_person_id:
                await db.execute(
                    text("""
                        INSERT INTO assistant_tasks 
                        (task_name, assigned_person_id, monthly_frequency, single_task_load, difficulty, department_id, term_id)
                        VALUES (:task_name, :assigned_person_id, :monthly_frequency, :single_task_load, :difficulty, :department_id, :term_id)
                    """),
                    {
                        "task_name": task.task_name,
                        "assigned_person_id": task.assigned_person_id,
                        "monthly_frequency": task.monthly_frequency,
                        "single_task_load": task.single_task_load,
                        "difficulty": task.difficulty,
                        "department_id": data.department_id,
                        "term_id": target_term_id
                    }
                )
                count += 1
        
        await db.commit()
        return {"success": True, "message": "Görevler kaydedildi", "count": count, "term_id": target_term_id}
    except Exception as e:
        print(f"Error saving assistant tasks: {e}")
        await db.rollback()
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/{task_id}")
async def delete_assistant_task(task_id: int, db=Depends(get_db)):
    """Tek bir görevi sil"""
    try:
        await db.execute(
            text("DELETE FROM assistant_tasks WHERE id = :task_id"),
            {"task_id": task_id}
        )
        await db.commit()
        return {"success": True}
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail=str(e))
