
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
        logger.info("Starting Workload V2 Migration...")
        try:
            # Check if columns exist (Postgres throws error if exists, so we use IF NOT EXISTS if possible or try/except)
            # Supabase Postgres supports ADD COLUMN IF NOT EXISTS
            await db.execute(text("ALTER TABLE workloads ADD COLUMN IF NOT EXISTS frequency INTEGER DEFAULT 1"))
            await db.execute(text("ALTER TABLE workloads ADD COLUMN IF NOT EXISTS duration DECIMAL(5, 2) DEFAULT 0"))
            await db.execute(text("ALTER TABLE workloads ADD COLUMN IF NOT EXISTS difficulty INTEGER DEFAULT 1"))
            
            await db.commit()
            logger.info("Columns added successfully.")
        except Exception as e:
            logger.error(f"Migration error: {e}")
            await db.rollback()
        break
    await close_db()

if __name__ == "__main__":
    asyncio.run(migrate())
