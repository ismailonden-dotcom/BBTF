-- =====================================================
-- BBTF Akademik Yönetim Sistemi - Supabase Migration
-- Run this in Supabase SQL Editor
-- =====================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- =====================================================
-- 1. ROLES (Roller)
-- =====================================================
CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    hierarchy_level INTEGER NOT NULL DEFAULT 5,
    permissions JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- 2. DEPARTMENTS (Bölümler)
-- =====================================================
CREATE TABLE IF NOT EXISTS departments (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(20) UNIQUE,
    head_id INTEGER,
    parent_department_id INTEGER REFERENCES departments(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- 3. USERS (Kullanıcılar)
-- =====================================================
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    title VARCHAR(100),
    phone VARCHAR(50),
    role_id INTEGER REFERENCES roles(id),
    department_id INTEGER REFERENCES departments(id),
    is_active BOOLEAN DEFAULT TRUE,
    dynamic_roles JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add foreign key for department head
ALTER TABLE departments ADD CONSTRAINT fk_department_head 
    FOREIGN KEY (head_id) REFERENCES users(id);

-- =====================================================
-- 4. WEIGHT_FACTORS (Ağırlık Katsayıları)
-- =====================================================
CREATE TABLE IF NOT EXISTS weight_factors (
    id SERIAL PRIMARY KEY,
    task_type VARCHAR(100) NOT NULL UNIQUE,
    weight DECIMAL(5,2) NOT NULL DEFAULT 1.0,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- 5. WORKLOADS (İş Yükleri)
-- =====================================================
CREATE TABLE IF NOT EXISTS workloads (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    task_name VARCHAR(255) NOT NULL,
    task_type VARCHAR(100),
    weight_factor_id INTEGER REFERENCES weight_factors(id),
    weekly_hours DECIMAL(5,2) NOT NULL,
    semester VARCHAR(20),
    academic_year VARCHAR(20),
    notes TEXT,
    created_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- 6. MEETINGS (Toplantılar)
-- =====================================================
CREATE TABLE IF NOT EXISTS meetings (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    meeting_type VARCHAR(100),
    meeting_date TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE,
    location VARCHAR(255),
    agenda TEXT,
    minutes_text TEXT,
    minutes_file_path VARCHAR(500),
    status VARCHAR(50) DEFAULT 'scheduled',
    department_id INTEGER REFERENCES departments(id),
    created_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- 7. MEETING_DECISIONS (Toplantı Kararları)
-- =====================================================
CREATE TABLE IF NOT EXISTS meeting_decisions (
    id SERIAL PRIMARY KEY,
    meeting_id INTEGER NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
    decision_number INTEGER,
    decision_text TEXT NOT NULL,
    assigned_to INTEGER REFERENCES users(id),
    due_date DATE,
    status VARCHAR(50) DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- 8. MEETING_EMBEDDINGS (Semantik Arama için Vektörler)
-- =====================================================
CREATE TABLE IF NOT EXISTS meeting_embeddings (
    id SERIAL PRIMARY KEY,
    meeting_id INTEGER NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
    content_chunk TEXT NOT NULL,
    chunk_index INTEGER DEFAULT 0,
    embedding vector(768),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for vector similarity search
CREATE INDEX IF NOT EXISTS idx_meeting_embeddings_vector 
    ON meeting_embeddings USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- =====================================================
-- 9. TASKS (Görevler - Self-referencing for delegation)
-- =====================================================
CREATE TABLE IF NOT EXISTS tasks (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    assigned_to INTEGER REFERENCES users(id),
    assigned_by INTEGER REFERENCES users(id),
    parent_task_id INTEGER REFERENCES tasks(id),
    source_decision_id INTEGER REFERENCES meeting_decisions(id),
    priority VARCHAR(20) DEFAULT 'medium',
    status VARCHAR(50) DEFAULT 'pending',
    due_date DATE,
    completed_at TIMESTAMP WITH TIME ZONE,
    delegation_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- 10. OFFICIAL_DOCUMENTS (Resmi Yazılar)
-- =====================================================
CREATE TABLE IF NOT EXISTS official_documents (
    id SERIAL PRIMARY KEY,
    document_number VARCHAR(100),
    document_date DATE DEFAULT CURRENT_DATE,
    subject VARCHAR(500) NOT NULL,
    content TEXT,
    source_decision_id INTEGER REFERENCES meeting_decisions(id),
    template_type VARCHAR(50),
    created_by INTEGER REFERENCES users(id),
    approved_by INTEGER REFERENCES users(id),
    status VARCHAR(50) DEFAULT 'draft',
    file_path VARCHAR(500),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- 11. CALENDAR_EVENTS (Takvim Etkinlikleri)
-- =====================================================
CREATE TABLE IF NOT EXISTS calendar_events (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    event_type VARCHAR(50),
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE,
    all_day BOOLEAN DEFAULT FALSE,
    location VARCHAR(255),
    user_id INTEGER REFERENCES users(id),
    department_id INTEGER REFERENCES departments(id),
    meeting_id INTEGER REFERENCES meetings(id),
    task_id INTEGER REFERENCES tasks(id),
    is_recurring BOOLEAN DEFAULT FALSE,
    recurrence_rule VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- 12. AUDIT_LOGS (Denetim Kayıtları)
-- =====================================================
CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    table_name VARCHAR(100),
    record_id INTEGER,
    old_values JSONB,
    new_values JSONB,
    ip_address VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- INDEXES
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_department ON users(department_id);
CREATE INDEX IF NOT EXISTS idx_workloads_user ON workloads(user_id);
CREATE INDEX IF NOT EXISTS idx_meetings_date ON meetings(meeting_date);
CREATE INDEX IF NOT EXISTS idx_tasks_assigned ON tasks(assigned_to);
CREATE INDEX IF NOT EXISTS idx_tasks_parent ON tasks(parent_task_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);

-- =====================================================
-- SEED DATA - Roles
-- =====================================================
INSERT INTO roles (name, hierarchy_level, description, permissions) VALUES
    ('Dekan', 1, 'Fakülte Dekanı - Tüm veriye read-only erişim', '["view_all", "view_reports"]'::jsonb),
    ('Dekan Yardımcısı', 2, 'Dekan Yardımcısı', '["view_all", "view_reports"]'::jsonb),
    ('Bölüm Başkanı', 3, 'Bölüm Başkanı - Bölüm verilerini yönetir', '["view_department", "manage_department", "assign_tasks"]'::jsonb),
    ('Bölüm Başkan Yardımcısı', 4, 'Bölüm Başkan Yardımcısı', '["view_department", "manage_workload"]'::jsonb),
    ('Personel', 5, 'Akademik/İdari Personel', '["view_own", "manage_own"]'::jsonb)
ON CONFLICT (name) DO NOTHING;

-- =====================================================
-- SEED DATA - Departments
-- =====================================================
INSERT INTO departments (name, code) VALUES
    ('Bilgisayar Mühendisliği', 'BM'),
    ('Yazılım Mühendisliği', 'YM'),
    ('Bilişim Sistemleri Mühendisliği', 'BSM'),
    ('Bilgisayar Bilimleri', 'BB')
ON CONFLICT (code) DO NOTHING;

-- =====================================================
-- SEED DATA - Weight Factors
-- =====================================================
INSERT INTO weight_factors (task_type, weight, description) VALUES
    ('Lisans Dersi', 1.0, 'Standart lisans dersi'),
    ('Lisansüstü Dersi', 1.5, 'Yükseklisans/Doktora dersi'),
    ('Laboratuvar', 0.5, 'Lab uygulaması'),
    ('Proje Danışmanlığı', 0.25, 'Öğrenci proje danışmanlığı'),
    ('Tez Danışmanlığı', 2.0, 'Yükseklisans/Doktora tez danışmanlığı'),
    ('İdari Görev', 1.5, 'Bölüm/Fakülte idari görevi'),
    ('Komisyon Üyeliği', 0.5, 'Komisyon üyeliği'),
    ('Koordinatörlük', 1.0, 'Program/Proje koordinatörlüğü')
ON CONFLICT (task_type) DO NOTHING;

-- =====================================================
-- SEED DATA - Test Users (password: 123456)
-- Password hash for '123456' using bcrypt
-- =====================================================
INSERT INTO users (email, password_hash, full_name, title, role_id, department_id) VALUES
    ('dekan@istanbul.edu.tr', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4eVXKZ6rGfPBGWyK', 'Prof. Dr. Ahmet Yılmaz', 'Prof. Dr.', 1, 1),
    ('dekanyrd@istanbul.edu.tr', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4eVXKZ6rGfPBGWyK', 'Prof. Dr. Mehmet Kaya', 'Prof. Dr.', 2, 1),
    ('bolumbsk@istanbul.edu.tr', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4eVXKZ6rGfPBGWyK', 'Prof. Dr. Fatma Demir', 'Prof. Dr.', 3, 1),
    ('bolumbskyrd@istanbul.edu.tr', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4eVXKZ6rGfPBGWyK', 'Doç. Dr. Ali Öztürk', 'Doç. Dr.', 4, 1),
    ('personel1@istanbul.edu.tr', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4eVXKZ6rGfPBGWyK', 'Dr. Öğr. Üyesi Ayşe Çelik', 'Dr. Öğr. Üyesi', 5, 1),
    ('personel2@istanbul.edu.tr', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4eVXKZ6rGfPBGWyK', 'Arş. Gör. Mustafa Şahin', 'Arş. Gör.', 5, 1),
    ('personel3@istanbul.edu.tr', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4eVXKZ6rGfPBGWyK', 'Arş. Gör. Zeynep Arslan', 'Arş. Gör.', 5, 2)
ON CONFLICT (email) DO NOTHING;

-- =====================================================
-- Success message
-- =====================================================
DO $$
BEGIN
    RAISE NOTICE '✅ BBTF Database migration completed successfully!';
    RAISE NOTICE 'Test accounts created with password: 123456';
    RAISE NOTICE '- dekan@istanbul.edu.tr (Dekan)';
    RAISE NOTICE '- bolumbsk@istanbul.edu.tr (Bölüm Başkanı)';
    RAISE NOTICE '- personel1@istanbul.edu.tr (Personel)';
END $$;
