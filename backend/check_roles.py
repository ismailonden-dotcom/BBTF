
import asyncio
from sqlalchemy import select
from database import AsyncSessionLocal
from models import Role

async def check():
    async with AsyncSessionLocal() as db:
        try:
            print("Querying roles...")
            res = await db.execute(select(Role))
            roles = res.scalars().all()
            print(f"Found {len(roles)} roles.")
            for r in roles:
                print(f"Role: {r.name}, Perms: {r.permissions} (Type: {type(r.permissions)})")
        except Exception as e:
            import traceback
            print(f"Error: {e}")
            print(traceback.format_exc())

if __name__ == "__main__":
    asyncio.run(check())
