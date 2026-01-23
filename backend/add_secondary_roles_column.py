from database import engine
from sqlalchemy import text
import asyncio

async def add_column():
    async with engine.begin() as conn:
        try:
            await conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS secondary_role_ids JSON DEFAULT '[]'"))
            print("Column 'secondary_role_ids' added successfully.")
        except Exception as e:
            print(f"Error adding column: {e}")

if __name__ == "__main__":
    asyncio.run(add_column())
