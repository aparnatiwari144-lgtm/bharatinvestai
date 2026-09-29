import { Router } from 'express';
import { fetchQuote, fetchIntraday } from '../services/marketData.js';
import axios from 'axios';
import YahooFinanceClass from 'yahoo-finance2';
import { generateReason } from '../services/reasonEngine.js';
import { quoteCache, intradayCache, reasonCache } from '../services/cache.js';
import { STOCK_PROFILES } from '../utils/mockData.js';

const router = Router();
const yahooFinance = new YahooFinanceClass({ suppressNotices: ['yahooSurvey'] });
const AI_ENGINE_URL = process.env.AI_ENGINE_URL || 'http://127.0.0.1:8000';

/**
 * GET /api/stock/:symbol/quote
 * Returns current price, day change, % change, day high/low, volume
 */
router.get('/:symbol/quote', async (req, res) => {
  const symbol = req.params.symbol.toUpperCase().replace(/\.NS$|\.BO$/i, '');

  try {
    const cacheKey = `quote:${symbol}`;
    let data = quoteCache.get(cacheKey);

    if (!data) {
      data = await fetchQuote(symbol);
      quoteCache.set(cacheKey, data);
    }

    res.json(data);
  } catch (err) {
    console.error(`[Route] /quote error for ${symbol}:`, err.message);
    res.status(500).json({ error: 'Failed to fetch quote', message: err.message });
  }
});

/**
 * GET /api/stock/:symbol/intraday
 * Returns array of { time, price } points for intraday chart
 */
router.get('/:symbol/intraday', async (req, res) => {
  const symbol = req.params.symbol.toUpperCase().replace(/\.NS$|\.BO$/i, '');

  try {
    const cacheKey = `intraday:${symbol}`;
    let result = intradayCache.get(cacheKey);

    if (!result) {
      result = await fetchIntraday(symbol);
      intradayCache.set(cacheKey, result);
    }

    res.json(result.data);
  } catch (err) {
    console.error(`[Route] /intraday error for ${symbol}:`, err.message);
    res.status(500).json({ error: 'Failed to fetch intraday data', message: err.message });
  }
});

/**
 * GET /api/stock/:symbol/reason
 * Returns "Why It Moved" AI RAG analysis powered by FastAPI microservice (Gemini 2.5 Flash + real-time scraped news)
 */
router.get('/:symbol/reason', async (req, res) => {
  const symbol = req.params.symbol.toUpperCase().replace(/\.NS$|\.BO$/i, '');

  try {
    const cacheKey = `reason:${symbol}`;
    let data = reasonCache.get(cacheKey);

    if (!data) {
      // 1. Fetch current live quote
      const quote = await fetchQuote(symbol);

      // 2. Call Python AI microservice /api/why-it-moved for Gemini 2.5 Flash RAG analysis
      try {
        const pyRes = await axios.post(
          `${AI_ENGINE_URL}/api/why-it-moved`,
          {
            symbol,
            price: quote.price,
            change: quote.change,
            changePercent: quote.changePercent,
            sector: STOCK_PROFILES[symbol]?.sector || 'Equities',
          },
          { timeout: 10000 }
        );

        if (pyRes.data && pyRes.data.primaryReason) {
          data = pyRes.data;
        } else {
          data = generateReason(symbol, quote);
        }
      } catch (pyErr) {
        console.warn(`[AI Engine] /why-it-moved call note (${pyErr.message}). Using grounded reason generator.`);
        data = generateReason(symbol, quote);
      }

      reasonCache.set(cacheKey, data);
    }

    res.json(data);
  } catch (err) {
    console.error(`[Route] /reason error for ${symbol}:`, err.message);
    res.status(500).json({ error: 'Failed to generate reason', message: err.message });
  }
});

/**
 * GET /api/stock/market-indices
 * Returns live market benchmark indices (NIFTY 50, SENSEX, BANK NIFTY, NIFTY IT, INDIA VIX)
 */
router.get('/market-indices', async (req, res) => {
  const indicesConfig = [
    { symbol: '^NSEI', name: 'NIFTY 50' },
    { symbol: '^BSESN', name: 'SENSEX' },
    { symbol: '^NSEBANK', name: 'NIFTY BANK' },
    { symbol: '^CNXIT', name: 'NIFTY IT' },
    { symbol: '^INDIAVIX', name: 'INDIA VIX' },
  ];

  try {
    const results = await Promise.all(
      indicesConfig.map(async ({ symbol, name }) => {
        try {
          const q = await yahooFinance.quote(symbol);
          const price = q.regularMarketPrice || 0;
          const change = q.regularMarketChange || 0;
          const changePercent = q.regularMarketChangePercent || 0;
          const isUp = change >= 0;

          return {
            symbol,
            name,
            value: new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(price),
            change: `${isUp ? '+' : ''}${changePercent.toFixed(2)}%`,
            changeValue: change.toFixed(2),
            up: isUp,
          };
        } catch (e) {
          // Fallback static values
          const defaults = {
            'NIFTY 50': { value: '24,832.15', change: '+0.78%', up: true },
            'SENSEX': { value: '81,455.40', change: '+0.65%', up: true },
            'NIFTY BANK': { value: '50,712.30', change: '-0.32%', up: false },
            'NIFTY IT': { value: '38,140.75', change: '-1.24%', up: false },
            'INDIA VIX': { value: '13.42', change: '-2.15%', up: false },
          };
          return { symbol, name, ...(defaults[name] || { value: '10,000.00', change: '+0.00%', up: true }) };
        }
      })
    );

    res.json(results);
  } catch (err) {
    console.error('[Route] /market-indices error:', err.message);
    res.status(500).json({ error: 'Failed to fetch market indices' });
  }
});

/**
 * GET /api/stock/compare?s1=TCS&s2=INFY&range=1mo
 * Side-by-side comparison of two stocks with normalized percentage-change series
 */
router.get('/compare', async (req, res) => {
  const s1 = (req.query.s1 || 'TCS').toUpperCase().replace(/\.NS$|\.BO$/i, '');
  const s2 = (req.query.s2 || 'INFY').toUpperCase().replace(/\.NS$|\.BO$/i, '');
  const range = req.query.range || '1mo'; // 1w, 1mo, 3mo, 6mo, 1y

  try {
    // 1. Fetch live quotes
    const [q1, q2] = await Promise.all([
      fetchQuote(s1),
      fetchQuote(s2),
    ]);

    // 2. Fetch historical chart series from Yahoo Finance
    const interval = range === '1w' ? '1d' : range === '1mo' ? '1d' : '1wk';
    const periodMap = {
      '1w': 7 * 24 * 60 * 60 * 1000,
      '1mo': 30 * 24 * 60 * 60 * 1000,
      '3mo': 90 * 24 * 60 * 60 * 1000,
      '6mo': 180 * 24 * 60 * 60 * 1000,
      '1y': 365 * 24 * 60 * 60 * 1000,
    };
    const period1 = new Date(Date.now() - (periodMap[range] || periodMap['1mo']));

    let chart1 = [];
    let chart2 = [];
    try {
      const [res1, res2] = await Promise.all([
        yahooFinance.chart(`${s1}.NS`, { period1, interval: '1d' }),
        yahooFinance.chart(`${s2}.NS`, { period1, interval: '1d' }),
      ]);
      chart1 = res1.quotes.filter(q => q.close != null);
      chart2 = res2.quotes.filter(q => q.close != null);
    } catch (chartErr) {
      console.warn(`[Compare] Chart fetch note: ${chartErr.message}`);
    }

    // 3. Build normalized percentage change chart data
    const minLength = Math.min(chart1.length, chart2.length);
    const normalizedSeries = [];

    if (minLength >= 2) {
      const basePrice1 = chart1[0].close;
      const basePrice2 = chart2[0].close;

      for (let i = 0; i < minLength; i++) {
        const d1 = chart1[i];
        const d2 = chart2[i];
        const pct1 = ((d1.close - basePrice1) / basePrice1) * 100;
        const pct2 = ((d2.close - basePrice2) / basePrice2) * 100;
        const dateLabel = new Date(d1.date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });

        normalizedSeries.push({
          date: dateLabel,
          timestamp: d1.date,
          [s1]: Math.round(pct1 * 100) / 100,
          [s2]: Math.round(pct2 * 100) / 100,
          [`${s1}_price`]: d1.close,
          [`${s2}_price`]: d2.close,
        });
      }
    } else {
      // Fallback synthetic normalized series
      const days = range === '1w' ? 7 : range === '1mo' ? 22 : 60;
      let cum1 = 0;
      let cum2 = 0;
      for (let d = days; d >= 0; d--) {
        const dt = new Date(Date.now() - d * 24 * 60 * 60 * 1000);
        cum1 += (Math.random() - 0.48) * 0.8;
        cum2 += (Math.random() - 0.48) * 0.9;
        normalizedSeries.push({
          date: dt.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
          [s1]: Math.round(cum1 * 100) / 100,
          [s2]: Math.round(cum2 * 100) / 100,
        });
      }
    }

    // 4. Fetch AI outlooks if available
    let ai1 = null;
    let ai2 = null;
    try {
      const [aiRes1, aiRes2] = await Promise.allSettled([
        axios.get(`${AI_ENGINE_URL}/api/v1/insight/${s1}`, { timeout: 4000 }),
        axios.get(`${AI_ENGINE_URL}/api/v1/insight/${s2}`, { timeout: 4000 }),
      ]);
      if (aiRes1.status === 'fulfilled') ai1 = aiRes1.value.data;
      if (aiRes2.status === 'fulfilled') ai2 = aiRes2.value.data;
    } catch (_) {}

    // Return structured comparison payload
    res.json({
      stock1: {
        symbol: s1,
        name: q1.name || s1,
        price: q1.price,
        change: q1.change,
        changePercent: q1.changePercent,
        dayHigh: q1.dayHigh,
        dayLow: q1.dayLow,
        pe: STOCK_PROFILES[s1]?.pe || 28.5,
        marketCap: STOCK_PROFILES[s1]?.marketCap || '₹12,40,000 Cr',
        high52: STOCK_PROFILES[s1]?.high52 || (q1.price * 1.12),
        low52: STOCK_PROFILES[s1]?.low52 || (q1.price * 0.85),
        beta: ai1?.technical_features?.rolling_beta_20d || 0.95,
        rsi: ai1?.technical_features?.rsi_14 || 52,
        upProbability: ai1?.up_probability ?? (q1.changePercent >= 0 ? 0.58 : 0.45),
        outlook: ai1?.primary_reason || `${s1} shows steady trading momentum.`,
        scenarios: ai1?.scenarios || null,
      },
      stock2: {
        symbol: s2,
        name: q2.name || s2,
        price: q2.price,
        change: q2.change,
        changePercent: q2.changePercent,
        dayHigh: q2.dayHigh,
        dayLow: q2.dayLow,
        pe: STOCK_PROFILES[s2]?.pe || 25.2,
        marketCap: STOCK_PROFILES[s2]?.marketCap || '₹7,20,000 Cr',
        high52: STOCK_PROFILES[s2]?.high52 || (q2.price * 1.15),
        low52: STOCK_PROFILES[s2]?.low52 || (q2.price * 0.82),
        beta: ai2?.technical_features?.rolling_beta_20d || 1.05,
        rsi: ai2?.technical_features?.rsi_14 || 49,
        upProbability: ai2?.up_probability ?? (q2.changePercent >= 0 ? 0.56 : 0.44),
        outlook: ai2?.primary_reason || `${s2} is consolidating near key averages.`,
        scenarios: ai2?.scenarios || null,
      },
      chartData: normalizedSeries,
      range,
    });
  } catch (err) {
    console.error(`[Route] /compare error:`, err.message);
    res.status(500).json({ error: 'Comparison failed', message: err.message });
  }
});

/**
 * GET /api/stock/top-movers
 * Returns formatted data for dashboard top movers
 */
router.get('/top-movers', async (req, res) => {
  try {
    const allSymbols = Object.keys(STOCK_PROFILES);
    const shuffled = allSymbols.sort(() => 0.5 - Math.random());
    const selected = shuffled.slice(0, 6);

    let movers = await Promise.all(
      selected.map(async (symbol) => {
        const cacheKey = `quote:${symbol}`;
        let data = quoteCache.get(cacheKey);
        if (!data) {
          data = await fetchQuote(symbol);
          quoteCache.set(cacheKey, data);
        }

        const isPositive = data.changePercent >= 0;
        const formattedPrice = new Intl.NumberFormat('en-IN', {
          style: 'currency',
          currency: 'INR',
          maximumFractionDigits: 0,
        }).format(data.price);

        return {
          symbol: data.symbol,
          name: data.name,
          price: formattedPrice,
          changePercent: data.changePercent,
          change: `${isPositive ? '+' : ''}${data.changePercent.toFixed(1)}%`,
          up: isPositive,
        };
      })
    );

    movers.sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent));
    res.json(movers);
  } catch (err) {
    console.error('[Route] /top-movers error:', err.message);
    res.status(500).json({ error: 'Failed to fetch top movers' });
  }
});

/**
 * GET /api/stock/:symbol/events
 * Proxies to the Python AI Engine to get ML-detected events and RAG reasons.
 */
router.get('/:symbol/events', async (req, res) => {
  const symbol = req.params.symbol.toUpperCase().replace(/\.NS$|\.BO$/i, '');

  try {
    const cacheKey = `intraday:${symbol}`;
    let chartData = intradayCache.get(cacheKey);

    if (!chartData) {
      const result = await fetchIntraday(symbol);
      chartData = result.data;
      intradayCache.set(cacheKey, chartData);
    }

    if (!chartData || chartData.length === 0) {
      return res.json([]);
    }

    try {
      const pyRes = await axios.post(
        `${AI_ENGINE_URL}/api/events`,
        { symbol, data: chartData },
        { timeout: 8000 }
      );
      res.json(pyRes.data.events || []);
    } catch (pyErr) {
      console.warn(`[AI Engine] Events call note: ${pyErr.message}`);
      const fallback = chartData.map((d) => ({ ...d, isEvent: false }));
      res.json(fallback);
    }
  } catch (err) {
    console.error(`[Route] /events error for ${symbol}:`, err.message);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});

/**
 * GET /api/stock/search?q=keyword
 * Returns matching stock symbols
 */
router.get('/search', (req, res) => {
  const q = req.query.q?.trim().toLowerCase();
  if (!q) return res.json([]);

  const results = Object.values(STOCK_PROFILES)
    .filter(
      (stock) =>
        stock.symbol.toLowerCase().includes(q) ||
        stock.name.toLowerCase().includes(q)
    )
    .slice(0, 10);

  res.json(results);
});

export default router;
