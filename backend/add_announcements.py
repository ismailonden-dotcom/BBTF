import psycopg2

conn = psycopg2.connect(
    host="aws-1-eu-central-1.pooler.supabase.com",
    port=6543,
    database="postgres",
    user="postgres.suanrvrwzygjcgprwbpe",
    password="BbtfAdmin2024!"
)

cursor = conn.cursor()

# Duyuru ekle
cursor.execute("""
    INSERT INTO announcements (title, content, priority, department_id, created_by)
    VALUES (%s, %s, %s, %s, %s)
    ON CONFLICT DO NOTHING
""", (
    'Bahar Dönemi Kayıtları',
    '2025-2026 Bahar dönemi kayıtları 27 Ocak tarihinde başlayacaktır. Tüm öğrencilerin kayıt işlemlerini tamamlaması gerekmektedir.',
    'important',
    1,
    1
))

cursor.execute("""
    INSERT INTO announcements (title, content, priority, department_id, created_by)
    VALUES (%s, %s, %s, %s, %s)
    ON CONFLICT DO NOTHING
""", (
    'Yeni Dönem Toplantısı',
    'Bölüm toplantısı 28 Ocak 2026 saat 14:00 da yapılacaktır.',
    'normal',
    1,
    1
))

conn.commit()
print("✓ Duyurular eklendi!")

# Kontrol
cursor.execute("SELECT id, title, priority FROM announcements")
for row in cursor.fetchall():
    print(f"  - {row[1]} ({row[2]})")

cursor.close()
conn.close()
