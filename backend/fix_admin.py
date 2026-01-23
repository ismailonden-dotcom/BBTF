import psycopg2
import json

# Supabase bağlantı bilgileri
conn = psycopg2.connect(
    host="aws-1-eu-central-1.pooler.supabase.com",
    port=6543,
    database="postgres",
    user="postgres.suanrvrwzygjcgprwbpe",
    password="BbtfAdmin2024!"
)

cursor = conn.cursor()

# ismail.onden kullanıcısını bul
cursor.execute("SELECT id, email, full_name, role_id, secondary_role_ids FROM users WHERE email = %s", 
               ("ismail.onden@istanbul.edu.tr",))
user = cursor.fetchone()

if user:
    print(f"Mevcut durum:")
    print(f"  ID: {user[0]}")
    print(f"  Email: {user[1]}")
    print(f"  Ad: {user[2]}")
    print(f"  Role ID: {user[3]}")
    print(f"  Secondary Roles: {user[4]}")
    
    # role_id = 1 (Dekan - tam yetki) ve secondary_role_ids = [2] (Dekan Yrd)
    # JSON olarak gönder
    secondary_roles_json = json.dumps([2])
    
    cursor.execute("""
        UPDATE users 
        SET role_id = 1, secondary_role_ids = %s
        WHERE email = %s
    """, (secondary_roles_json, "ismail.onden@istanbul.edu.tr"))
    
    conn.commit()
    print("\n✓ Kullanıcı Dekan (role_id=1) olarak güncellendi!")
    
    # Doğrula
    cursor.execute("SELECT role_id, secondary_role_ids FROM users WHERE email = %s", 
                   ("ismail.onden@istanbul.edu.tr",))
    updated = cursor.fetchone()
    print(f"\nGüncel durum:")
    print(f"  Role ID: {updated[0]}")
    print(f"  Secondary Roles: {updated[1]}")
else:
    print("Kullanıcı bulunamadı!")

cursor.close()
conn.close()
