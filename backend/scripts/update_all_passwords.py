
import asyncio
import sys
import os

# Add backend directory to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import select
from database import AsyncSessionLocal
from models import User
import bcrypt

async def update_passwords():
    print("Connecting to database...")
    async with AsyncSessionLocal() as session:
        # Get all users
        result = await session.execute(select(User))
        users = result.scalars().all()
        
        print(f"Found {len(users)} users. Updating passwords...")
        
        # Generate hash for '123456'
        password = b"123456"
        salt = bcrypt.gensalt()
        hashed = bcrypt.hashpw(password, salt).decode('utf-8')
        
        for user in users:
            print(f"Updating password for: {user.email}")
            user.password_hash = hashed
            
        await session.commit()
        print("✅ All passwords updated successfully to '123456'")

if __name__ == "__main__":
    if sys.platform == 'win32':
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    asyncio.run(update_passwords())
