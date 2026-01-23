import psycopg2
import asyncio
from datetime import date

conn = psycopg2.connect(
    host="aws-1-eu-central-1.pooler.supabase.com",
    port=6543,
    database="postgres",
    user="postgres.suanrvrwzygjcgprwbpe",
    password="BbtfAdmin2024!"
)

cursor = conn.cursor()

print("1. Academic Terms tablosu oluşturuluyor...")
cursor.execute("""
    CREATE TABLE IF NOT EXISTS academic_terms (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL, -- Örn: 2025-2026 Güz
        year VARCHAR(20) NOT NULL,  -- Örn: 2025/2026
        term_type VARCHAR(20) NOT NULL, -- Fall, Spring, Summer
        is_active BOOLEAN DEFAULT FALSE,
        start_date DATE,
        end_date DATE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
""")

print("2. Dönemler ekleniyor...")
# Önce hepsini pasif yap veya temizle (demo için temizlemek daha güvenli olabilir ama production değil)
# İlerleme stratejisi: Varsa güncelle, yoksa ekle.

# 2025-2026 Güz (Geçmiş Dönem)
cursor.execute("""
    INSERT INTO academic_terms (name, year, term_type, is_active)
    VALUES ('2025-2026 Güz', '2025/2026', 'Fall', FALSE)
    ON CONFLICT DO NOTHING
""")

# 2025-2026 Bahar (AKTİF DÖNEM)
cursor.execute("""
    INSERT INTO academic_terms (name, year, term_type, is_active)
    VALUES ('2025-2026 Bahar', '2025/2026', 'Spring', TRUE)
    ON CONFLICT DO NOTHING
""")

# ID'leri alalım
cursor.execute("SELECT id FROM academic_terms WHERE term_type='Fall' LIMIT 1")
fall_term_id = cursor.fetchone()[0]

cursor.execute("SELECT id FROM academic_terms WHERE term_type='Spring' LIMIT 1")
spring_term_id = cursor.fetchone()[0]

print(f"   - Güz ID: {fall_term_id}")
print(f"   - Bahar ID: {spring_term_id}")

print("3. Tablolara term_id kolonu ekleniyor...")

# assistant_tasks tablosuna term_id ekle
try:
    cursor.execute("ALTER TABLE assistant_tasks ADD COLUMN term_id INTEGER REFERENCES academic_terms(id)")
    print("   - assistant_tasks tablosuna term_id eklendi.")
except psycopg2.errors.DuplicateColumn:
    conn.rollback() # Hata olursa rollback yap
    print("   - assistant_tasks tablosunda term_id zaten var.")
except Exception as e:
    print(f"   ! Hata: {e}")

# workloads tablosuna term_id ekle
try:
    cursor.execute("ALTER TABLE workloads ADD COLUMN term_id INTEGER REFERENCES academic_terms(id)")
    print("   - workloads tablosuna term_id eklendi.")
except psycopg2.errors.DuplicateColumn:
    conn.rollback()
    print("   - workloads tablosunda term_id zaten var.")
except Exception as e:
    print(f"   ! Hata: {e}")

conn.commit()

print("4. Mevcut veriler Güz dönemine aktarılıyor...")
# Tüm assistant_tasks ve workloads kayıtlarını Güz dönemine ata (eğer null ise)
cursor.execute("UPDATE assistant_tasks SET term_id = %s WHERE term_id IS NULL", (fall_term_id,))
cursor.execute("UPDATE workloads SET term_id = %s WHERE term_id IS NULL", (fall_term_id,))

conn.commit()
print("✓ Veritabanı güncellemesi tamamlandı!")

cursor.close()
conn.close()
