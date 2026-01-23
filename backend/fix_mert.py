import psycopg2

# Supabase bağlantısı
conn = psycopg2.connect(
    host="aws-1-eu-central-1.pooler.supabase.com",
    port=6543,
    database="postgres",
    user="postgres.suanrvrwzygjcgprwbpe",
    password="BbtfAdmin2024!"
)

cursor = conn.cursor()

# Mert Sülük'ü kontrol et
cursor.execute("SELECT id, email, full_name, role_id, secondary_role_ids FROM users WHERE email LIKE '%mert%'")
user = cursor.fetchone()

if user:
    print(f"Mevcut durum:")
    print(f"  ID: {user[0]}")
    print(f"  Email: {user[1]}")
    print(f"  Ad: {user[2]}")
    print(f"  Role ID: {user[3]}")
    print(f"  Secondary Roles: {user[4]}")
    
    # Başasistan role_id = 5
    if user[3] != 5:
        cursor.execute("""
            UPDATE users 
            SET role_id = 5
            WHERE email LIKE '%mert%'
        """)
        conn.commit()
        print("\n✓ Mert Sülük Başasistan (role_id=5) olarak güncellendi!")
    else:
        print("\n✓ Mert Sülük zaten Başasistan (role_id=5)")
else:
    print("Kullanıcı bulunamadı!")

cursor.close()
conn.close()
