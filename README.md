# İstanbul Üniversitesi BBTF - AI Tabanlı Akademik Yönetim Sistemi

Bilgisayar ve Bilişim Teknolojileri Fakültesi için AI destekli akademik yönetim, iş yükü ve karar destek sistemi.

## 🚀 Kurulum

### Backend

```bash
cd backend

# Virtual environment oluştur
python -m venv venv
venv\Scripts\activate  # Windows
# source venv/bin/activate  # Linux/Mac

# Bağımlılıkları yükle
pip install -r requirements.txt

# .env dosyasını oluştur
copy .env.example .env
# GEMINI_API_KEY'i düzenle

# PostgreSQL veritabanını oluştur
# PostgreSQL'de: CREATE DATABASE bbtf_db;

# Seed data ekle
python seed.py

# Sunucuyu başlat
python main.py
```

### Frontend

```bash
cd frontend

# Bağımlılıkları yükle
npm install

# Geliştirme sunucusunu başlat
npm run dev
```

## 📚 Özellikler

### 1. Rol Tabanlı Erişim (RBAC)
- **Dekan**: Tüm fakülte verileri (Read-Only)
- **Bölüm Başkanı**: Kendi bölümü (Read/Write)
- **Personel**: Sadece kendi verileri

### 2. İş Yükü Yönetimi
- Ağırlık katsayıları ile efor hesaplama
- Bölüm ve fakülte raporları
- Adil dağılım analizi

### 3. Toplantı Otomasyonu (AI)
- PDF/Word tutanak yükleme
- OCR ile metin çıkarma
- AI ile karar ve görev çıkarma
- Kurumsal hafıza (Semantic Search)

### 4. Görev Delegasyonu
- Hiyerarşik alt görevler
- Delege izleme
- İlerleme takibi

### 5. Resmi Yazı Oluşturucu
- EBYS formatında şablonlar
- AI destekli içerik üretimi

## 🔑 Test Hesapları

| Rol | E-posta | Şifre |
|-----|---------|-------|
| Dekan | dekan@istanbul.edu.tr | 123456 |
| Bölüm Başkanı | bolumbsk@istanbul.edu.tr | 123456 |
| Personel | personel1@istanbul.edu.tr | 123456 |

## 🛠 Teknolojiler

- **Frontend**: Next.js 14, React 18, Tailwind CSS
- **Backend**: Python, FastAPI, SQLAlchemy
- **Database**: PostgreSQL + pgvector
- **AI**: Google Gemini API, LangChain

## 📁 Proje Yapısı

```
BBTF/
├── backend/
│   ├── main.py              # FastAPI app
│   ├── models.py            # SQLAlchemy models
│   ├── schemas.py           # Pydantic schemas
│   ├── database.py          # DB connection
│   ├── config.py            # Settings
│   ├── seed.py              # Initial data
│   ├── routers/             # API endpoints
│   └── services/            # Business logic
└── frontend/
    ├── app/                 # Next.js pages
    ├── lib/                 # API & store
    └── components/          # React components
```
