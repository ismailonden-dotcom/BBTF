import asyncio
from sqlalchemy import text
from database import AsyncSessionLocal

async def check_user():
    try:
        async with AsyncSessionLocal() as db:
            email = "ismail.onden@istanbul.edu.tr"
            print(f"Checking user: {email}...")
            
            result = await db.execute(text("SELECT id, email, full_name, hashed_password FROM users WHERE email = :email"), {"email": email})
            user = result.fetchone()
            
            if user:
                print(f"User found: {user.full_name}")
                print(f"DB Hash: {user.hashed_password[:20]}...")
            else:
                print("User NOT found in database!")
    except Exception as e:
        print(f"Database connection error: {e}")

if __name__ == "__main__":
    asyncio.run(check_user())
