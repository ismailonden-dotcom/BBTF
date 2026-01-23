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
        logger.info("Creating announcements table...")
        try:
            await db.execute(text("""
                CREATE TABLE IF NOT EXISTS announcements (
                    id SERIAL PRIMARY KEY,
                    title VARCHAR(255) NOT NULL,
                    content TEXT NOT NULL,
                    scope VARCHAR(50) DEFAULT 'faculty',
                    department_id INTEGER REFERENCES departments(id),
                    created_by INTEGER NOT NULL REFERENCES users(id),
                    is_active BOOLEAN DEFAULT TRUE,
                    priority VARCHAR(20) DEFAULT 'normal',
                    expires_at TIMESTAMP,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            """))
            
            await db.commit()
            logger.info("Announcements table created successfully.")
        except Exception as e:
            logger.error(f"Migration error: {e}")
            await db.rollback()
        break
    await close_db()

if __name__ == "__main__":
    asyncio.run(migrate())
