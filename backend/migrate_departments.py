import asyncio
from sqlalchemy import text
from database import get_db, init_db, close_db
import sys

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

async def migrate():
    await init_db()
    async for db in get_db():
        try:
            # Check current state
            result = await db.execute(text("SELECT id, name, code FROM departments ORDER BY id"))
            depts = result.fetchall()
            print("Current departments:")
            for d in depts:
                print(f"  id={d[0]}: name={d[1]}, code={d[2]}")
            
            # Only update id=4 to CE (if code is not already CE)
            ce_exists = any(d[2] == 'CE' for d in depts)
            if not ce_exists:
                await db.execute(text("UPDATE departments SET code = 'CE' WHERE id = 4"))
                await db.commit()
                print("Updated id=4 to CE")
            else:
                print("CE already exists, skipping")
            
        except Exception as e:
            print(f"Error: {e}")
            import traceback
            traceback.print_exc()
            await db.rollback()
        break
    await close_db()

if __name__ == "__main__":
    asyncio.run(migrate())
