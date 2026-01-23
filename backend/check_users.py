
import asyncio
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from database import AsyncSessionLocal
from models import User, Department, Role

async def list_users():
    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(User)
            # .options(selectinload(User.department), selectinload(User.role)) 
            # İlişkiler prune edildiği için join ile manuel çekelim veya sadece ID basalım. 
            # Ama join daha şık.
        )
        users = result.scalars().all()
        
        print(f"\n{'AD SOYAD':<30} | {'EMAIL':<40} | {'TITLE'}")
        print("-" * 100)
        for user in users:
            print(f"{user.full_name:<30} | {user.email:<40} | {user.title or '-'}")

if __name__ == "__main__":
    asyncio.run(list_users())
