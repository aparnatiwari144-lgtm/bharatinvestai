import NodeCache from 'node-cache';

// quote/intraday: 30s TTL | reason: 15min TTL
const quoteCache = new NodeCache({ stdTTL: 30, checkperiod: 15 });
const intradayCache = new NodeCache({ stdTTL: 30, checkperiod: 15 });
const reasonCache = new NodeCache({ stdTTL: 900, checkperiod: 120 });

export { quoteCache, intradayCache, reasonCache };
