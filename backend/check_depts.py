import asyncio
from sqlalchemy import text
from database import get_db, init_db, close_db
import sys
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

async def migrate():
    await init_db()
    async for db in get_db():
        try:
            # Check columns
            result = await db.execute(text("SELECT column_name FROM information_schema.columns WHERE table_name = 'departments'"))
            cols = [c[0] for c in result.fetchall()]
            logger.info(f"Department columns: {cols}")
            
            # Check existing departments
            result = await db.execute(text("SELECT * FROM departments"))
            existing = result.fetchall()
            logger.info(f"Existing departments: {existing}")
            
        except Exception as e:
            logger.error(f"Error: {e}")
            import traceback
            traceback.print_exc()
        break
    await close_db()

if __name__ == "__main__":
    asyncio.run(migrate())
