import asyncio
from sqlalchemy import text
from database import AsyncSessionLocal
from passlib.context import CryptContext

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

async def reset_password():
    async with AsyncSessionLocal() as db:
        email = "ismail.onden@istanbul.edu.tr"
        # 123456 şifresinin hash'i
        hashed_password = pwd_context.hash("123456")
        
        print(f"Checking user: {email}...")
        
        result = await db.execute(text("SELECT id, email, full_name FROM users WHERE email = :email"), {"email": email})
        user = result.fetchone()
        
        if user:
            print(f"User found: {user.full_name} (ID: {user.id})")
            print("Updating password to '123456'...")
            await db.execute(
                text("UPDATE users SET hashed_password = :pwd WHERE id = :id"),
                {"pwd": hashed_password, "id": user.id}
            )
            await db.commit()
            print("Password updated successfully!")
        else:
            print("User not found! Creating new admin user...")
            # Yeni kullanıcı oluştur
            await db.execute(
                text("""
                    INSERT INTO users (email, hashed_password, full_name, title, role_id, is_active, department_id)
                    VALUES (:email, :pwd, 'İsmail Önden', 'Admin', 1, TRUE, 1)
                """),
                {
                    "email": email,
                    "pwd": hashed_password
                }
            )
            await db.commit()
            print("User created successfully with password '123456'")

if __name__ == "__main__":
    asyncio.run(reset_password())
