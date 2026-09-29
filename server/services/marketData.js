import YahooFinanceClass from 'yahoo-finance2';
import axios from 'axios';
import { generateMockQuote, generateMockIntraday } from '../utils/mockData.js';
import dotenv from 'dotenv';
dotenv.config();

const yahooFinance = new YahooFinanceClass({ suppressNotices: ['yahooSurvey'] });
const TWELVE_DATA_KEY = process.env.TWELVE_DATA_API_KEY;

/**
 * Resolve symbol to Yahoo Finance format (append .NS for NSE stocks)
 */
function resolveSymbol(symbol) {
  const s = symbol.toUpperCase().replace(/\.NS$|\.BO$/i, '');
  return `${s}.NS`;
}

/**
 * Helper to determine current market state and last trading session in IST
 */
export function getMarketState() {
  const now = new Date();
  
  // Get current IST time using Intl
  const istString = now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" });
  const istTime = new Date(istString);
  
  const day = istTime.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const hours = istTime.getHours();
  const minutes = istTime.getMinutes();
  const timeInMinutes = hours * 60 + minutes;
  
  const isWeekday = day >= 1 && day <= 5;
  const isDuringTradingHours = timeInMinutes >= 9 * 60 + 15 && timeInMinutes <= 15 * 60 + 30;
  const isOpen = isWeekday && isDuringTradingHours;
  
  let targetDay = new Date(istTime);
  
  // If market is closed because it's early morning or weekend, roll back a day
  if (!isOpen && (!isWeekday || timeInMinutes < 9 * 60 + 15)) {
    targetDay.setDate(targetDay.getDate() - 1);
  }
  
  // Skip weekends backward
  while (targetDay.getDay() === 0 || targetDay.getDay() === 6) {
    targetDay.setDate(targetDay.getDate() - 1);
  }
  
  const yyyy = targetDay.getFullYear();
  const mm = String(targetDay.getMonth() + 1).padStart(2, '0');
  const dd = String(targetDay.getDate()).padStart(2, '0');
  const dateStr = `${yyyy}-${mm}-${dd}`;
  
  // 09:15 IST = 03:45 UTC
  const period1 = new Date(`${dateStr}T03:45:00.000Z`);
  // 15:30 IST = 10:00 UTC
  const period2 = new Date(`${dateStr}T10:00:00.000Z`);
  
  return { 
    isOpen, 
    period1, 
    period2: isOpen ? now : period2, 
    dateStr 
  };
}

/**
 * Fetch real-time quote from Yahoo Finance
 * Falls back to mock data on any error
 */
export async function fetchQuote(symbol) {
  const cleanSymbol = symbol.toUpperCase().replace(/\.NS$|\.BO$/i, '');
  const { isOpen } = getMarketState();

  // 1. Try Twelve Data
  if (TWELVE_DATA_KEY) {
    try {
      const tdRes = await axios.get('https://api.twelvedata.com/quote', {
        params: { symbol: `${cleanSymbol}:NSE`, apikey: TWELVE_DATA_KEY }
      });
      if (tdRes.data && tdRes.data.close) {
        const d = tdRes.data;
        const price = parseFloat(d.close);
        const prev = parseFloat(d.previous_close);
        const change = price - prev;
        const changePercent = (change / prev) * 100;
        
        return {
          symbol: cleanSymbol,
          name: d.name,
          price: Math.round(price * 100) / 100,
          change: Math.round(change * 100) / 100,
          changePercent: Math.round(changePercent * 100) / 100,
          dayHigh: parseFloat(d.high),
          dayLow: parseFloat(d.low),
          volume: parseInt(d.volume),
          previousClose: prev,
          open: parseFloat(d.open),
          isMarketOpen: isOpen,
          _source: 'twelve-data',
        };
      }
    } catch (err) {
      console.warn(`[Twelve Data] Quote failed for ${cleanSymbol}: ${err.message}. Falling back to Yahoo.`);
    }
  }

  // 2. Try Yahoo Finance
  const yahooSymbol = resolveSymbol(symbol);
  try {
    const result = await yahooFinance.quote(yahooSymbol);

    if (!result || !result.regularMarketPrice) {
      throw new Error('Empty quote response');
    }

    return {
      symbol: cleanSymbol,
      name: result.longName || result.shortName || cleanSymbol,
      price: result.regularMarketPrice,
      change: result.regularMarketChange || 0,
      changePercent: result.regularMarketChangePercent || 0,
      dayHigh: result.regularMarketDayHigh || result.regularMarketPrice,
      dayLow: result.regularMarketDayLow || result.regularMarketPrice,
      volume: result.regularMarketVolume || 0,
      previousClose: result.regularMarketPreviousClose || result.regularMarketPrice,
      open: result.regularMarketOpen || result.regularMarketPrice,
      isMarketOpen: isOpen,
      _source: 'yahoo-finance',
    };
  } catch (err) {
    console.warn(`[Yahoo Finance] Quote failed for ${yahooSymbol}: ${err.message}. Using mock data.`);
    return { ...generateMockQuote(cleanSymbol), isMarketOpen: isOpen, _source: 'mock-fallback' };
  }
}

/**
 * Fetch intraday chart data from Yahoo Finance
 * Falls back to mock data on any error
 */
export async function fetchIntraday(symbol) {
  const cleanSymbol = symbol.toUpperCase().replace(/\.NS$|\.BO$/i, '');
  const { isOpen, period1, period2, dateStr } = getMarketState();

  // 1. Try Twelve Data
  if (TWELVE_DATA_KEY) {
    try {
      const tdRes = await axios.get('https://api.twelvedata.com/time_series', {
        params: {
          symbol: `${cleanSymbol}:NSE`,
          interval: '5min',
          outputsize: 78,
          apikey: TWELVE_DATA_KEY,
        }
      });
      if (tdRes.data && tdRes.data.values && tdRes.data.values.length > 0) {
        // Twelve Data returns newest first, so we reverse it
        const points = tdRes.data.values.reverse().map(q => ({
          time: new Date(q.datetime).toISOString(),
          price: Math.round(parseFloat(q.close) * 100) / 100,
          volume: parseInt(q.volume) || 0
        }));
        
        console.log(`[Twelve Data] Using ${isOpen ? 'live' : 'last'} session data for ${cleanSymbol}`);
        return { data: points, _source: 'twelve-data' };
      }
    } catch (err) {
      console.warn(`[Twelve Data] Intraday failed for ${cleanSymbol}: ${err.message}. Falling back to Yahoo.`);
    }
  }

  // 2. Try Yahoo Finance
  const yahooSymbol = resolveSymbol(symbol);
  try {
    const result = await yahooFinance.chart(yahooSymbol, {
      period1,
      period2,
      interval: '5m',
    });

    if (!result || !result.quotes || result.quotes.length === 0) {
      throw new Error('Empty chart response');
    }

    const points = result.quotes
      .filter((q) => q.close !== null && q.close !== undefined)
      .map((q) => ({
        time: new Date(q.date).toISOString(),
        price: Math.round(q.close * 100) / 100,
        volume: q.volume || 0,
      }));

    if (points.length < 3) {
      throw new Error('Insufficient data points');
    }

    if (isOpen) {
      console.log(`[Yahoo Finance] Using live session data for ${cleanSymbol}`);
    } else {
      console.log(`[Yahoo Finance] Using last trading session (${dateStr}) for ${cleanSymbol}`);
    }

    return { data: points, _source: 'yahoo-finance' };
  } catch (err) {
    console.warn(`[Yahoo Finance] API failure, using mock for ${cleanSymbol}: ${err.message}`);
    return { data: generateMockIntraday(cleanSymbol), _source: 'mock-fallback' };
  }
}
