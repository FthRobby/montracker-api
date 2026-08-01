# Dashboard Setup Guide

## Overview

Dashboard Montrack menggunakan **one-time token authentication** yang dikirim melalui bot Telegram. User tidak perlu login dengan username/password — cukup klik link dari bot.

## Database Setup

### 1. Run Migration

Jalankan SQL migration di Supabase:

```bash
# Copy isi dari migrations/001_create_dashboard_tokens.sql
# dan execute di Supabase SQL Editor
```

Atau jalankan langsung melalui Supabase CLI:

```sql
-- Create dashboard_tokens table
CREATE TABLE IF NOT EXISTS dashboard_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_chat_id TEXT NOT NULL,
  token TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_dashboard_tokens_token ON dashboard_tokens(token);
CREATE INDEX IF NOT EXISTS idx_dashboard_tokens_user_chat_id ON dashboard_tokens(user_chat_id);
CREATE INDEX IF NOT EXISTS idx_dashboard_tokens_expires_at ON dashboard_tokens(expires_at);
```

### 2. Environment Variables

Tambahkan ke `.env`:

```env
DASHBOARD_URL=http://localhost:4200  # Development
# DASHBOARD_URL=https://dashboard.montrack.app  # Production (setelah deploy Angular)
```

## How It Works

### Authentication Flow

```
1. User klik tombol "📊 Lihat di Dashboard" di bot Telegram
2. Backend generate token sekali pakai (valid 5 menit)
3. Token disimpan ke tabel dashboard_tokens
4. Bot kirim link: {DASHBOARD_URL}/auth?token=xxxxx
5. User klik link → Angular app call POST /dashboard/auth/verify
6. Backend validasi token:
   - Cek token exists & belum used & belum expired
   - Mark token as used = true
   - Return session token
7. Angular simpan session → redirect ke /dashboard
8. User bisa lihat data transaksi (filtered by user_chat_id)
```

### Security Features

- ✅ Token hanya valid 5 menit
- ✅ Token hanya bisa dipakai 1 kali (one-time use)
- ✅ Token di-generate dengan `crypto.randomBytes(32)` (secure)
- ✅ Data user terisolasi per `user_chat_id`
- ✅ Session token terpisah dari dashboard token

## API Endpoints

### 1. Generate Token (Internal)

**POST** `/dashboard/token`

```json
// Request
{
  "userChatId": "968710603"
}

// Response
{
  "link": "http://localhost:4200/auth?token=abc123..."
}
```

### 2. Verify Token (Angular App)

**POST** `/dashboard/auth/verify`

```json
// Request
{
  "token": "abc123..."
}

// Response (Success)
{
  "userChatId": "968710603",
  "sessionToken": "eyJhbGciOi..."
}

// Response (Error)
// HTTP 401
{
  "message": "Token tidak valid atau sudah kedaluwarsa"
}
```

### 3. Get Transactions (Protected)

**GET** `/dashboard/transactions`

```
Headers:
  Authorization: Bearer {sessionToken}

Response:
[
  {
    "id": "uuid",
    "user_chat_id": "968710603",
    "type": "pengeluaran",
    "amount": "50000",
    "description": "makan siang",
    "category": "Makanan",
    "created_at": "2026-08-01T10:00:00Z"
  },
  ...
]
```

### 4. Get Statistics (Protected)

**GET** `/dashboard/stats`

```
Headers:
  Authorization: Bearer {sessionToken}

Response:
{
  "totalIncome": 5000000,
  "totalExpense": 3000000,
  "balance": 2000000,
  "categoryBreakdown": {
    "Makanan": { "income": 0, "expense": 500000 },
    "Gaji": { "income": 5000000, "expense": 0 }
  },
  "transactionCount": 42
}
```

## Testing

### 1. Test Token Generation

```bash
# Di bot Telegram
/start
# Klik tombol "📊 Lihat di Dashboard"
# Bot akan kirim link dengan token
```

### 2. Test Token Verification (Manual)

```bash
curl -X POST http://localhost:3000/dashboard/auth/verify \
  -H "Content-Type: application/json" \
  -d '{"token":"TOKEN_DARI_BOT"}'
```

### 3. Verify in Database

```sql
-- Cek token yang di-generate
SELECT * FROM dashboard_tokens 
WHERE user_chat_id = '968710603'
ORDER BY created_at DESC
LIMIT 5;

-- Cek token yang sudah used
SELECT * FROM dashboard_tokens 
WHERE used = true;

-- Cek token yang expired
SELECT * FROM dashboard_tokens 
WHERE expires_at < NOW();
```

## Maintenance

### Clean Up Old Tokens

Token yang sudah lebih dari 1 hari sebaiknya dihapus untuk menjaga ukuran database:

```sql
-- Manual cleanup
DELETE FROM dashboard_tokens
WHERE expires_at < NOW() - INTERVAL '1 day';

-- Or use the function
SELECT cleanup_expired_dashboard_tokens();
```

Untuk production, setup cron job di Supabase atau Railway:

```sql
-- Supabase: Use pg_cron extension
SELECT cron.schedule(
  'cleanup-dashboard-tokens',
  '0 2 * * *', -- Run at 2 AM daily
  $$SELECT cleanup_expired_dashboard_tokens()$$
);
```

## Next Steps

1. ✅ Backend setup complete
2. ⏳ Deploy Angular dashboard app
3. ⏳ Update `DASHBOARD_URL` environment variable
4. ⏳ Setup proper JWT session tokens (currently using random bytes)
5. ⏳ Add rate limiting for token generation
6. ⏳ Setup monitoring for token usage

## Troubleshooting

### "Token tidak valid"

- Pastikan token belum expired (5 menit)
- Pastikan token belum pernah dipakai
- Cek database: `SELECT * FROM dashboard_tokens WHERE token = 'xxx'`

### "Failed to generate dashboard token"

- Cek koneksi ke Supabase
- Pastikan tabel `dashboard_tokens` sudah dibuat
- Cek logs backend: `railway logs`

### Link tidak muncul di bot

- Cek `DASHBOARD_URL` di `.env`
- Cek logs backend untuk error
- Pastikan DashboardService di-inject dengan benar

---