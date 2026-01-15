# Supabase Kurulum Kılavuzu

## 1. Supabase Projesi Oluşturma

1. [supabase.com](https://supabase.com) adresine gidin
2. "Start your project" tıklayın
3. GitHub ile giriş yapın
4. "New project" oluşturun:
   - **Name:** `bbtf-akademik`
   - **Database Password:** Güçlü bir şifre girin (not alın!)
   - **Region:** `eu-central-1` (Frankfurt) seçin (Türkiye'ye yakın)

## 2. Database Migration

1. Supabase Dashboard'da **SQL Editor** açın
2. `supabase_migration.sql` dosyasının içeriğini kopyalayın
3. SQL Editor'e yapıştırın
4. **Run** butonuna tıklayın

> ⚠️ **Not:** pgvector extension varsayılan olarak aktif. Hata alırsanız Dashboard > Database > Extensions'dan "vector" extension'ı aktif edin.

## 3. Connection String Alma

1. **Project Settings** > **Database** gidin
2. **Connection string** bölümünde **URI** seçin
3. Mode olarak **Transaction** seçin (Connection Pooler)
4. Şifrenizi `[YOUR-PASSWORD]` yerine yazın
5. Bu URL'i `.env` dosyasına yapıştırın

Örnek format:
```
postgresql://postgres.abcdefghijk:SifreNiz123@aws-0-eu-central-1.pooler.supabase.com:6543/postgres
```

## 4. .env Dosyasını Güncelleme

```env
DATABASE_URL=postgresql://postgres.PROJE_REF:SIFRENIZ@aws-0-eu-central-1.pooler.supabase.com:6543/postgres
GEMINI_API_KEY=AIza...your-key...
```

## 5. Uygulamayı Başlatma

```bash
# Backend
cd backend
pip install -r requirements.txt
python main.py

# Frontend (ayrı terminal)
cd frontend
npm install
npm run dev
```

## 6. Test Hesapları

| E-posta | Şifre | Rol |
|---------|-------|-----|
| dekan@istanbul.edu.tr | 123456 | Dekan |
| bolumbsk@istanbul.edu.tr | 123456 | Bölüm Başkanı |
| personel1@istanbul.edu.tr | 123456 | Personel |

## Sorun Giderme

### "Could not find the 'vector' type"
Dashboard > Database > Extensions > "vector" ara > Enable

### "Connection refused"
- Transaction mode (port 6543) kullandığınızdan emin olun
- IP kısıtlaması varsa kaldırın (Project Settings > Database > Network)

### "Password authentication failed"
- Connection string'deki şifreyi kontrol edin
- Özel karakterler varsa URL encode yapın
