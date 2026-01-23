import psycopg2

conn = psycopg2.connect(
    host="aws-1-eu-central-1.pooler.supabase.com",
    port=6543,
    database="postgres",
    user="postgres.suanrvrwzygjcgprwbpe",
    password="BbtfAdmin2024!"
)

cursor = conn.cursor()

# Asistan görevleri tablosu oluştur
cursor.execute("""
    CREATE TABLE IF NOT EXISTS assistant_tasks (
        id SERIAL PRIMARY KEY,
        task_name VARCHAR(500) NOT NULL,
        assigned_person_id INTEGER REFERENCES users(id),
        monthly_frequency FLOAT DEFAULT 1,
        single_task_load FLOAT DEFAULT 1,
        difficulty INTEGER DEFAULT 3,
        department_id INTEGER REFERENCES departments(id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
""")

conn.commit()
print("✓ assistant_tasks tablosu oluşturuldu!")

cursor.close()
conn.close()
