"""
İstanbul Üniversitesi BBTF - Database Seed Script
Populate database with initial data for testing
"""

import asyncio
from sqlalchemy.ext.asyncio import AsyncSession
from database import AsyncSessionLocal, init_db
from models import Role, Department, User, WeightFactor
from services.auth_service import get_password_hash


async def seed_database():
    """Seed the database with initial data"""
    await init_db()
    
    async with AsyncSessionLocal() as db:
        # Seed Roles
        roles_data = [
            {"name": "Dekan", "hierarchy_level": 1, "description": "Fakülte Dekanı - Tüm veriye read-only erişim"},
            {"name": "Dekan Yardımcısı", "hierarchy_level": 2, "description": "Dekan Yardımcısı"},
            {"name": "Bölüm Başkanı", "hierarchy_level": 3, "description": "Bölüm Başkanı - Bölüm verilerini yönetir"},
            {"name": "Bölüm Başkan Yardımcısı", "hierarchy_level": 4, "description": "Bölüm Başkan Yardımcısı"},
            {"name": "Personel", "hierarchy_level": 5, "description": "Akademik/İdari Personel"},
        ]
        
        for role_data in roles_data:
            role = Role(**role_data)
            db.add(role)
        await db.commit()
        print("✓ Roles seeded")
        
        # Seed Departments
        departments_data = [
            {"name": "Bilgisayar Mühendisliği", "code": "BM"},
            {"name": "Yazılım Mühendisliği", "code": "YM"},
            {"name": "Bilişim Sistemleri Mühendisliği", "code": "BSM"},
            {"name": "Bilgisayar Bilimleri", "code": "BB"},
        ]
        
        for dept_data in departments_data:
            dept = Department(**dept_data)
            db.add(dept)
        await db.commit()
        print("✓ Departments seeded")
        
        # Seed Weight Factors
        weight_factors_data = [
            {"task_type": "Lisans Dersi", "weight": 1.0, "description": "Standart lisans dersi"},
            {"task_type": "Lisansüstü Dersi", "weight": 1.5, "description": "Yükseklisans/Doktora dersi"},
            {"task_type": "Laboratuvar", "weight": 0.5, "description": "Lab uygulaması"},
            {"task_type": "Proje Danışmanlığı", "weight": 0.25, "description": "Öğrenci proje danışmanlığı"},
            {"task_type": "Tez Danışmanlığı", "weight": 2.0, "description": "Yükseklisans/Doktora tez danışmanlığı"},
            {"task_type": "İdari Görev", "weight": 1.5, "description": "Bölüm/Fakülte idari görevi"},
            {"task_type": "Komisyon Üyeliği", "weight": 0.5, "description": "Komisyon üyeliği"},
            {"task_type": "Koordinatörlük", "weight": 1.0, "description": "Program/Proje koordinatörlüğü"},
        ]
        
        for wf_data in weight_factors_data:
            wf = WeightFactor(**wf_data)
            db.add(wf)
        await db.commit()
        print("✓ Weight factors seeded")
        
        # Seed Users
        users_data = [
            {"email": "dekan@istanbul.edu.tr", "full_name": "Prof. Dr. Ahmet Yılmaz", "title": "Prof. Dr.", "role_id": 1, "department_id": 1},
            {"email": "dekanyrd@istanbul.edu.tr", "full_name": "Prof. Dr. Mehmet Kaya", "title": "Prof. Dr.", "role_id": 2, "department_id": 1},
            {"email": "bolumbsk@istanbul.edu.tr", "full_name": "Prof. Dr. Fatma Demir", "title": "Prof. Dr.", "role_id": 3, "department_id": 1},
            {"email": "bolumbskyrd@istanbul.edu.tr", "full_name": "Doç. Dr. Ali Öztürk", "title": "Doç. Dr.", "role_id": 4, "department_id": 1},
            {"email": "personel1@istanbul.edu.tr", "full_name": "Dr. Öğr. Üyesi Ayşe Çelik", "title": "Dr. Öğr. Üyesi", "role_id": 5, "department_id": 1},
            {"email": "personel2@istanbul.edu.tr", "full_name": "Arş. Gör. Mustafa Şahin", "title": "Arş. Gör.", "role_id": 5, "department_id": 1},
            {"email": "personel3@istanbul.edu.tr", "full_name": "Arş. Gör. Zeynep Arslan", "title": "Arş. Gör.", "role_id": 5, "department_id": 2},
        ]
        
        for user_data in users_data:
            user = User(
                email=user_data["email"],
                password_hash=get_password_hash("123456"),
                full_name=user_data["full_name"],
                title=user_data["title"],
                role_id=user_data["role_id"],
                department_id=user_data["department_id"],
            )
            db.add(user)
        await db.commit()
        print("✓ Users seeded")
        
        print("\n🎉 Database seeded successfully!")
        print("\nTest accounts (password: 123456):")
        print("  - Dekan: dekan@istanbul.edu.tr")
        print("  - Bölüm Başkanı: bolumbsk@istanbul.edu.tr")
        print("  - Personel: personel1@istanbul.edu.tr")


if __name__ == "__main__":
    asyncio.run(seed_database())
