import { generateMockReason } from '../utils/mockData.js';

/**
 * "Why It Moved" Reason Engine
 *
 * // TODO: replace with live causal engine
 * Currently uses realistic stubbed data matching the exact schema.
 * Architecture is ready to plug in a real news API + causal analysis pipeline:
 *   1. Pull day's % change
 *   2. If |change| > 1.5%, fetch news headlines + sector index + FII/DII data
 *   3. Rank candidate reasons by relevance/recency
 *   4. Assign confidence score (weighted by agreeing signals)
 */

/**
 * Generate a "why it moved" reason for a given stock
 * @param {string} symbol - Stock symbol (e.g. "TCS")
 * @param {object} quote  - Quote data with at least { changePercent }
 * @returns {object} Reason payload matching the spec schema
 */
export function generateReason(symbol, quote) {
  const cleanSymbol = symbol.toUpperCase().replace(/\.NS$|\.BO$/i, '');
  const changePercent = quote?.changePercent ?? 0;

  // TODO: replace with live causal engine
  // For MVP, use realistic mock data
  const mockReason = generateMockReason(cleanSymbol);

  // Override direction/changePercent to match the actual quote data
  const direction = changePercent >= 0 ? 'up' : 'down';
  const absChange = Math.abs(changePercent);

  return {
    ...mockReason,
    direction,
    changePercent: Math.round(changePercent * 100) / 100,
    summary: mockReason.summary.replace(/[0-9.]+%/g, `${absChange.toFixed(1)}%`).replace(/fell|gained|rose|declined/i, direction === 'up' ? 'gained' : 'fell'),
    // Adjust confidence based on magnitude of move
    confidence: absChange > 3
      ? Math.min(95, mockReason.confidence + 10)
      : absChange > 1.5
        ? mockReason.confidence
        : Math.max(35, mockReason.confidence - 20),
    scenarios: {
      bull: `A stabilizing sector could see a bounce back toward prev-close levels.`,
      base: `Expect consolidation near current levels as the market digests recent developments.`,
      bear: `If selling continues into tomorrow's session, expect further pressure.`
    },
    asOf: new Date().toISOString(),
    _source: 'stub-reason-engine', // TODO: will be 'live-causal-engine' once implemented
  };
}
