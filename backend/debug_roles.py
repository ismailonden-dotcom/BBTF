
import asyncio
from sqlalchemy import select
from database import get_db, init_db, close_db
from models import Role
import sys
import json
from datetime import datetime

# Windows issue workaround
if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

def json_serial(obj):
    if isinstance(obj, datetime):
        return obj.isoformat()
    raise TypeError ("Type not serializable")

async def check_roles():
    await init_db()
    results = []
    async for db in get_db():
        try:
            result = await db.execute(select(Role))
            roles = result.scalars().all()
            for r in roles:
                results.append({
                    "id": r.id,
                    "name": r.name,
                    "permissions": r.permissions,
                    "created_at": r.created_at
                })
        except Exception as e:
            results = {"error": str(e)}
        break
    await close_db()
    
    with open("roles_dump.json", "w", encoding="utf-8") as f:
        json.dump(results, f, default=json_serial, indent=2)

if __name__ == "__main__":
    asyncio.run(check_roles())
