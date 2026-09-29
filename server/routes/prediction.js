import { Router } from 'express';
import axios from 'axios';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchQuote } from '../services/marketData.js';
import pool from '../db/pool.js';

const router = Router();
const directory = path.dirname(fileURLToPath(import.meta.url));
const modelsDirectory = path.resolve(directory, '../../ai-engine/models');
const nseSymbols = new Set(['RELIANCE', 'TCS', 'INFY', 'HDFCBANK', 'ICICIBANK', 'SBIN', 'ITC', 'BHARTIARTL']);

const backendTicker = (ticker) => {
  const symbol = ticker.toUpperCase().trim().replace(/[^A-Z.]/g, '');
  return nseSymbols.has(symbol) ? `${symbol}.NS` : symbol;
};

const displayTicker = (ticker) => ticker.replace(/\.NS$|\.BO$/i, '');

function calibrationQuality(brierScore) {
  if (typeof brierScore !== 'number') return 'UNAVAILABLE';
  if (brierScore <= 0.2) return 'GOOD';
  if (brierScore <= 0.25) return 'FAIR';
  return 'LIMITED';
}

function confidenceLevel(score, edge, quality) {
  if (edge < 0.1) return 'VERY LOW';
  if (score < 60) return 'VERY LOW';
  if (quality === 'LIMITED') return 'MODERATE';
  if (score < 70) return 'MODERATE';
  if (score < 80) return 'HIGH';
  return 'VERY HIGH';
}

const readableFeature = (name) => name
  .replace(/_/g, ' ')
  .replace(/\b\w/g, (letter) => letter.toUpperCase());

// Interprets only features emitted by Odyssey. Thresholds are intentionally
// conservative: RSI uses 45/55, price uses a 1% moving-average band, and
// five-day momentum uses a 1% band to avoid presenting ordinary noise as a signal.
function interpretFeatures(features = {}, prediction, directionalEdge) {
  const reasons = [];
  const add = (factor, value, signal, reason) => reasons.push({ factor, value, signal, reason });
  const rsi = features.rsi_14;
  if (Number.isFinite(rsi)) {
    const signal = rsi >= 55 ? 'BULLISH' : rsi <= 45 ? 'BEARISH' : 'NEUTRAL';
    add('RSI (14)', rsi.toFixed(1), signal, rsi >= 55 ? 'RSI indicates positive momentum without relying on an overbought reading.' : rsi <= 45 ? 'RSI indicates weak short-term momentum.' : 'RSI is in a balanced range, providing no strong directional signal.');
  }
  const priceToSma20 = features.price_to_sma_20;
  if (Number.isFinite(priceToSma20)) {
    const percent = (priceToSma20 - 1) * 100;
    const signal = percent >= 1 ? 'BULLISH' : percent <= -1 ? 'BEARISH' : 'NEUTRAL';
    add('20-Day Moving Average', `${percent >= 0 ? '+' : ''}${percent.toFixed(1)}%`, signal, percent >= 1 ? 'Price is trading materially above its 20-day moving average.' : percent <= -1 ? 'Price is trading materially below its 20-day moving average.' : 'Price is close to its 20-day moving average, so trend support is limited.');
  }
  const momentum = features.log_ret_5d;
  if (Number.isFinite(momentum)) {
    const percent = momentum * 100;
    const signal = percent >= 1 ? 'BULLISH' : percent <= -1 ? 'BEARISH' : 'NEUTRAL';
    add('5-Day Momentum', `${percent >= 0 ? '+' : ''}${percent.toFixed(2)}%`, signal, percent >= 1 ? 'Recent five-day momentum is positive.' : percent <= -1 ? 'Recent five-day momentum is negative.' : 'Recent five-day momentum is modest and does not strongly favour either direction.');
  }
  const volumeRatio = features.volume_ratio_20d;
  if (Number.isFinite(volumeRatio)) {
    const signal = volumeRatio >= 1.1 ? (prediction === 'NEUTRAL' ? 'NEUTRAL' : prediction) : 'NEUTRAL';
    add('Volume vs 20-Day Average', `${volumeRatio.toFixed(2)}x`, signal, volumeRatio >= 1.1 ? `Volume is ${volumeRatio.toFixed(2)}x its 20-day average, reflecting elevated participation around the move.` : 'Volume is near or below its 20-day average, indicating normal market participation.');
  }
  const vol20 = features.vol_20d;
  if (Number.isFinite(vol20)) {
    const percent = vol20 * 100;
    add('20-Day Volatility', `${percent.toFixed(1)}%`, 'NEUTRAL', percent >= 2.5 ? 'Rolling 20-day volatility is elevated, indicating wider expected trading ranges.' : 'Rolling 20-day volatility is moderate and within typical historical ranges.');
  }
  const relativeReturn = features.relative_return_5d;
  if (Number.isFinite(relativeReturn)) {
    const percent = relativeReturn * 100;
    const signal = percent >= 1 ? 'BULLISH' : percent <= -1 ? 'BEARISH' : 'NEUTRAL';
    add('5-Day Relative Return', `${percent >= 0 ? '+' : ''}${percent.toFixed(2)}%`, signal, percent >= 1 ? 'The stock has outperformed the benchmark index over the past 5 trading days.' : percent <= -1 ? 'The stock has lagged behind the benchmark index over the past 5 trading days.' : 'The stock is tracking broadly in line with the benchmark index.');
  }
  const beta = features.rolling_beta_20d;
  if (Number.isFinite(beta)) {
    add('20-Day Beta', beta.toFixed(2), 'NEUTRAL', beta > 1.2 ? `Beta of ${beta.toFixed(2)} indicates higher sensitivity to benchmark market moves.` : beta < 0.8 ? `Beta of ${beta.toFixed(2)} indicates lower sensitivity to broader market swings.` : `Beta of ${beta.toFixed(2)} indicates market-tracking correlation with the benchmark.`);
  }
  const sentiment = features.news_sentiment_weighted;
  if (Number.isFinite(sentiment)) {
    const signal = sentiment >= 0.1 ? 'BULLISH' : sentiment <= -0.1 ? 'BEARISH' : 'NEUTRAL';
    add('Weighted News Sentiment', sentiment.toFixed(2), signal, sentiment >= 0.1 ? 'The available weighted news sentiment is positive.' : sentiment <= -0.1 ? 'The available weighted news sentiment is negative.' : 'The available weighted news sentiment is mixed or neutral.');
  }
  if (directionalEdge < 0.1) add('Probability Split', `${(directionalEdge * 100).toFixed(0)} pts`, 'NEUTRAL', 'Up and down probabilities are close, so the model treats the outlook as uncertain.');
  return reasons;
}

async function readModelMetadata(ticker) {
  try {
    const file = path.join(modelsDirectory, `${ticker}_metadata.json`);
    return JSON.parse(await readFile(file, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * GET /api/stock-prediction/:ticker
 * BharatInvest's stable API contract over Odyssey's InsightResponse. Secrets
 * and the internal FastAPI URL remain on the server; the browser never calls
 * the prediction service directly.
 */
router.get('/:ticker', async (req, res) => {
  const ticker = backendTicker(req.params.ticker);
  if (!ticker) return res.status(400).json({ message: 'A valid ticker is required.' });

  const predictionServiceUrl = process.env.AI_ENGINE_URL || process.env.PREDICTION_SERVICE_URL || 'http://127.0.0.1:8000';
  try {
    const [insightResponse, metadata, quoteResponse] = await Promise.all([
      axios.get(`${predictionServiceUrl}/api/v1/insight/${encodeURIComponent(ticker)}`, { timeout: 20000 }),
      readModelMetadata(ticker),
      fetchQuote(displayTicker(ticker)).catch(() => null),
    ]);
    const insight = insightResponse.data;
    const upProbability = Number(insight.up_probability);
    const downProbability = Number((1 - upProbability).toFixed(4));
    const directionalEdge = Number(Math.abs(upProbability - downProbability).toFixed(4));
    const rawConfidence = Math.round(Math.max(upProbability, downProbability) * 100);
    const brierScore = metadata?.test_metrics?.brier_score;
    const quality = calibrationQuality(brierScore);
    const prediction = directionalEdge < 0.1
      ? 'NEUTRAL'
      : upProbability > 0.5 ? 'BULLISH' : 'BEARISH';
    const confidence = confidenceLevel(rawConfidence, directionalEdge, quality);
    const feature_explanations = interpretFeatures(insight.technical_features, prediction, directionalEdge);
    const cleanSym = displayTicker(ticker);
    let portfolio_impact = null;
    try {
      const holdingRes = await pool.query(
        'SELECT quantity, buy_price FROM holdings WHERE symbol = $1 LIMIT 1',
        [cleanSym]
      );
      if (holdingRes.rows.length > 0) {
        const h = holdingRes.rows[0];
        const qty = parseFloat(h.quantity);
        const buyP = parseFloat(h.buy_price);
        const curP = quoteResponse?.price || buyP;
        const curVal = qty * curP;
        const invested = qty * buyP;
        portfolio_impact = {
          held: true,
          quantity: qty,
          buy_price: buyP,
          current_value: Math.round(curVal * 100) / 100,
          unrealized_pnl: Math.round((curVal - invested) * 100) / 100,
          bull_impact_inr: Math.round(curVal * 0.025 * 100) / 100,
          bear_impact_inr: Math.round(-curVal * 0.025 * 100) / 100,
        };
      }
    } catch (_) {}

    res.json({
      ticker: displayTicker(insight.symbol || ticker),
      prediction,
      portfolio_impact,
      predicted_direction: prediction === 'BULLISH' ? 'UP' : prediction === 'BEARISH' ? 'DOWN' : 'UNCERTAIN',
      up_probability: upProbability,
      down_probability: downProbability,
      directional_edge: directionalEdge,
      confidence_score: rawConfidence,
      confidence_level: confidence,
      model_calibration: metadata?.calibration_method || 'UNAVAILABLE',
      calibration_quality: quality,
      prediction_horizon: 'NEXT TRADING DAY',
      current_price: quoteResponse?.price ?? null,
      technical_factors: (metadata?.top_features || []).slice(0, 5).map(({ feature }) => readableFeature(feature)),
      feature_explanations,
      evidence: insight.evidence_citations || [],
      ai_explanation: insight.primary_reason,
      explanation: insight.explanation || null,
      scenarios: insight.scenarios || {},
      risk_level: quality === 'LIMITED' || confidence === 'VERY LOW' ? 'ELEVATED' : 'MODERATE',
      risk_warning: quality === 'LIMITED'
        ? 'Calibration quality is limited; treat this directional estimate with extra caution.'
        : 'This is a probability estimate, not a guarantee or investment advice.',
      timestamp: new Date().toISOString(),
      // Nested fields are additive; flat fields above remain for existing UI consumers.
      prediction_details: {
        direction: prediction === 'NEUTRAL' ? 'UNCERTAIN' : upProbability > 0.5 ? 'UP' : 'DOWN',
        label: prediction,
        up_probability: upProbability,
        down_probability: downProbability,
      },
      confidence: { score: rawConfidence, level: confidence, edge: directionalEdge },
      reasons: feature_explanations.map(({ factor, value, signal, reason }) => ({ factor, value, signal, explanation: reason })),
      market_context: {
        news_sentiment: insight.technical_features?.news_sentiment_weighted ?? null,
        evidence: insight.evidence_citations || [],
      },
    });
  } catch (error) {
    console.error('[Prediction Route Error]', error.message, error.response?.data);
    const status = error.response?.status || 502;
    res.status(status).json({
      error: 'Prediction unavailable',
      message: error.response?.data?.detail || error.message || 'No trained prediction is available for this symbol yet.',
    });
  }
});

export default router;
