import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Brain,
  Sparkles,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  ShieldCheck,
  Zap,
  Target,
  BarChart3,
  GitCompare,
  Activity,
  Layers,
} from 'lucide-react';
import axiosClient from '../api/axiosClient.js';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';

function MoverSparkline({ up }) {
  const strokeColor = up ? '#22C55E' : '#F43F5E';
  const fillColor = up ? 'rgba(34, 197, 94, 0.12)' : 'rgba(244, 63, 94, 0.12)';
  const polyPoints = up
    ? '0,24 14,18 28,21 44,12 58,15 72,5 88,8 100,2'
    : '0,4 14,8 28,5 44,14 58,11 72,20 88,18 100,26';
  const areaPoints = up
    ? `0,28 ${polyPoints} 100,28`
    : `0,28 ${polyPoints} 100,28`;

  return (
    <svg width="100" height="28" viewBox="0 0 100 28" className="overflow-visible select-none">
      <defs>
        <linearGradient id={`mover-grad-${up ? 'up' : 'down'}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.3" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="1" />
        </linearGradient>
      </defs>
      <polygon fill={fillColor} points={areaPoints} />
      <polyline
        fill="none"
        stroke={`url(#mover-grad-${up ? 'up' : 'down'})`}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={polyPoints}
      />
      <circle
        cx="100"
        cy={up ? 2 : 26}
        r="3"
        fill={strokeColor}
        className="animate-ping"
        style={{ transformOrigin: 'center' }}
      />
      <circle cx="100" cy={up ? 2 : 26} r="2.5" fill={strokeColor} />
    </svg>
  );
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] },
  },
};

export default function AIInsights() {
  const navigate = useNavigate();
  const [movers, setMovers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const res = await axiosClient.get('/stock/top-movers');
        setMovers(res || []);
      } catch (e) {
        console.warn('Movers load note:', e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  return (
    <div className="space-y-8 pb-16 selection:bg-brand-primary selection:text-white">
      {/* 1. Header with Gradient Shimmer & Glowing Badge */}
      <div className="relative">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-4xl sm:text-5xl font-black uppercase tracking-wider text-gradient-shimmer">
            AI Insights
          </h1>
          <div className="inline-flex items-center gap-2 rounded-full border border-brand-primary/40 bg-brand-primary/10 px-3.5 py-1 text-xs font-heading font-semibold uppercase tracking-wider text-brand-primary shadow-[0_0_15px_var(--primary-glow)] animate-pulse">
            <Sparkles size={13} className="text-brand-primary" />
            <span>Gemini 2.5 Flash + LightGBM</span>
          </div>
        </div>

        {/* Shimmering underline rule */}
        <div className="mt-3 h-[2px] w-48 rounded-full bg-gradient-to-r from-brand-primary via-accent to-transparent shadow-[0_0_10px_var(--primary-glow)]" />

        <p className="mt-3 text-sm sm:text-base text-text-secondary max-w-3xl leading-relaxed">
          Autonomous market intelligence combining real-time business news retrieval with calibrated quantitative causal attribution models.
        </p>
      </div>

      {/* 2. Hero Feature Overview Cards Grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {/* Card 1: Causal RAG Engine */}
        <Card
          topAccent
          accentColor="#3B82F6"
          className="border-brand-primary/30"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5 text-brand-primary">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-primary/15 border border-brand-primary/30 shadow-[0_0_12px_var(--primary-glow)] animate-bounce" style={{ animationDuration: '4s' }}>
                <Sparkles size={18} />
              </div>
              <span className="text-xs font-heading font-bold uppercase tracking-wider">Causal RAG Engine</span>
            </div>
            <span className="h-2 w-2 rounded-full bg-brand-primary animate-ping" />
          </div>

          <h3 className="text-lg font-bold text-text-primary group-hover:text-brand-primary transition-colors">
            Why It Moved Analysis
          </h3>
          <p className="mt-2 text-xs text-text-secondary leading-relaxed">
            Real-time financial filings and business media synthesized into transparent evidence chains with verified source citations and attribution scores.
          </p>

          <button
            onClick={() => navigate('/tracker?symbol=TCS')}
            className="group/btn mt-5 inline-flex items-center gap-2 rounded-xl border border-brand-primary/30 bg-brand-primary/10 px-3.5 py-1.5 text-xs font-heading font-bold uppercase tracking-wider text-brand-primary transition-all duration-200 hover:border-brand-primary hover:bg-brand-primary hover:text-white hover:shadow-[0_0_15px_var(--primary-glow)] active:scale-95"
          >
            <span>Explore in Tracker</span>
            <ArrowRight size={13} className="transition-transform duration-200 group-hover/btn:translate-x-1" />
          </button>
        </Card>

        {/* Card 2: Directional ML Engine */}
        <Card
          topAccent
          accentColor="#22C55E"
          className="border-success/30"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5 text-success">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-success/15 border border-success/30 shadow-[0_0_12px_rgba(34,197,94,0.3)] animate-bounce" style={{ animationDuration: '4.5s' }}>
                <Target size={18} />
              </div>
              <span className="text-xs font-heading font-bold uppercase tracking-wider">Predictive ML</span>
            </div>
            <span className="h-2 w-2 rounded-full bg-success animate-ping" />
          </div>

          <h3 className="text-lg font-bold text-text-primary group-hover:text-success transition-colors">
            Tomorrow's Outlook
          </h3>
          <p className="mt-2 text-xs text-text-secondary leading-relaxed">
            Calibrated LightGBM models compute next-day directional probabilities, generating distinct Bull, Base, and Bear scenario projections with confidence bands.
          </p>

          <button
            onClick={() => navigate('/tracker?symbol=RELIANCE')}
            className="group/btn mt-5 inline-flex items-center gap-2 rounded-xl border border-success/30 bg-success/10 px-3.5 py-1.5 text-xs font-heading font-bold uppercase tracking-wider text-success transition-all duration-200 hover:border-success hover:bg-success hover:text-white hover:shadow-[0_0_15px_rgba(34,197,94,0.35)] active:scale-95"
          >
            <span>View Predictions</span>
            <ArrowRight size={13} className="transition-transform duration-200 group-hover/btn:translate-x-1" />
          </button>
        </Card>

        {/* Card 3: Peer Comparison */}
        <Card
          topAccent
          accentColor="#22D3EE"
          className="border-accent/30"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5 text-accent">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 border border-accent/30 shadow-[0_0_12px_rgba(34,211,238,0.3)] animate-bounce" style={{ animationDuration: '5s' }}>
                <GitCompare size={18} />
              </div>
              <span className="text-xs font-heading font-bold uppercase tracking-wider">Peer Comparison</span>
            </div>
            <span className="h-2 w-2 rounded-full bg-accent animate-ping" />
          </div>

          <h3 className="text-lg font-bold text-text-primary group-hover:text-accent transition-colors">
            Normalized Comparison &amp; PDF
          </h3>
          <p className="mt-2 text-xs text-text-secondary leading-relaxed">
            Side-by-side normalized percentage-change charting eliminating price distortions, coupled with institutional client-side research PDF generation.
          </p>

          <button
            onClick={() => navigate('/compare?s1=TCS&s2=INFY')}
            className="group/btn mt-5 inline-flex items-center gap-2 rounded-xl border border-accent/30 bg-accent/10 px-3.5 py-1.5 text-xs font-heading font-bold uppercase tracking-wider text-accent transition-all duration-200 hover:border-accent hover:bg-accent hover:text-white hover:shadow-[0_0_15px_rgba(34,211,238,0.35)] active:scale-95"
          >
            <span>Compare Peers</span>
            <ArrowRight size={13} className="transition-transform duration-200 group-hover/btn:translate-x-1" />
          </button>
        </Card>
      </div>

      {/* 3. Top Active Movers with Live Sparklines & Momentum Dots */}
      <Card topAccent accentColor="var(--primary)" className="border-brand-border/80">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2">
              <Activity size={18} className="text-brand-primary" />
              <h2 className="font-heading text-xl font-bold uppercase tracking-wider text-text-primary">
                Active Large-Cap Movers — AI Scan
              </h2>
            </div>
            <p className="text-xs text-text-muted mt-0.5">
              Live market momentum scanned for catalyst explanations and predictive outlooks
            </p>
          </div>

          {/* NSE FEED chip with blinking live dot */}
          <div className="inline-flex items-center gap-2 rounded-full border border-brand-border bg-brand-card/90 px-3 py-1 shadow-sm">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-80" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
            </span>
            <span className="text-[10px] font-heading font-bold uppercase tracking-widest text-text-primary">
              NSE FEED LIVE
            </span>
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-xs text-text-muted flex flex-col items-center justify-center gap-3">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-primary border-t-transparent" />
            <span>Scanning active market movers across NSE large-cap index...</span>
          </div>
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {movers.map((mover) => (
              <motion.div
                key={mover.symbol}
                variants={itemVariants}
                onClick={() => navigate(`/tracker?symbol=${mover.symbol}`)}
                className="group/item relative cursor-pointer overflow-hidden rounded-2xl border border-brand-border/70 bg-brand-card/60 p-4 backdrop-blur-xl transition-all duration-300 hover:-translate-y-1.5 hover:border-brand-border-hover hover:bg-brand-card/90 hover:shadow-[0_12px_35px_-10px_var(--primary-glow)]"
              >
                {/* Shine sweep effect */}
                <div
                  className="pointer-events-none absolute -inset-full w-[250%] h-[200%] -translate-x-[200%] skew-x-[-25deg] bg-gradient-to-r from-transparent via-white/[0.06] to-transparent transition-transform duration-1000 ease-out group-hover/item:translate-x-[200%]"
                  aria-hidden="true"
                />

                <div className="relative z-10 flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-heading text-lg font-bold uppercase tracking-wide text-text-primary group-hover/item:text-brand-primary transition-colors">
                        {mover.symbol}
                      </span>
                      {/* Pulsing momentum glow dot */}
                      <span
                        className={`h-2 w-2 rounded-full shadow-[0_0_8px_currentColor] ${
                          mover.up ? 'bg-success text-success' : 'bg-danger text-danger'
                        } animate-pulse`}
                      />
                    </div>
                    <span className="block text-[11px] text-text-muted truncate max-w-[140px]">
                      {mover.name}
                    </span>
                  </div>

                  <div className="text-right">
                    <div className="font-mono-numbers text-base font-extrabold text-text-primary">
                      {mover.price}
                    </div>
                    <div
                      className={`inline-flex items-center gap-0.5 font-mono-numbers text-xs font-bold ${
                        mover.up ? 'text-success' : 'text-danger'
                      }`}
                    >
                      {mover.up ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
                      {mover.change}
                    </div>
                  </div>
                </div>

                {/* Animated Live Sparkline */}
                <div className="relative z-10 my-3 flex items-center justify-between border-y border-brand-border/40 py-2">
                  <span className="text-[10px] font-heading font-semibold uppercase tracking-wider text-text-muted">
                    Intraday Vector
                  </span>
                  <MoverSparkline up={mover.up} />
                </div>

                {/* Bottom momentum status & catalyst trigger */}
                <div className="relative z-10 flex items-center justify-between text-xs pt-1">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      mover.up
                        ? 'bg-success/10 text-success border border-success/20'
                        : 'bg-danger/10 text-danger border border-danger/20'
                    }`}
                  >
                    {mover.up ? 'Bullish Breakout' : 'Consolidation Phase'}
                  </span>

                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-primary group-hover/item:translate-x-0.5 transition-transform">
                    <span>Analyze Catalyst</span>
                    <ArrowRight size={11} />
                  </span>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </Card>

      {/* 4. Regulatory Notice */}
      <div className="rounded-2xl border border-brand-border/60 bg-brand-card/40 p-4 text-center text-xs text-text-muted backdrop-blur-md">
        <p className="font-heading font-bold text-text-secondary uppercase tracking-widest text-[11px]">
          Regulatory Notice &amp; Compliance
        </p>
        <p className="mt-1 max-w-3xl mx-auto leading-relaxed">
          BharatInvest AI is an algorithmic quantitative intelligence platform provided for educational and research purposes only. It does not constitute SEBI-registered investment advice.
        </p>
      </div>
    </div>
  );
}
