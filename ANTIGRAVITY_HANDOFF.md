# BharatInvestAI — Antigravity Handoff Prompt

Copy the prompt below into Antigravity after uploading this project folder.

---

You are continuing development of **BharatInvestAI**, a React/Vite investment platform with an embedded Python quantitative prediction engine. Preserve the existing UI, routes, authentication, live stock tracker, portfolio, watchlist, and styling. Do not replace the frontend with a new app.

## Architecture

```text
React/Vite frontend (port 5173)
  -> Express API (port 3001)
    -> GET /api/stock-prediction/:ticker
      -> Project Odyssey FastAPI (port 8000)
        -> Yahoo Finance market data
        -> causal technical features
        -> trained ML model + probability calibration
        -> RAG evidence + optional Gemini synthesis
```

## Important folders

- `src/` — BharatInvestAI React frontend
- `server/` — Express API
- `server/routes/prediction.js` — normalized prediction API
- `src/components/stock-tracker/PredictionCard.jsx` — same-screen prediction and explanation UI
- `prediction-service/` — Project Odyssey FastAPI service
- `prediction-service/app.py` — FastAPI entry point
- `prediction-service/src/inference.py` — inference, feature snapshots, Gemini/fallback explanation
- `prediction-service/src/features.py` — actual technical feature engineering
- `prediction-service/models/` — trained local model artifacts

## Current prediction endpoint

`GET /api/stock-prediction/:ticker`

Supported trained Indian stocks:

`RELIANCE`, `TCS`, `INFY`, `HDFCBANK`, `ICICIBANK`, `SBIN`, `ITC`, `BHARTIARTL`

The endpoint maps NSE symbols to Odyssey model symbols such as `RELIANCE.NS`.

It returns both backward-compatible flat fields and additive structured fields:

```json
{
  "ticker": "RELIANCE",
  "prediction": "NEUTRAL",
  "up_probability": 0.52,
  "down_probability": 0.48,
  "confidence_score": 52,
  "confidence_level": "VERY LOW",
  "feature_explanations": [],
  "explanation": {
    "summary": "...",
    "key_reasons": [],
    "risk_factors": [],
    "what_could_change": []
  },
  "prediction_details": {},
  "confidence": {},
  "reasons": [],
  "market_context": {}
}
```

## Critical product rules

1. Do not hardcode predictions, technical signals, news, or Gemini output.
2. Do not claim probability is accuracy. Probability and model confidence are distinct.
3. If P(up) and P(down) are within 10 percentage points, use `NEUTRAL` / `UNCERTAIN` and `VERY LOW` confidence.
4. Explain predictions on the same tracker screen. Do not navigate to a separate explanation page.
5. Display only technical features actually calculated by `prediction-service/src/features.py`: RSI, moving-average ratios, returns/momentum, volatility, volume ratios, relative returns, beta/alpha, and news-sentiment features. Do not show MACD because Odyssey does not calculate it.
6. Gemini is optional. If unavailable, return deterministic grounded explanations; never fail the prediction endpoint only because Gemini fails.
7. Never expose secrets in Vite/browser variables. Never use `VITE_GEMINI_API_KEY`.

## Existing explanation flow

FastAPI returns the actual latest feature snapshot. The Express transformation layer in `server/routes/prediction.js` converts it into human-readable reasons using documented thresholds:

- RSI: bearish <=45, bullish >=55
- Price vs SMA-20: directional only beyond +/-1%
- 5-day momentum: directional only beyond +/-1%
- Volume: supports attention at >=1.1x 20-day average
- Weighted news sentiment: bullish >=0.1, bearish <=-0.1

The frontend has a same-screen `View analysis` control that expands technical-signal cards, reasons, AI explanation, confidence breakdown, evidence, risk factors, and “what could change this prediction?”.

## Environment variables

### `server/.env`

```dotenv
JWT_SECRET=
JWT_EXPIRES_IN=7d
DATABASE_URL=
TWELVE_DATA_API_KEY=
PREDICTION_SERVICE_URL=http://127.0.0.1:8000
AI_ENGINE_URL=http://127.0.0.1:8000
```

`JWT_SECRET` is needed for authenticated sessions. `DATABASE_URL` and `TWELVE_DATA_API_KEY` are optional; the existing market layer has a Yahoo Finance fallback.

### `prediction-service/.env`

```dotenv
GEMINI_API_KEY=
```

Gemini is optional and server-side only. Without it, the deterministic grounded fallback must remain active.

## Local run commands

Open three terminals from the repository root:

```powershell
# Terminal 1: Python prediction service
cd prediction-service
python -m pip install -r requirements.txt
python app.py
```

```powershell
# Terminal 2: Express API
cd server
npm install
npm start
```

```powershell
# Terminal 3: React frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## Required checks before making changes

```powershell
npm run build
node --check server/routes/prediction.js
python -m compileall -q prediction-service
```

For an end-to-end check after starting services:

```powershell
Invoke-RestMethod http://127.0.0.1:3001/api/stock-prediction/RELIANCE
```

## Task

First inspect the existing project and preserve the architecture above. Then make the requested changes with focused edits, keep the prediction service private behind Express, maintain graceful loading/error states, and run the required checks. Report the files changed, endpoint behavior, and test results.

---

End of prompt.
