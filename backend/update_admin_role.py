import asyncio
import sys
import os

# Add current directory to python path to verify imports work
sys.path.append(os.getcwd())

from database import session_factory
from models import User
from sqlalchemy import select, update
import json

async def main():
    async with session_factory() as db:
        stmt = select(User).where(User.email == "ismail.onden@istanbul.edu.tr")
        result = await db.execute(stmt)
        user = result.scalar_one_or_none()
        
        if user:
            print(f"User found: {user.full_name}, ID: {user.id}")
            print(f"Current Role: {user.role_id}, Secondary: {user.secondary_role_ids}")
            
            # Update to Role 1 (Dekan/Full Admin) and add Role 2 (Dekan Yrd) as secondary
            # Secondary IDs should be a list of integers. 
            # In DB it is JSON but SQLAlchemy handles serialization usually if type is JSON.
            # But let's be safe and pass a list or check model definition again.
            # Model definition uses MutableList or just JSON. passing list is usually fine.
            
            # Using update statement
            await db.execute(
                update(User)
                .where(User.id == user.id)
                .values(
                    role_id=1,
                    secondary_role_ids=[2] # SQLAlchemy JSON type adaptor handles list->json
                )
            )
            await db.commit()
            print("User updated successfully.")
        else:
            print("User 'ismail.onden@istanbul.edu.tr' not found.")

if __name__ == "__main__":
    if sys.platform == "win32":
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    asyncio.run(main())
