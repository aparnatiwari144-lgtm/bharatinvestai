import { Router } from 'express';
import pool from '../db/pool.js';
import authMiddleware from '../middleware/authMiddleware.js';
import { fetchQuote } from '../services/marketData.js';
import axios from 'axios';

const router = Router();
const AI_ENGINE_URL = process.env.AI_ENGINE_URL || 'http://127.0.0.1:8000';

// Helper to get effective user ID (authenticated user or demo user 1)
function getUserId(req) {
  return req.user?.userId || 1;
}

// Optional auth middleware — allows unauthenticated demo exploration
const optionalAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  return authMiddleware(req, res, next);
};

/**
 * GET /api/portfolio
 * Returns user holdings, live market valuations, monetary (₹) impact,
 * proactive Thesis Health Alerts, and portfolio scenario projections.
 */
router.get('/', optionalAuth, async (req, res) => {
  try {
    const userId = getUserId(req);

    // 1. Fetch user holdings from database
    const dbRes = await pool.query(
      'SELECT id, symbol, name, quantity, buy_price, buy_date, notes FROM holdings WHERE user_id = $1 ORDER BY id ASC',
      [userId]
    );

    const rawHoldings = dbRes.rows;
    if (rawHoldings.length === 0) {
      return res.json({
        summary: {
          totalInvested: 0,
          totalCurrentValue: 0,
          totalPnl: 0,
          totalPnlPercent: 0,
          totalDayChangeInr: 0,
          totalDayChangePercent: 0,
          bullScenarioImpactInr: 0,
          bearScenarioImpactInr: 0,
        },
        holdings: [],
        thesisAlerts: [],
      });
    }

    // 2. Fetch live quotes for all holdings concurrently
    const holdingsWithQuotes = await Promise.all(
      rawHoldings.map(async (item) => {
        const qty = parseFloat(item.quantity);
        const buyPrice = parseFloat(item.buy_price);
        const symbol = item.symbol.toUpperCase().replace(/\.NS$|\.BO$/i, '');

        let quote = null;
        try {
          quote = await fetchQuote(symbol);
        } catch (err) {
          quote = { price: buyPrice, change: 0, changePercent: 0 };
        }

        const curPrice = quote.price || buyPrice;
        const invested = qty * buyPrice;
        const currentValue = qty * curPrice;
        const pnl = currentValue - invested;
        const pnlPercent = invested > 0 ? (pnl / invested) * 100 : 0;
        const dayChangeInr = qty * (quote.change || 0);
        const dayChangePercent = quote.changePercent || 0;

        return {
          id: item.id,
          symbol,
          name: item.name || quote.name || symbol,
          quantity: qty,
          buyPrice,
          buyDate: item.buy_date,
          notes: item.notes,
          currentPrice: curPrice,
          invested: Math.round(invested * 100) / 100,
          currentValue: Math.round(currentValue * 100) / 100,
          pnl: Math.round(pnl * 100) / 100,
          pnlPercent: Math.round(pnlPercent * 100) / 100,
          dayChangeInr: Math.round(dayChangeInr * 100) / 100,
          dayChangePercent: Math.round(dayChangePercent * 100) / 100,
          quote,
        };
      })
    );

    // 3. Query AI Engine for predictive outlook and Thesis Health Alerts
    const thesisAlerts = [];
    const enrichedHoldings = await Promise.all(
      holdingsWithQuotes.map(async (holding) => {
        let aiOutlook = 'NEUTRAL';
        let upProb = 0.5;
        let predictionReason = 'Steady trading pattern.';

        try {
          const aiRes = await axios.get(`${AI_ENGINE_URL}/api/v1/insight/${holding.symbol}`, { timeout: 4000 });
          if (aiRes.data) {
            upProb = aiRes.data.up_probability ?? 0.5;
            aiOutlook = upProb >= 0.55 ? 'BULLISH' : upProb <= 0.45 ? 'BEARISH' : 'NEUTRAL';
            predictionReason = aiRes.data.primary_reason || '';
          }
        } catch (aiErr) {
          // Graceful local heuristic fallback
          if (holding.dayChangePercent >= 1.2) {
            aiOutlook = 'BULLISH';
            upProb = 0.62;
          } else if (holding.dayChangePercent <= -1.2) {
            aiOutlook = 'BEARISH';
            upProb = 0.38;
          }
        }

        // Potential monetary impact under Bull (+2.5%) and Bear (-2.5%) scenarios
        const bullImpactInr = Math.round(holding.currentValue * 0.025 * 100) / 100;
        const bearImpactInr = Math.round(-holding.currentValue * 0.025 * 100) / 100;

        // Thesis Health Alert Logic: Flag if bearish signal appears for held stock
        let thesisStatus = 'HEALTHY';
        if (aiOutlook === 'BEARISH') {
          thesisStatus = 'BEARISH_ALERT';
          thesisAlerts.push({
            id: `thesis-${holding.id}`,
            symbol: holding.symbol,
            holdingId: holding.id,
            severity: 'HIGH',
            type: 'BEARISH_SIGNAL',
            title: `Bearish Outlook Detected: ${holding.symbol}`,
            message: `Quantitative engine projects a ${Math.round((1 - upProb) * 100)}% probability of downward continuation. Holding ${holding.quantity} shares carries potential near-term downside risk of ₹${Math.abs(bearImpactInr).toLocaleString('en-IN')}.`,
            actionRecommendation: 'Evaluate your technical thesis, set trailing stop-loss, or consider tactical hedging.',
            currentValue: holding.currentValue,
            potentialImpact: bearImpactInr,
            timestamp: new Date().toISOString(),
          });
        } else if (holding.pnlPercent <= -8.0) {
          thesisStatus = 'CAUTION';
          thesisAlerts.push({
            id: `drawdown-${holding.id}`,
            symbol: holding.symbol,
            holdingId: holding.id,
            severity: 'MODERATE',
            type: 'DRAWDOWN_WARNING',
            title: `Drawdown Alert: ${holding.symbol} (-${Math.abs(holding.pnlPercent).toFixed(1)}%)`,
            message: `${holding.symbol} is trading ₹${Math.abs(holding.pnl).toLocaleString('en-IN')} below your aggregate purchase cost.`,
            actionRecommendation: 'Review quarterly earnings disclosures and peer sector performance.',
            currentValue: holding.currentValue,
            potentialImpact: holding.pnl,
            timestamp: new Date().toISOString(),
          });
        }

        return {
          ...holding,
          aiOutlook,
          upProbability: upProb,
          predictionReason,
          thesisStatus,
          bullImpactInr,
          bearImpactInr,
        };
      })
    );

    // 4. Aggregate Portfolio Summary
    let totalInvested = 0;
    let totalCurrentValue = 0;
    let totalDayChangeInr = 0;
    let totalBullImpactInr = 0;
    let totalBearImpactInr = 0;

    for (const h of enrichedHoldings) {
      totalInvested += h.invested;
      totalCurrentValue += h.currentValue;
      totalDayChangeInr += h.dayChangeInr;
      totalBullImpactInr += h.bullImpactInr;
      totalBearImpactInr += h.bearImpactInr;
    }

    const totalPnl = totalCurrentValue - totalInvested;
    const totalPnlPercent = totalInvested > 0 ? (totalPnl / totalInvested) * 100 : 0;
    const totalDayChangePercent = totalCurrentValue > 0 ? (totalDayChangeInr / (totalCurrentValue - totalDayChangeInr)) * 100 : 0;

    res.json({
      summary: {
        totalInvested: Math.round(totalInvested * 100) / 100,
        totalCurrentValue: Math.round(totalCurrentValue * 100) / 100,
        totalPnl: Math.round(totalPnl * 100) / 100,
        totalPnlPercent: Math.round(totalPnlPercent * 100) / 100,
        totalDayChangeInr: Math.round(totalDayChangeInr * 100) / 100,
        totalDayChangePercent: Math.round(totalDayChangePercent * 100) / 100,
        bullScenarioImpactInr: Math.round(totalBullImpactInr * 100) / 100,
        bearScenarioImpactInr: Math.round(totalBearImpactInr * 100) / 100,
        holdingsCount: enrichedHoldings.length,
      },
      holdings: enrichedHoldings,
      thesisAlerts,
    });
  } catch (err) {
    console.error('[Portfolio] Error in GET /api/portfolio:', err);
    res.status(500).json({ error: 'Failed to retrieve portfolio', message: err.message });
  }
});

/**
 * POST /api/portfolio/holdings
 * Add a new stock holding to the portfolio
 */
router.post('/holdings', optionalAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const { symbol, name, quantity, buy_price, buy_date, notes } = req.body;

    if (!symbol || !quantity || !buy_price) {
      return res.status(400).json({ error: 'Symbol, quantity, and buy price are required.' });
    }

    const cleanSymbol = symbol.toUpperCase().replace(/\.NS$|\.BO$/i, '').trim();
    const qty = parseFloat(quantity);
    const price = parseFloat(buy_price);

    if (qty <= 0 || price <= 0) {
      return res.status(400).json({ error: 'Quantity and price must be positive numbers.' });
    }

    const result = await pool.query(
      `INSERT INTO holdings (user_id, symbol, name, quantity, buy_price, buy_date, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [userId, cleanSymbol, name || cleanSymbol, qty, price, buy_date || new Date().toISOString().split('T')[0], notes || '']
    );

    res.status(201).json({ holding: result.rows[0], message: 'Holding added successfully.' });
  } catch (err) {
    console.error('[Portfolio] Error in POST /holdings:', err);
    res.status(500).json({ error: 'Failed to add holding', message: err.message });
  }
});

/**
 * PUT /api/portfolio/holdings/:id
 * Update an existing stock holding
 */
router.put('/holdings/:id', optionalAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const holdingId = req.params.id;
    const { quantity, buy_price, notes } = req.body;

    const qty = parseFloat(quantity);
    const price = parseFloat(buy_price);

    if (qty <= 0 || price <= 0) {
      return res.status(400).json({ error: 'Quantity and price must be positive numbers.' });
    }

    const result = await pool.query(
      `UPDATE holdings
       SET quantity = $1, buy_price = $2, notes = $3, updated_at = NOW()
       WHERE id = $4 AND user_id = $5
       RETURNING *`,
      [qty, price, notes || '', holdingId, userId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Holding not found or unauthorized.' });
    }

    res.json({ holding: result.rows[0], message: 'Holding updated successfully.' });
  } catch (err) {
    console.error('[Portfolio] Error in PUT /holdings/:id:', err);
    res.status(500).json({ error: 'Failed to update holding', message: err.message });
  }
});

/**
 * DELETE /api/portfolio/holdings/:id
 * Remove a stock holding
 */
router.delete('/holdings/:id', optionalAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const holdingId = req.params.id;

    const result = await pool.query(
      'DELETE FROM holdings WHERE id = $1 AND user_id = $2 RETURNING id',
      [holdingId, userId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Holding not found or unauthorized.' });
    }

    res.json({ message: 'Holding deleted successfully.', id: holdingId });
  } catch (err) {
    console.error('[Portfolio] Error in DELETE /holdings/:id:', err);
    res.status(500).json({ error: 'Failed to delete holding', message: err.message });
  }
});

export default router;
