# BharatInvest AI 🇮🇳

> **AI-Powered Stock Market Analysis Platform for Indian Retail Investors**
> Combining real-time financial data with RAG (Retrieval-Augmented Generation) and ML-based predictions.

---

## 🌟 Core Features

### 1. "Why It Moved" — AI RAG Analysis
- **Live News Scraping**: Scrapes real-time financial headlines and articles across Indian financial press (*Economic Times*, *Livemint*, *Moneycontrol*, *Business Standard*, Reuters) for any NSE/BSE stock using Google News RSS, Yahoo Finance, and BeautifulSoup.
- **Google Gemini 2.5 Flash RAG**: Synthesizes the exact news catalysts driving the stock's move.
- **Transparent Evidence Chain**: Every market, sector, and company level directly cites the source article, outlet name, article title, and clickable link.
- **Grounded Deterministic Fallback**: Automatic failover ensuring 100% uptime even if the Gemini API key is not supplied.

### 2. "Tomorrow's Outlook" — Hybrid Predictive Engine
- **LightGBM Directional Model**: Trained and calibrated models with Joblib persistence predicting directional up/down probabilities for Indian large-caps (`RELIANCE`, `TCS`, `INFY`, `HDFCBANK`, `ICICIBANK`, `SBIN`, `ITC`, `BHARTIARTL`, etc.).
- **Causal Feature Engineering**: 14-day RSI, Price to 20-day SMA ratio, 5-day momentum, 20-day volume participation ratio, 20-day volatility, and 20-day rolling beta vs Nifty 50.
- **Three Distinct Scenarios**: Generates **Bull Case**, **Base Case**, and **Bear Case** with quantitative targets and qualitative reasoning for each.
- **Personalized Portfolio Callout**: In-card calculation showing user's held share count, current position value, and potential Bull/Bear monetary impact.

### 3. Personalized Portfolio Impact & Thesis Health Alerts
- **Portfolio Management**: Users can add, view, and delete their stock holdings (symbol, quantity, buy price, purchase date, thesis notes).
- **PostgreSQL Persistence**: Stored in PostgreSQL (supporting Neon cloud via `DATABASE_URL` with embedded native `PGlite` zero-setup fallback). Auto-seeds 5 diversified Indian holdings for demo exploration.
- **Monetary (₹) Impact**: Real-time calculation of Current Value (₹), Total Investment (₹), Unrealized P&L (₹ & %), and Day Change (₹ & %).
- **Thesis Health Alerts**: Proactive alert cards triggered when a held stock exhibits a **Bearish Signal** or severe **Drawdown Warning**, showing exact monetary risk in ₹ and actionable recommendations.
- **Portfolio Scenario Matrix**: Simulates next-session monetary impact across the entire portfolio under Bull (+2.5%), Base (+0.4%), and Bear (-2.5%) market paths.

### 4. Compare Stocks + Client-Side PDF Export
- **Peer Comparison**: Side-by-side comparison of two stocks (e.g. `TCS` vs `INFY`, `RELIANCE` vs `BHARTIARTL`, `HDFCBANK` vs `ICICIBANK`).
- **Normalized Percentage Chart**: Re-bases both asset price series to 0.0% on the baseline date across 1W, 1M, 3M, 6M, and 1Y timeframes, preventing price-scale distortions.
- **Head-to-Head Metrics Table**: Current Price, Day Change %, 52-Week Range, P/E ratio, Market Cap, RSI, Beta, Tomorrow's AI Outlook, and qualitative thesis.
- **One-Click Client-Side PDF Export**: Generates an A4 PDF research report using `jsPDF` and `html2canvas` directly in the browser with branded formatting, executive summary, comparison metrics table, chart snapshot, and regulatory disclaimer.

### 5. Real-Time Market Data
- **Continuously Updating Market Ticker**: Live marquee streaming `NIFTY 50`, `SENSEX`, `NIFTY BANK`, `NIFTY IT`, and `INDIA VIX` with real-time percentage changes.
- **Intraday & Multi-Day Charts**: Interactive candlestick and line charts powered by Recharts with anomaly event detection.

---

## 🏗️ Architecture (3-Tier Microservice Flow)

```text
┌────────────────────────────────────────────────────────────┐
│              React.js + Vite Frontend (Port 5173)           │
│  - Live Market Ticker (Nifty 50, Sensex, Bank Nifty)       │
│  - Intraday & Historical Charts (Recharts)                 │
│  - "Why It Moved" AI RAG with transparent cited news       │
│  - "Tomorrow's Outlook" LightGBM + Gemini Scenarios        │
│  - Personalized Portfolio Tracker & Thesis Health Alerts    │
│  - Side-by-Side Stock Comparison (Normalized % Chart)      │
│  - One-Click Client-Side PDF Export (jsPDF + html2canvas)   │
└──────────────────────────▲─────────────────────────────────┘
                           │ HTTP / REST (/api/*)
┌──────────────────────────▼─────────────────────────────────┐
│           Node.js + Express API Gateway (Port 3001)         │
│  - PostgreSQL (Neon / PGlite) persistence                   │
│  - JWT + bcrypt Authentication                             │
│  - Portfolio & Holdings Management                         │
│  - Yahoo Finance / Twelve Data Market Aggregator            │
│  - Merges AI predictions with user portfolio holdings      │
└──────────────────────────▲─────────────────────────────────┘
                           │ REST (Internal: Port 8000)
┌──────────────────────────▼─────────────────────────────────┐
│             FastAPI Python AI Engine (Port 8000)           │
│  - Real-Time News Scraper (Google News RSS + BS4 + yfinance)│
│  - Google Gemini 2.5 Flash RAG Engine (with evidence chain)│
│  - LightGBM Calibrated Directional Prediction Models       │
│  - Scenario Generator (Bull, Base, Bear with reasoning)     │
│  - Portfolio Monetary Impact & Thesis Alert Engine         │
└────────────────────────────────────────────────────────────┘
```

---

## ⚙️ Environment Configuration

### `server/.env` (Node.js Backend)
```dotenv
PORT=3001
DATABASE_URL=                          # Optional: Neon Postgres connection string (uses embedded PGlite fallback if empty)
JWT_SECRET=bharatinvest_jwt_secret_development_key_12345
JWT_EXPIRES_IN=7d
TWELVE_DATA_API_KEY=                   # Optional: Twelve Data API key (falls back to Yahoo Finance)
AI_ENGINE_URL=http://127.0.0.1:8000
PREDICTION_SERVICE_URL=http://127.0.0.1:8000
```

### `ai-engine/.env` (Python AI Microservice)
```dotenv
GEMINI_API_KEY=                        # Optional: Google Gemini API Key (falls back to grounded deterministic synthesis if empty)
```

---

## 🚀 Setup & Local Run Instructions

Open three separate terminals from the repository root:

### Terminal 1: AI Engine (FastAPI, Port 8000)
```powershell
cd ai-engine
python -m pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8000
```
*Health check:* `http://127.0.0.1:8000/health`

### Terminal 2: API Gateway (Node/Express, Port 3001)
```powershell
cd server
npm install
node index.js
```
*Health check:* `http://127.0.0.1:3001/api/health`

### Terminal 3: Frontend (React/Vite, Port 5173)
```powershell
npm install
npm.cmd run dev
```

Open `http://localhost:5173` in your browser.

---

## 🛡️ Regulatory Disclaimer
> **DISCLAIMER**: This is an AI-generated analysis tool for informational purposes only and does not constitute financial advice. Stock market investments are subject to market risks. Read all scheme and company disclosures carefully before investing.
