import { STOCK_PROFILES } from './stockUniverse.js';

const REASON_TEMPLATES = {
  TCS: {
    direction: 'down',
    changePercent: -3.2,
    primaryReason: 'Margin Pressure',
    confidence: 87,
    summary: 'TCS fell 3.2% after Q2 margin guidance came in below street estimates, compounded by broader IT sector weakness on the back of FII selling.',
    evidenceChain: [
      { level: 'Market', signal: 'FII Selling', detail: 'Foreign investors net-sold ₹1,240 Cr in IT stocks today' },
      { level: 'Sector', signal: 'IT Weakness', detail: 'Nifty IT index down 2.1%, broad-based decline' },
      { level: 'Company', signal: 'Margin', detail: 'Q2 operating margin guidance cut by 80bps' },
    ],
    sources: [
      { label: 'Company Filing — Q2 Earnings Call', url: 'https://www.tcs.com/investor-relations' },
      { label: 'Market Data — NSE', url: 'https://www.nseindia.com/get-quotes/equity?symbol=TCS' },
    ],
  },
  RELIANCE: {
    direction: 'up',
    changePercent: 1.8,
    primaryReason: 'Jio Tariff Hike',
    confidence: 92,
    summary: 'Reliance gained 1.8% on expectations of Jio tariff hikes boosting ARPU, alongside rising crude oil margins for the O2C segment.',
    evidenceChain: [
      { level: 'Market', signal: 'FII Buying', detail: 'Foreign investors net-bought ₹890 Cr in large-caps today' },
      { level: 'Sector', signal: 'Telecom Rally', detail: 'Nifty Telecom up 1.5% on tariff hike cycle expectations' },
      { level: 'Company', signal: 'ARPU Growth', detail: 'Jio ARPU expected to rise 12% QoQ post tariff revision' },
    ],
    sources: [
      { label: 'Analyst Report — Morgan Stanley', url: 'https://www.morganstanley.com' },
      { label: 'Market Data — NSE', url: 'https://www.nseindia.com/get-quotes/equity?symbol=RELIANCE' },
    ],
  },
  INFY: {
    direction: 'down',
    changePercent: -2.1,
    primaryReason: 'Deal Pipeline Concern',
    confidence: 74,
    summary: 'Infosys declined 2.1% amid concerns over slowing deal pipeline and cautious commentary on BFSI spending from global banks.',
    evidenceChain: [
      { level: 'Market', signal: 'Risk-Off Sentiment', detail: 'Broader market cautious ahead of US Fed meeting' },
      { level: 'Sector', signal: 'IT Sector Sell-off', detail: 'Nifty IT down 2.1%, tracking weak US tech futures' },
      { level: 'Company', signal: 'Deal Wins', detail: 'Q2 large deal TCV at $2.1B vs $3.3B in Q1 — sequential decline' },
    ],
    sources: [
      { label: 'Company Filing — Q2 Results', url: 'https://www.infosys.com/investors.html' },
      { label: 'Sector Analysis — CLSA', url: 'https://www.clsa.com' },
    ],
  },
  HDFCBANK: {
    direction: 'up',
    changePercent: 0.9,
    primaryReason: 'NIM Expansion',
    confidence: 81,
    summary: 'HDFC Bank rose 0.9% as net interest margins expanded 15bps QoQ, aided by favorable deposit mix shift and steady loan growth at 17% YoY.',
    evidenceChain: [
      { level: 'Market', signal: 'DII Buying', detail: 'Domestic mutual funds added ₹620 Cr in banking stocks' },
      { level: 'Sector', signal: 'Bank Nifty Strength', detail: 'Bank Nifty up 0.7%, private banks outperforming PSBs' },
      { level: 'Company', signal: 'NIM', detail: 'Net interest margin expanded to 3.65% from 3.50% QoQ' },
    ],
    sources: [
      { label: 'Company Filing — Quarterly Update', url: 'https://www.hdfcbank.com/personal/about-us/investor-relations' },
      { label: 'RBI Data — Sectoral Credit', url: 'https://www.rbi.org.in' },
    ],
  },
  ICICIBANK: {
    direction: 'up',
    changePercent: 1.2,
    primaryReason: 'Asset Quality Improvement',
    confidence: 78,
    summary: 'ICICI Bank gained 1.2% driven by continued improvement in asset quality with GNPA ratio falling to 2.15% and strong retail loan growth.',
    evidenceChain: [
      { level: 'Market', signal: 'Sectoral Rotation', detail: 'Funds rotating from IT to financials amid rate cut expectations' },
      { level: 'Sector', signal: 'Banking Strength', detail: 'Private bank index up 1.1% on credit growth optimism' },
      { level: 'Company', signal: 'GNPA', detail: 'Gross NPA ratio improved to 2.15% from 2.36% QoQ' },
    ],
    sources: [
      { label: 'Company Filing — Asset Quality Review', url: 'https://www.icicibank.com/aboutus/investor.page' },
      { label: 'Market Data — BSE', url: 'https://www.bseindia.com' },
    ],
  },
};

// Generate a default reason for stocks not in the template
function getDefaultReason(symbol, changePercent) {
  const profile = STOCK_PROFILES[symbol] || { name: symbol, sector: 'General', basePrice: 1000 };
  const direction = changePercent >= 0 ? 'up' : 'down';
  const absChange = Math.abs(changePercent);

  return {
    direction,
    changePercent,
    primaryReason: direction === 'up' ? 'Sectoral Momentum' : 'Profit Booking',
    confidence: 55 + Math.floor(Math.random() * 25),
    summary: `${profile.name} ${direction === 'up' ? 'gained' : 'fell'} ${absChange.toFixed(1)}% tracking broader ${profile.sector} sector movement amid mixed market sentiment.`,
    evidenceChain: [
      { level: 'Market', signal: direction === 'up' ? 'Positive Breadth' : 'Weak Breadth', detail: `Market advance-decline ratio ${direction === 'up' ? 'positive' : 'negative'} at ${direction === 'up' ? '1.8:1' : '0.7:1'}` },
      { level: 'Sector', signal: `${profile.sector} Trend`, detail: `${profile.sector} sector index moved in tandem with the stock` },
      { level: 'Company', signal: 'Volume', detail: `Trading volume ${absChange > 2 ? 'above' : 'near'} 20-day average` },
    ],
    sources: [
      { label: 'Market Data — NSE', url: `https://www.nseindia.com/get-quotes/equity?symbol=${symbol}` },
    ],
  };
}

// Generate realistic intraday data for a stock
function generateIntradayData(basePrice, changePercent) {
  const points = [];
  const now = new Date();
  
  // IST market open (09:15) and close (15:30) today
  const istOffset = 5.5 * 60 * 60 * 1000;
  const istTime = new Date(now.getTime() + now.getTimezoneOffset() * 60000 + istOffset);
  const timeInMinutes = istTime.getHours() * 60 + istTime.getMinutes();
  
  // Determine how many minutes of the 375-min session we should generate
  // If market is closed, generate the full 375 mins. If open, generate up to current time.
  const isWeekday = istTime.getDay() >= 1 && istTime.getDay() <= 5;
  const isDuringTradingHours = timeInMinutes >= 9 * 60 + 15 && timeInMinutes <= 15 * 60 + 30;
  const isOpen = isWeekday && isDuringTradingHours;
  
  let totalMinutes = 375; // full session
  if (isOpen) {
    totalMinutes = timeInMinutes - (9 * 60 + 15);
  } else if (isWeekday && timeInMinutes < 9 * 60 + 15) {
    // Before market open, use full previous day
    totalMinutes = 375; 
  }
  
  totalMinutes = Math.max(15, totalMinutes); // At least 15 mins
  
  // Find the exact start time for period1 (09:15 IST of the target day)
  let targetDay = new Date(istTime);
  if (!isOpen && (!isWeekday || timeInMinutes < 9 * 60 + 15)) {
    targetDay.setDate(targetDay.getDate() - 1);
  }
  while (targetDay.getDay() === 0 || targetDay.getDay() === 6) {
    targetDay.setDate(targetDay.getDate() - 1);
  }
  
  const yyyy = targetDay.getFullYear();
  const mm = String(targetDay.getMonth() + 1).padStart(2, '0');
  const dd = String(targetDay.getDate()).padStart(2, '0');
  const marketOpenUTC = new Date(`${yyyy}-${mm}-${dd}T03:45:00.000Z`);

  const intervals = Math.min(totalMinutes, 375); // Max trading minutes in a day
  const finalPrice = basePrice * (1 + changePercent / 100);
  const drift = (finalPrice - basePrice) / intervals;

  let price = basePrice;
  for (let i = 0; i <= intervals; i += 5) {
    const time = new Date(marketOpenUTC.getTime() + i * 60000);
    // Random walk with drift toward final price
    const noise = (Math.random() - 0.5) * basePrice * 0.003;
    price = price + drift * 5 + noise;
    
    // Clamp to reasonable range
    price = Math.max(price, basePrice * 0.95);
    price = Math.min(price, basePrice * 1.05);
    
    // Generate some mock volume (10k to 50k per 5min)
    const volume = Math.floor(10000 + Math.random() * 40000);

    points.push({
      time: time.toISOString(),
      price: Math.round(price * 100) / 100,
      volume
    });
  }

  // Ensure last point matches the expected final price exactly
  if (points.length > 0) {
    points[points.length - 1].price = Math.round(finalPrice * 100) / 100;
  }

  return points;
}

// Generate a mock quote that is completely deterministic and consistent
function generateMockQuote(symbol) {
  const profile = STOCK_PROFILES[symbol] || {
    name: symbol,
    sector: 'General',
    basePrice: 1000 + Math.floor(Math.random() * 2000),
  };

  // 1. Use the EXACT changePercent from REASON_TEMPLATES if it exists (matches Dashboard)
  // 2. Otherwise generate a deterministic pseudo-random change based on symbol
  let changePercent;
  if (REASON_TEMPLATES[symbol]) {
    changePercent = REASON_TEMPLATES[symbol].changePercent;
  } else {
    // Seeded-ish change so it's consistent per symbol
    const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
    const seed = symbol.split('').reduce((a, c) => a + c.charCodeAt(0), 0) + dayOfYear;
    changePercent = ((Math.sin(seed) * 4.5) * 100) / 100; // -4.5% to +4.5%
  }

  const roundedChange = Math.round(changePercent * 100) / 100;
  
  // Dashboard displays basePrice as the current price. 
  // We must set price = basePrice and calculate previousClose backwards so they match.
  const price = profile.basePrice;
  const previousClose = price / (1 + roundedChange / 100);
  const change = Math.round((price - previousClose) * 100) / 100;
  
  const dayHigh = Math.round(price * 1.008 * 100) / 100;
  const dayLow = Math.round(price * 0.992 * 100) / 100;
  const volume = Math.floor(800000 + Math.random() * 5000000);

  return {
    symbol,
    name: profile.name,
    price,
    change,
    changePercent: roundedChange,
    dayHigh,
    dayLow,
    volume,
    previousClose: Math.round(previousClose * 100) / 100,
    open: Math.round(previousClose * (1 + roundedChange / 200) * 100) / 100,
  };
}

// Generate mock intraday data
function generateMockIntraday(symbol) {
  const quote = generateMockQuote(symbol);
  return generateIntradayData(quote.previousClose, quote.changePercent);
}

// Generate mock reason
function generateMockReason(symbol) {
  const quote = generateMockQuote(symbol);

  // Use template if available
  if (REASON_TEMPLATES[symbol]) {
    return {
      ...REASON_TEMPLATES[symbol],
      asOf: new Date().toISOString(),
    };
  }

  return {
    ...getDefaultReason(symbol, quote.changePercent),
    asOf: new Date().toISOString(),
  };
}

export {
  STOCK_PROFILES,
  generateMockQuote,
  generateMockIntraday,
  generateMockReason,
};
