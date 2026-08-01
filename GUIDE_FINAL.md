# 📘 be-montrack - Complete Setup & Usage Guide

> **Telegram Bot for Expense & Income Tracking**  
> Version 2.0.0 | Last Updated: August 1, 2026

---

## 📋 Table of Contents

1. [Overview](#overview)
2. [Prerequisites](#prerequisites)
3. [Setup Telegram Bot](#setup-telegram-bot)
4. [Setup Supabase Database](#setup-supabase-database)
5. [Setup Project](#setup-project)
6. [Usage Guide](#usage-guide)
7. [Reset Data Feature](#reset-data-feature)
8. [API Endpoints](#api-endpoints)
9. [Troubleshooting](#troubleshooting)

---

## Overview

**be-montrack** is a NestJS application integrated with Telegram Bot for tracking expenses and income. Data is stored in Supabase (PostgreSQL) with features:

✅ Expense & income tracking  
✅ Auto-categorization based on keywords  
✅ Inline keyboard buttons for reports  
✅ Complete statistics (total, balance, top categories)  
✅ Data reset with confirmation  
✅ Multi-user support  

---

## Prerequisites

Before starting, make sure you have:

- **Node.js** (v18 or newer)
- **npm** or **yarn**
- **Telegram** account
- **Supabase** account (free tier available)

---

## Setup Telegram Bot

### 1. Create New Bot

1. Open Telegram and search for `@BotFather`
2. Send command `/newbot`
3. Follow the instructions:
   - Bot name: `MonTrack Bot` (or any name)
   - Username: `montrack_bot` (must be unique, ends with `_bot`)

4. **Save the Token** provided:
   ```
   example_your_token:asdjhGUY#IUiuhasdkjhi81
   ```

### 2. Get Your Chat ID

**Method 1: Via @userinfobot**
1. Search `@userinfobot` in Telegram
2. Click Start
3. Bot will provide your Chat ID
4. Save the Chat ID (example: `9982123345`)

**Method 2: Via API**
1. Send any message to your bot
2. Open browser, access:
   ```
   https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates
   ```
3. Find `"chat":{"id":9982123345}` in the response
4. Save that Chat ID

---

## Setup Supabase Database

### 1. Create New Project

1. Login to https://supabase.com
2. Click **"New Project"**
3. Fill in:
   - Name: `montrack`
   - Database Password: (create strong password, save it!)
   - Region: `Southeast Asia (Singapore)` (choose nearest)
4. Click **"Create new project"**
5. Wait 1-2 minutes until project is ready

### 2. Get Credentials

1. After project is ready, open **"Settings"** → **"API"**
2. Save the following information:

**Project URL:**
```
https://abc123xyz.supabase.co
```

**anon/public key:**
```
eyYOUR_PUCLIC_KEY
```

The token is using eY in the beginning and is long. Copy it carefully.

### 3. Create Database Table

1. Open **"SQL Editor"**
2. Click **"New Query"**
3. Copy-paste this SQL:

```sql
-- Create transactions table
CREATE TABLE IF NOT EXISTS transactions (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  date DATE NOT NULL,
  amount INTEGER NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('expense', 'income')),
  user_chat_id TEXT
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_user_chat_id ON transactions(user_chat_id);
CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category);

-- Disable RLS for development (for production, create RLS policies)
ALTER TABLE transactions DISABLE ROW LEVEL SECURITY;

-- Verify table
SELECT * FROM transactions LIMIT 1;
```

4. Click **"Run"** or press `Ctrl/Cmd + Enter`
5. Make sure success message appears

### 4. Verify Table

1. Open **"Table Editor"**
2. Check that `transactions` table exists with columns:
   - `id` (bigint)
   - `created_at` (timestamptz)
   - `date` (date)
   - `amount` (integer)
   - `description` (text)
   - `category` (text)
   - `type` (text)
   - `user_chat_id` (text)

---

## Setup Project

### 1. Clone & Install Dependencies

```bash
# Clone repository (if from git)
git clone <repository-url>
cd be-montrack

# Install dependencies
npm install
```

### 2. Setup Environment Variables

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

2. Edit `.env` file:
   ```bash
   nano .env
   # or
   code .env
   ```

3. Fill with the credentials you collected:

```env
# Telegram Bot Configuration
TELEGRAM_BOT_TOKEN=example_your_token:asdjhGUY#IUiuhasdkjhi81
TELEGRAM_CHAT_ID=9982123345

# Supabase Configuration
SUPABASE_URL=https://abc123xyz.supabase.co
SUPABASE_KEY=eyYOUR_PUCLIC_KEY

# Application Configuration
PORT=3000
NODE_ENV=development
```

4. Save and close editor

### 3. Build & Run

```bash
# Development mode (with auto-reload)
npm run start:dev

# Build for production
npm run build

# Run production
npm run start:prod
```

### 4. Test Connection

**Test Supabase:**
```bash
curl http://localhost:3000/supabase/test
```

Expected response:
```json
{
  "success": true,
  "message": "Supabase connection successful"
}
```

**Test Telegram Bot:**
```bash
curl http://localhost:3000/telegram/status
```

Expected response:
```json
{
  "status": "connected",
  "bot": {
    "id": 123456789,
    "is_bot": true,
    "first_name": "YourBotName",
    "username": "your_bot_username"
  }
}
```

### 5. Test Bot in Telegram

1. Open Telegram
2. Search for your bot (`@your_bot_username`)
3. Click **Start**
4. Send test message: `12k buy snacks`
5. Bot should reply with confirmation

---

## Usage Guide

### 1. Recording Expenses

Bot automatically detects expenses from message format:

**Format:**
```
[amount] [description]
or
[description] [amount]
```

**Examples:**
```
12k buy snacks
50000 lunch
2.5m rent payment
gas for car 50k
100k buy data plan
grab to office 25000
```

**Supported units:**
- `k`, `rb`, `ribu` = x1,000
- `jt`, `juta`, `m` = x1,000,000
- No unit = direct amount

**Bot will:**
1. Parse amount and description
2. Auto-detect category
3. Save to database
4. Send confirmation + report buttons

### 2. Recording Income

Use income keywords: `masuk`, `gaji`, `terima`, `dapat`, `pendapatan`, `salary`, `receive`, `income`

**Examples:**
```
5m salary received
got salary 5000000
receive 1m from freelance
income 2m from business
got bonus 500k
received 300k from sale
```

### 3. Auto-Categorization

#### Expense Categories

| Category | Keywords |
|----------|----------|
| **Food** | makan, jajan, mie, nasi, batagor, soto, bakso, kopi, teh, somay, snack, restoran, warung, food, eat, lunch, dinner, breakfast |
| **Transportation** | bensin, taksi, ojek, grab, gojek, bis, bus, kereta, motor, mobil, parkir, tol, gas, taxi, uber, transport, car, bike |
| **Utilities** | listrik, air, wifi, internet, pulsa, telepon, token, pdam, pln, kuota, paket data, electricity, water, phone, data |
| **Shopping** | belanja, beli, shopping, pakaian, sepatu, tas, baju, celana, toko, buy, purchase, clothes, shoes, bag |
| **Entertainment** | hiburan, bioskop, nonton, gaming, game, musik, konser, netflix, spotify, movie, watch, entertainment |
| **Health** | kesehatan, obat, rumah sakit, dokter, apotek, vaksin, klinik, vitamin, health, medicine, hospital, doctor, pharmacy |
| **Other** | Default if no match |

#### Income Categories

| Category | Keywords |
|----------|----------|
| **Salary** | gaji, salary, upah, thr, bonus, wage, pay |
| **Business** | bisnis, usaha, dagang, jual, penjualan, omset, business, sales, revenue |
| **Freelance** | freelance, projek, project, klien, client, gig |
| **Investment** | investasi, dividen, saham, reksadana, crypto, investment, dividend, stock |
| **Gift** | hadiah, gift, bonus, thr, angpao, present |
| **Other Income** | Default |

### 4. Inline Keyboard Buttons

After recording each transaction, bot displays 4 buttons:

#### 📊 View All
Shows last 20 transactions (combined expenses + income)

**Sample output:**
```
📊 ALL TRANSACTIONS (Last 20)

1. 💸 2026-08-01
   - Rp 12,000
   buy snacks (Food)

2. 💰 2026-08-01
   + Rp 5,000,000
   salary received (Salary)
```

#### 📈 Statistics
Complete financial summary

**Sample output:**
```
📈 FINANCIAL STATISTICS

💸 Total Expenses: Rp 500,000
💰 Total Income: Rp 10,000,000
💵 Balance: Rp 9,500,000

📊 Total Transactions: 25

Top Expense Category:
  Food: Rp 200,000

Top Income Source:
  Salary: Rp 8,000,000
```

#### 💸 Expenses
Expense-specific report with category breakdown

**Sample output:**
```
💸 EXPENSE REPORT

💰 Total: Rp 500,000
📊 Count: 15 transactions
🔝 Top Category: Food (Rp 200,000)

By Category:
  • Food: Rp 200,000
  • Transportation: Rp 150,000
  • Utilities: Rp 100,000
  • Other: Rp 50,000
```

#### 💰 Income
Income-specific report with source breakdown

**Sample output:**
```
💰 INCOME REPORT

💵 Total: Rp 10,000,000
📊 Count: 5 transactions
🔝 Top Source: Salary (Rp 8,000,000)

By Category:
  • Salary: Rp 8,000,000
  • Freelance: Rp 1,500,000
  • Business: Rp 500,000
```

### 5. Complete Usage Scenarios

#### Scenario 1: Daily Tracking
```
User: 12k buy fried rice

Bot: ✅ Expense recorded successfully!
     💸 Amount: Rp 12,000
     📝 Description: buy fried rice
     🏷️ Category: Food
     📅 Date: 2026-08-01
     [Buttons: View All | Statistics]
     [Buttons: Expenses | Income]

User: *clicks "Statistics"*

Bot: 📈 FINANCIAL STATISTICS
     [displays complete statistics]
```

#### Scenario 2: Recording Salary
```
User: salary received 5m

Bot: ✅ Income recorded successfully!
     💰 Amount: Rp 5,000,000
     📝 Description: salary received
     🏷️ Category: Salary
     📅 Date: 2026-08-01
     [Buttons: View All | Statistics]
     [Buttons: Expenses | Income]

User: *clicks "Income"*

Bot: 💰 INCOME REPORT
     [income details]
```

---

## Reset Data Feature

### Reset Types

#### 1. Reset All Data
Deletes **all expenses and income**

**Commands:**
```
reset
reset all
reset all data
```

#### 2. Reset Expense Data
Deletes **expenses only**

**Commands:**
```
reset pengeluaran
reset expenses
reset expense
```

#### 3. Reset Income Data
Deletes **income only**

**Commands:**
```
reset pemasukan
reset income
```

#### 4. Reset This Month
Deletes **current month data only**

**Commands:**
```
reset bulan ini
reset this month
reset pengeluaran bulan ini
reset expenses this month
```

### How to Use Reset

#### Example 1: Reset All Data
```
User: reset

Bot: ⚠️ RESET CONFIRMATION
     
     You will delete all expense and income data (ALL DATA).
     
     ⚠️ WARNING: This action CANNOT be undone!
     
     Type "YES RESET" to continue or any other message to cancel.

User: YES RESET

Bot: ✅ RESET SUCCESSFUL
     
     25 transaction records have been deleted.
     
     💡 You can start recording new transactions now.
```

#### Example 2: Reset This Month's Expenses
```
User: reset expenses this month

Bot: ⚠️ RESET CONFIRMATION
     
     You will delete all expense data for August 2026.
     
     ⚠️ WARNING: This action CANNOT be undone!
     
     Type "YES RESET" to continue or any other message to cancel.

User: YES RESET

Bot: ✅ RESET SUCCESSFUL
     
     15 expense records for this month have been deleted.
```

#### Example 3: Cancel Reset
```
User: reset

Bot: ⚠️ RESET CONFIRMATION
     [confirmation message]

User: cancel

Bot: ❌ Reset cancelled.
```

### Reset Security

1. **Mandatory Confirmation**: Must type "YES RESET" or "YA RESET" (case-insensitive)
2. **30-second Timeout**: Auto-cancel if no response
3. **User Isolation**: Only reset your own data
4. **Explicit Warning**: Clear warning before execution

### Reset Quick Reference

| Command | Effect |
|---------|--------|
| `reset` | Delete all data |
| `reset expenses` | Delete all expenses |
| `reset income` | Delete all income |
| `reset this month` | Delete this month's data |
| `reset expenses this month` | Delete this month's expenses |
| `YES RESET` or `YA RESET` | Confirm reset |
| `[other message]` | Cancel reset |

---

## API Endpoints

### Supabase Endpoints

#### GET /supabase/test
Test Supabase connection

```bash
curl http://localhost:3000/supabase/test
```

**Response:**
```json
{
  "success": true,
  "message": "Supabase connection successful"
}
```

#### GET /supabase/transactions
Get last 20 transactions

```bash
curl http://localhost:3000/supabase/transactions
```

**Response:**
```json
{
  "success": true,
  "count": 20,
  "data": [
    {
      "id": 1,
      "date": "2026-08-01",
      "amount": 12000,
      "description": "buy snacks",
      "category": "Food",
      "type": "expense",
      "user_chat_id": "968710603"
    }
  ]
}
```

#### GET /supabase/transactions/:type
Get transactions by type (expense/income)

```bash
# Expenses
curl http://localhost:3000/supabase/transactions/expense

# Income
curl http://localhost:3000/supabase/transactions/income
```

#### GET /supabase/stats
Get complete statistics

```bash
curl http://localhost:3000/supabase/stats
```

**Response:**
```json
{
  "success": true,
  "data": {
    "totalExpense": 500000,
    "totalIncome": 10000000,
    "balance": 9500000,
    "topExpenseCategory": {
      "category": "Food",
      "amount": 200000
    },
    "topIncomeSource": {
      "category": "Salary",
      "amount": 8000000
    },
    "transactionCount": 25
  }
}
```

#### POST /supabase/add
Add transaction manually

```bash
curl -X POST http://localhost:3000/supabase/add \
  -H "Content-Type: application/json" \
  -d '{
    "date": "2026-08-01",
    "amount": 50000,
    "description": "lunch",
    "category": "Food",
    "type": "expense",
    "user_chat_id": "968710603"
  }'
```

#### DELETE /supabase/transactions/:id
Delete transaction

```bash
curl -X DELETE http://localhost:3000/supabase/transactions/5
```

### Telegram Endpoints

#### POST /telegram/send-message
Send message from API

```bash
curl -X POST http://localhost:3000/telegram/send-message \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Test message from API",
    "chatId": "968710603"
  }'
```

#### GET /telegram/status
Check bot status

```bash
curl http://localhost:3000/telegram/status
```

#### POST /telegram/webhook
Webhook to receive updates from Telegram

```bash
# Usually called by Telegram, not manually
```

---

## Troubleshooting

### Bot Not Responding

**Symptoms:** Bot doesn't reply to messages in Telegram

**Check:**
1. Application is running:
   ```bash
   ps aux | grep node
   ```

2. Port 3000 is open:
   ```bash
   lsof -i :3000
   ```

3. Telegram token is correct in `.env`

4. Bot is not blocked in Telegram

5. Check logs:
   ```bash
   # If running with npm run start:dev
   # Logs will appear in terminal
   ```

**Solution:**
- Restart application: `npm run start:dev`
- Check `.env` file
- Test connection: `curl http://localhost:3000/telegram/status`

### Transactions Not Saved

**Symptoms:** Bot replies but data not saved to database

**Check:**
1. Test Supabase connection:
   ```bash
   curl http://localhost:3000/supabase/test
   ```

2. `transactions` table is created

3. RLS is disabled or policy configured

4. SUPABASE_URL and SUPABASE_KEY are correct

5. Check application logs for errors

**Solution:**
- Re-run SQL migration in Supabase
- Verify credentials in `.env`
- Check firewall/network

### Message Format Not Recognized

**Symptoms:** Bot doesn't recognize transaction format

**Correct formats:**
```
✅ 12k buy snacks
✅ lunch 50000
✅ 2.5m rent payment

❌ snacks (no amount)
❌ 12 thousand (use 12k)
```

**Income keywords:**
- English: income, salary, receive, received, got
- Indonesian: masuk, gaji, terima, dapat, pendapatan

**Solution:**
- Follow correct format
- Use income keywords for income entries
- Check examples in documentation

### Wrong Category

**Symptoms:** Category doesn't match expectation

**Edit keyword detection:**
1. Open `src/telegram/utils/message-parser.util.ts`
2. Add keyword in `detectExpenseCategory` or `detectIncomeCategory`:
   ```typescript
   Food: ['makan', 'jajan', 'new_keyword'],
   ```
3. Restart application

### Reset Not Working

**Symptoms:** Reset command doesn't delete data

**Check:**
1. Application logs for errors
2. Database connection
3. `transactions` table permissions

**Make sure:**
- Type "YES RESET" or "YA RESET" exactly (case-insensitive OK)
- Not timed out (>30 seconds)
- Database is accessible

### Connection Timeout

**Symptoms:** Timeout error when connecting to Supabase/Telegram

**Solution:**
1. Check internet connection
2. Check firewall
3. Verify URLs:
   - SUPABASE_URL must start with `https://`
   - Telegram API is accessible
4. Retry with delay

### Port Already in Use

**Symptoms:** Error: `Port 3000 is already in use`

**Solution:**
```bash
# Find process using port 3000
lsof -i :3000

# Kill process
kill -9 <PID>

# Or change port in .env
PORT=3001
```

---

## 📊 Database Schema

```sql
CREATE TABLE transactions (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  date DATE NOT NULL,
  amount INTEGER NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  type TEXT CHECK (type IN ('expense', 'income')),
  user_chat_id TEXT
);
```

**Indexes:**
- `idx_transactions_date` - For sorting by date
- `idx_transactions_user_chat_id` - Filter per user
- `idx_transactions_type` - Filter by type
- `idx_transactions_category` - Group by category

---

## 🔒 Security Notes

### Production Checklist

- [ ] Enable Supabase RLS policies
- [ ] Use environment-specific configs
- [ ] Secure `.env` file (never commit)
- [ ] Setup webhook secret for Telegram
- [ ] Use HTTPS for webhook
- [ ] Rate limiting for API endpoints
- [ ] Input validation & sanitization
- [ ] Logging & monitoring
- [ ] Regular backups

### RLS Policy Example

```sql
-- Enable RLS
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only see their own data
CREATE POLICY "Users can view own transactions"
  ON transactions FOR SELECT
  USING (user_chat_id = current_setting('app.user_chat_id'));

-- Policy: Users can only insert their own data
CREATE POLICY "Users can insert own transactions"
  ON transactions FOR INSERT
  WITH CHECK (user_chat_id = current_setting('app.user_chat_id'));
```

---

## 📈 Performance Tips

1. **Index Usage**: Database already includes indexes for fast queries
2. **Limit Results**: Default 20 latest transactions
3. **Connection Pooling**: Supabase handles automatically
4. **Caching**: Consider Redis for production
5. **Async Operations**: All DB calls are already async

---

## 🚀 Deployment

### Deploy to Server (PM2)

```bash
# Install PM2
npm install -g pm2

# Build
npm run build

# Start with PM2
pm2 start dist/main.js --name montrack

# Auto-restart on reboot
pm2 startup
pm2 save

# Monitor
pm2 monit

# Logs
pm2 logs montrack
```

### Deploy to Docker

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY dist ./dist
COPY .env ./.env
EXPOSE 3000
CMD ["node", "dist/main"]
```

```bash
# Build image
docker build -t montrack .

# Run container
docker run -d -p 3000:3000 --env-file .env montrack
```

---

## 📞 Support & Resources

- **NestJS Docs**: https://docs.nestjs.com
- **Supabase Docs**: https://supabase.com/docs
- **Telegram Bot API**: https://core.telegram.org/bots/api
- **PostgreSQL Docs**: https://www.postgresql.org/docs

---

## 📝 Changelog

### Version 2.0.0 (2026-08-01)
- ✨ Added income tracking
- ✨ Added inline keyboard buttons
- ✨ Added statistics feature
- ✨ Added reset data feature with confirmation
- 🔄 Migrated from `expenses` to `transactions` table
- 📚 Complete documentation

### Version 1.0.0
- ✨ Initial release
- ✅ Basic expense tracking
- ✅ Telegram bot integration
- ✅ Supabase integration

---

## 🎯 Quick Start Summary

```bash
# 1. Setup
npm install
cp .env.example .env
# Edit .env with credentials

# 2. Database
# Run SQL migration in Supabase

# 3. Run
npm run start:dev

# 4. Test
curl http://localhost:3000/supabase/test
curl http://localhost:3000/telegram/status

# 5. Telegram
# Send: 12k buy snacks
```

---

**🎉 Setup Complete! Bot is ready to use.**

**Status:** ✅ Production Ready  
**Version:** 2.0.0  
**Last Updated:** August 1, 2026