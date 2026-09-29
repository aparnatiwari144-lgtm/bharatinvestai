import { useState } from 'react';
import { motion } from 'framer-motion';
import { Activity, Sparkles, TrendingUp, ShieldCheck, Zap, Layers } from 'lucide-react';
import AnimatedCounter from '../animations/AnimatedCounter.jsx';
import TiltCard from '../animations/TiltCard.jsx';

const MEDIA_TILES = [
  {
    id: 'candlestick',
    title: 'Candlestick Breakout Velocity',
    category: 'Price Action',
    src: '/media/candlestick-breakout.svg',
    tag: 'Live Resistance Break',
    badgeColor: '#22C55E',
    desc: 'Real-time detection of high-volume price breakouts past 52-week moving averages.',
  },
  {
    id: 'corridor',
    title: 'Institutional Financial Corridor',
    category: 'High-Frequency Tape',
    src: '/media/financial-corridor.jpg',
    tag: 'Institutional Inflow',
    badgeColor: '#E11D2E',
    desc: 'Cinematic visual stream tracking large-block orders and institutional liquidity corridors.',
  },
  {
    id: 'orderbook',
    title: 'NSE Order Book Depth Ladder',
    category: 'Market Microstructure',
    src: '/media/order-book-depth.svg',
    tag: '58% Net Bid Depth',
    badgeColor: '#22C55E',
    desc: 'Millisecond order queues tracking bid/ask imbalance before volatility spikes.',
  },
  {
    id: 'causal-mesh',
    title: 'Gemini 2.5 Causal RAG Graph',
    category: 'AI Attribution',
    src: '/media/neural-causal-mesh.svg',
    tag: '91% Attribution Score',
    badgeColor: '#E11D2E',
    desc: 'Transparent semantic clustering linking news filings directly to intraday moves.',
  },
  {
    id: 'nifty-momentum',
    title: 'NIFTY 50 Bull Trajectory',
    category: 'Index Benchmark',
    src: '/media/nifty-bull-momentum.svg',
    tag: '24,832.15 (+0.78%)',
    badgeColor: '#22C55E',
    desc: 'Continuous index tracking with automated bull/bear inflection point indicators.',
  },
  {
    id: 'institutional-volume',
    title: 'FII vs DII Liquidity Matrix',
    category: 'Institutional Cash Flow',
    src: '/media/institutional-volume.svg',
    tag: 'Net +₹1,480 Cr',
    badgeColor: '#22C55E',
    desc: 'Sector-by-sector institutional equity accumulation and distribution tracking.',
  },
  {
    id: 'risk-radar',
    title: 'Downside Thesis Health Radar',
    category: 'Portfolio Risk',
    src: '/media/risk-radar.svg',
    tag: '0 Critical Alerts',
    badgeColor: '#38BDF8',
    desc: 'Continuous real-time scanning against downside macro and regulatory risks.',
  },
  {
    id: 'macro-board',
    title: 'Macroeconomic Volatility Board',
    category: 'Cross-Asset Data',
    src: '/media/macro-data-board.svg',
    tag: 'INDIA VIX 13.42',
    badgeColor: '#F59E0B',
    desc: 'Comprehensive multi-asset monitoring: USD/INR, Brent crude, and VIX parity.',
  },
];

export default function MarketInMotion() {
  const [activeFilter, setActiveFilter] = useState('ALL');

  return (
    <section className="relative py-24 sm:py-32 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto overflow-hidden">
      {/* Subtle Rising Green Line Section Divider */}
      <div className="relative mb-20 flex items-center justify-center">
        <div className="w-full max-w-5xl h-[1px] bg-gradient-to-r from-transparent via-success/40 to-transparent" />
        <div className="absolute px-4 py-1.5 rounded-full bg-[#050505] border border-success/30 shadow-[0_0_15px_rgba(34,197,94,0.25)] flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-80" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
          </span>
          <span className="text-[11px] font-mono-numbers font-bold text-success uppercase tracking-widest">
            Market in Motion • Live Visual Tape
          </span>
        </div>
      </div>

      {/* Section Header */}
      <div className="text-center max-w-3xl mx-auto mb-16 relative z-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-1 text-xs font-heading font-semibold uppercase tracking-widest text-text-secondary mb-4 backdrop-blur-md">
          <Activity size={14} className="text-brand-red" />
          <span>Real-Time Market Visualization</span>
        </div>
        <h2 className="font-heading text-3xl sm:text-5xl font-black uppercase tracking-wider text-white">
          Visual Intelligence in <span className="text-brand-red">Real Time</span>
        </h2>
        <p className="mt-4 text-base sm:text-lg text-text-secondary leading-relaxed">
          Experience market liquidity, neural causal graphs, and tick-by-tick order depth rendered live.
        </p>
      </div>

      {/* Animated Metrics Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-16 relative z-10">
        <div className="glass-panel rounded-2xl p-5 border border-white/10 text-center">
          <div className="font-heading text-2xl sm:text-3xl font-black text-white">
            <AnimatedCounter value={500} suffix="+" />
          </div>
          <div className="text-xs text-text-muted mt-1 font-mono-numbers">NSE/BSE Equities Live</div>
        </div>

        <div className="glass-panel rounded-2xl p-5 border border-white/10 text-center">
          <div className="font-heading text-2xl sm:text-3xl font-black text-success">
            <AnimatedCounter value={91} suffix="%" />
          </div>
          <div className="text-xs text-text-muted mt-1 font-mono-numbers">Causal Accuracy</div>
        </div>

        <div className="glass-panel rounded-2xl p-5 border border-white/10 text-center">
          <div className="font-heading text-2xl sm:text-3xl font-black text-white">
            <AnimatedCounter value={10} prefix="< " suffix="ms" />
          </div>
          <div className="text-xs text-text-muted mt-1 font-mono-numbers">Tick Ingestion Latency</div>
        </div>

        <div className="glass-panel rounded-2xl p-5 border border-white/10 text-center">
          <div className="font-heading text-2xl sm:text-3xl font-black text-brand-red">
            <AnimatedCounter value={100} suffix="%" />
          </div>
          <div className="text-xs text-text-muted mt-1 font-mono-numbers">Evidence-Backed RAG</div>
        </div>
      </div>

      {/* 8-Tile Responsive Media Grid (1 col mobile, 2 col tablet, 4 col desktop) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 relative z-10">
        {MEDIA_TILES.map((tile) => (
          <TiltCard key={tile.id} maxTilt={10} className="h-full">
            <div className="group flex flex-col justify-between h-full rounded-2xl glass-panel border border-white/10 overflow-hidden shadow-lg transition-all duration-300 hover:border-brand-red/40 hover:shadow-[0_12px_35px_-10px_rgba(225,29,46,0.3)]">
              {/* Media Visual Header */}
              <div className="relative aspect-[16/11] w-full overflow-hidden bg-[#0A0A0F]">
                <img
                  src={tile.src}
                  alt={tile.title}
                  loading="lazy"
                  width="600"
                  height="400"
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-108 will-change-transform"
                />

                {/* Subtle Gradient Overlay for readability */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0A0F] via-transparent to-black/30" />

                {/* Floating Tag */}
                <div className="absolute top-3 left-3 z-10">
                  <span
                    className="rounded-full bg-black/70 backdrop-blur-md border px-2.5 py-0.5 text-[10px] font-mono-numbers font-bold"
                    style={{
                      borderColor: `${tile.badgeColor}60`,
                      color: tile.badgeColor,
                    }}
                  >
                    {tile.tag}
                  </span>
                </div>
              </div>

              {/* Text Body */}
              <div className="p-5 flex flex-col justify-between flex-1">
                <div>
                  <div className="text-[10px] font-mono-numbers font-semibold uppercase tracking-wider text-text-muted mb-1">
                    {tile.category}
                  </div>
                  <h3 className="font-heading text-lg font-bold uppercase tracking-wide text-white group-hover:text-brand-red transition-colors duration-200">
                    {tile.title}
                  </h3>
                  <p className="mt-2 text-xs text-text-muted leading-relaxed">
                    {tile.desc}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-text-muted font-mono-numbers">
                  <span>Engine: Latency 10ms</span>
                  <span className="text-white group-hover:text-brand-red transition-colors">Inspect →</span>
                </div>
              </div>
            </div>
          </TiltCard>
        ))}
      </div>
    </section>
  );
}
