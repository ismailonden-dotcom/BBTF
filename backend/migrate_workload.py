
import asyncio
from sqlalchemy import text
from database import get_db, init_db, close_db
import sys
import logging

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Windows fix
if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

async def migrate():
    await init_db()
    async for db in get_db():
        logger.info("Starting migration for Workload Module...")
        
        try:
            # 1. Add administrative_duties to users table
            logger.info("Adding administrative_duties column to users...")
            try:
                await db.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS administrative_duties JSONB"))
            except Exception as e:
                # Fallback for SQLite or if JSONB not supported (though User uses Postgres)
                logger.warning(f"JSONB might not be supported or column exists: {e}")
                try:
                     await db.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS administrative_duties JSON"))
                except:
                     pass # Assume exists
            
            # 2. Update Personel hierarchy level to 6
            logger.info("Updating Personel hierarchy level...")
            await db.execute(text("UPDATE roles SET hierarchy_level = 6 WHERE name = 'Personel'"))
            
            # 3. Check if BAS_ASISTAN role exists, if not create it
            result = await db.execute(text("SELECT id FROM roles WHERE name = 'Baş Asistan'"))
            role = result.scalar()
            
            if not role:
                logger.info("Creating 'Baş Asistan' role...")
                # Find a free ID (e.g. 6)
                # We let the database handle ID autoincrement usually, but if we want specific mapping...
                # existing ids are 1,2,3,4,5, 11,12... 
                # Let's just insert.
                permissions = '{"manage_assistants": true, "view_department": true}'
                await db.execute(text(
                    "INSERT INTO roles (name, hierarchy_level, permissions, description) "
                    "VALUES ('Baş Asistan', 5, :perms, 'Araştırma Görevlileri Sorumlusu')"
                ), {"perms": permissions})
            else:
                logger.info("'Baş Asistan' role already exists.")
                
            await db.commit()
            logger.info("Migration completed successfully.")
            
        except Exception as e:
            logger.error(f"Migration failed: {e}")
            await db.rollback()
            
        break
    await close_db()

if __name__ == "__main__":
    asyncio.run(migrate())
