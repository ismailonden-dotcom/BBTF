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
        logger.info("Adding Fakülte Sekreteri role...")
        try:
            # Check if role exists
            result = await db.execute(text("SELECT id FROM roles WHERE name = 'Fakülte Sekreteri'"))
            existing = result.fetchone()
            
            if not existing:
                await db.execute(text("""
                    INSERT INTO roles (name, hierarchy_level, permissions, description)
                    VALUES ('Fakülte Sekreteri', 7, '{"view_documents": true, "manage_meetings": true}', 'Fakülte idari işleri')
                """))
                logger.info("Fakülte Sekreteri role added.")
            else:
                logger.info("Fakülte Sekreteri role already exists.")
            
            await db.commit()
            logger.info("Migration completed successfully.")
        except Exception as e:
            logger.error(f"Migration error: {e}")
            await db.rollback()
        break
    await close_db()

if __name__ == "__main__":
    asyncio.run(migrate())
