import { useState, useEffect, useRef } from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';
import axiosClient from '../../api/axiosClient.js';

const defaultIndices = [
  { name: 'NIFTY 50', value: '24,832.15', change: '+0.78%', up: true },
  { name: 'SENSEX', value: '81,455.40', change: '+0.65%', up: true },
  { name: 'NIFTY BANK', value: '50,712.30', change: '-0.32%', up: false },
  { name: 'NIFTY IT', value: '38,140.75', change: '-1.24%', up: false },
  { name: 'INDIA VIX', value: '13.42', change: '-2.15%', up: false },
];

function MiniSparkline({ up }) {
  const strokeColor = up ? '#22C55E' : '#F43F5E';
  const points = up
    ? '1,11 6,9 12,12 18,6 24,8 30,2'
    : '1,3 6,5 12,2 18,8 24,7 30,12';

  return (
    <svg width="32" height="14" viewBox="0 0 32 14" className="shrink-0 overflow-visible opacity-85">
      <defs>
        <linearGradient id={`grad-${up ? 'up' : 'down'}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.4" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="1" />
        </linearGradient>
      </defs>
      <polyline
        fill="none"
        stroke={`url(#grad-${up ? 'up' : 'down'})`}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
      <circle
        cx="30"
        cy={up ? 2 : 12}
        r="2"
        fill={strokeColor}
        className="animate-pulse"
      />
    </svg>
  );
}

export default function MarketTicker() {
  const [indices, setIndices] = useState(defaultIndices);
  const [flashStates, setFlashStates] = useState({});
  const prevIndicesRef = useRef(defaultIndices);

  useEffect(() => {
    let isMounted = true;

    async function loadIndices() {
      try {
        const res = await axiosClient.get('/stock/market-indices');
        if (isMounted && Array.isArray(res) && res.length > 0) {
          const newFlashes = {};
          res.forEach((newIdx) => {
            const oldIdx = prevIndicesRef.current.find((p) => p.name === newIdx.name);
            if (oldIdx && oldIdx.value !== newIdx.value) {
              newFlashes[newIdx.name] = newIdx.up ? 'flash-up' : 'flash-down';
            }
          });

          if (Object.keys(newFlashes).length > 0) {
            setFlashStates(newFlashes);
            setTimeout(() => {
              if (isMounted) setFlashStates({});
            }, 1200);
          }

          prevIndicesRef.current = res;
          setIndices(res);
        }
      } catch (err) {
        // preserve current indices
      }
    }

    loadIndices();
    const interval = setInterval(loadIndices, 30000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  const renderTrackItems = (keyPrefix) => (
    indices.map((idx, i) => {
      const flashClass = flashStates[idx.name] || '';
      return (
        <div
          key={`${keyPrefix}-${idx.name}-${i}`}
          className={`inline-flex shrink-0 items-center gap-2.5 px-6 py-1 transition-colors duration-300 ${flashClass}`}
        >
          <span className="text-[11px] font-heading font-semibold uppercase tracking-wider text-text-muted">
            {idx.name}
          </span>
          <span className="font-mono-numbers text-[12px] font-bold text-text-primary">
            ₹{idx.value}
          </span>
          <span
            className={`inline-flex items-center gap-0.5 font-mono-numbers text-[11px] font-bold ${
              idx.up ? 'text-success' : 'text-danger'
            }`}
          >
            {idx.up ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
            {idx.change}
          </span>
          <MiniSparkline up={idx.up} />
          <span className="text-text-muted/25 ml-3 font-mono-numbers select-none">•</span>
        </div>
      );
    })
  );

  return (
    <div className="relative overflow-hidden border-b border-brand-border bg-[var(--ticker-bg)] backdrop-blur-md transition-colors duration-300 select-none">
      <div className="flex items-center">
        {/* Live Badge */}
        <div className="z-20 flex shrink-0 items-center gap-2 border-r border-brand-border bg-brand-card px-3.5 py-1.5 text-[10px] font-heading font-bold uppercase tracking-widest text-brand-red shadow-[2px_0_12px_rgba(0,0,0,0.3)]">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-red opacity-80" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-red" />
          </span>
          <span>NSE / BSE LIVE</span>
        </div>

        {/* Dual-Track Infinite Marquee */}
        <div className="marquee-container flex flex-1 overflow-hidden whitespace-nowrap py-1">
          {/* Track 1 */}
          <div className="marquee-track">
            {renderTrackItems('t1')}
          </div>
          {/* Track 2 for seamless continuous loop */}
          <div className="marquee-track" aria-hidden="true">
            {renderTrackItems('t2')}
          </div>
        </div>
      </div>
    </div>
  );
}
