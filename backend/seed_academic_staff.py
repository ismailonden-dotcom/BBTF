
import asyncio
import logging
from sqlalchemy import select
from database import AsyncSessionLocal, init_db
from models import User, Department, Role
from services.auth_service import get_password_hash
import unidecode

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

ACADEMIC_STAFF = [
    # Dekanlık
    {"name": "Kutluk Kağan Sümer", "title": "Prof. Dr.", "role": "Dekan", "dept": "Dekanlık"},
    
    # Bilgisayar Mühendisliği
    {"name": "Mehmet Ali Ertürk", "title": "Doç. Dr.", "role": "Bölüm Başkanı", "dept": "Bilgisayar Mühendisliği"},
    {"name": "Ezgi Zorarpacı", "title": "Dr. Öğr. Üyesi", "role": "Bölüm Başkan Yardımcısı", "dept": "Bilgisayar Mühendisliği"},
    {"name": "Abbas Memiş", "title": "Dr. Öğr. Üyesi", "role": "Öğretim Üyesi", "dept": "Bilgisayar Mühendisliği"},
    {"name": "Abdullah Önden", "title": "Dr. Öğr. Üyesi", "role": "Öğretim Üyesi", "dept": "Bilgisayar Mühendisliği"},
    {"name": "Mert Sülük", "title": "Arş. Gör.", "role": "Araştırma Görevlisi", "dept": "Bilgisayar Mühendisliği"},
    {"name": "Muharrem Atakan Şentürk", "title": "Arş. Gör.", "role": "Araştırma Görevlisi", "dept": "Bilgisayar Mühendisliği"},
    
    # Yapay Zeka ve Veri Mühendisliği
    {"name": "İsmail Önden", "title": "Prof. Dr.", "role": "Bölüm Başkanı", "dept": "Yapay Zeka ve Veri Mühendisliği"},
    {"name": "Fatma Önay Koçoğlu", "title": "Doç. Dr.", "role": "Bölüm Başkan Yardımcısı", "dept": "Yapay Zeka ve Veri Mühendisliği"},
    {"name": "Pınar Sarısaray Bölük", "title": "Doç. Dr.", "role": "Öğretim Üyesi", "dept": "Yapay Zeka ve Veri Mühendisliği"},
    {"name": "Sezin Güleryüz Ergül", "title": "Dr. Öğr. Üyesi", "role": "Öğretim Üyesi", "dept": "Yapay Zeka ve Veri Mühendisliği"},
    {"name": "Hatice Nizam Özoğur", "title": "Dr. Öğr. Üyesi", "role": "Öğretim Üyesi", "dept": "Yapay Zeka ve Veri Mühendisliği"},
    {"name": "İnci Zaim Gökbay", "title": "Dr. Öğr. Üyesi", "role": "Öğretim Üyesi", "dept": "Yapay Zeka ve Veri Mühendisliği"},
    {"name": "Sultan Zeybek", "title": "Dr. Öğr. Üyesi", "role": "Öğretim Üyesi", "dept": "Yapay Zeka ve Veri Mühendisliği"},
    {"name": "Bora Çalışkan", "title": "Arş. Gör.", "role": "Araştırma Görevlisi", "dept": "Yapay Zeka ve Veri Mühendisliği"},

    # Siber Güvenlik
    {"name": "Emre Durusoy", "title": "Arş. Gör.", "role": "Araştırma Görevlisi", "dept": "Siber Güvenlik Mühendisliği"},
]

def generate_email(name):
    # Convert name to email format: mehmet.ali.erturk@istanbul.edu.tr
    normalized = unidecode.unidecode(name.lower())
    parts = normalized.split()
    email_user = ".".join(parts)
    return f"{email_user}@istanbul.edu.tr"

async def seed_data():
    logger.info("Veri tabanı bağlantısı başlatılıyor...")
    await init_db()
    
    async with AsyncSessionLocal() as db:
        try:
            # 1. Departmanları Oluştur/Getir
            depts = {}
            dept_names = set(p["dept"] for p in ACADEMIC_STAFF)
            
            for dept_name in dept_names:
                result = await db.execute(select(Department).where(Department.name == dept_name))
                dept = result.scalar_one_or_none()
                if not dept:
                    dept = Department(name=dept_name, code=dept_name[:3].upper())
                    db.add(dept)
                    await db.flush()
                    logger.info(f"Departman oluşturuldu: {dept_name}")
                depts[dept_name] = dept
            
            # 2. Rolleri Oluştur/Getir (Basitleştirilmiş)
            roles = {}
            role_definitions = {
                "Dekan": 1,
                "Bölüm Başkanı": 2,
                "Bölüm Başkan Yardımcısı": 3,
                "Öğretim Üyesi": 4,
                "Araştırma Görevlisi": 5
            }
            
            for role_name, level in role_definitions.items():
                result = await db.execute(select(Role).where(Role.name == role_name))
                role = result.scalar_one_or_none()
                if not role:
                    role = Role(
                        name=role_name, 
                        hierarchy_level=level,
                        permissions={"all": True} if level == 1 else {"read": True}
                    )
                    db.add(role)
                    await db.flush()
                    logger.info(f"Rol oluşturuldu: {role_name}")
                roles[role_name] = role

            # 3. Kullanıcıları Oluştur
            password_hash = get_password_hash("123456")
            
            for person in ACADEMIC_STAFF:
                email = generate_email(person["name"])
                
                # Check if user exists
                result = await db.execute(select(User).where(User.email == email))
                user = result.scalar_one_or_none()
                
                if not user:
                    user = User(
                        email=email,
                        password_hash=password_hash,
                        full_name=f"{person['title']} {person['name']}",
                        title=person['title'],
                        role_id=roles[person['role']].id,
                        department_id=depts[person['dept']].id,
                        is_active=True
                    )
                    db.add(user)
                    logger.info(f"Kullanıcı oluşturuldu: {person['name']} ({email})")
                else:
                    logger.info(f"Kullanıcı zaten var: {person['name']}")
            
            await db.commit()
            logger.info("Tüm akademik personel başarıyla eklendi.")
            
        except Exception as e:
            logger.error(f"Hata oluştu: {e}")
            await db.rollback()

if __name__ == "__main__":
    asyncio.run(seed_data())
