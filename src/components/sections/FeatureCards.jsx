import { Link } from 'react-router-dom';
import {
  BarChart3,
  TrendingUp,
  GitCompare,
  Briefcase,
  Brain,
  Star,
  ArrowUpRight,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import TiltCard from '../animations/TiltCard.jsx';

const PLATFORM_FEATURES = [
  {
    title: 'Dashboard',
    route: '/dashboard',
    badge: 'Overview',
    icon: BarChart3,
    desc: 'Consolidated executive view of Indian markets, top gainers/losers, and your real-time net worth valuation.',
    stat: '500+ NSE Stocks',
    color: '#E11D2E',
  },
  {
    title: 'Stock Tracker',
    route: '/tracker',
    badge: 'Real-Time',
    icon: TrendingUp,
    desc: 'Live tick prices, intraday area charts, and technical signals for Reliance, TCS, HDFC, and all major Indian scrips.',
    stat: '< 500ms Latency',
    color: '#22C55E',
  },
  {
    title: 'Stock Compare',
    route: '/compare',
    badge: 'Analytics',
    icon: GitCompare,
    desc: 'Side-by-side normalized performance charts to benchmark competing stocks against NIFTY 50 and SENSEX.',
    stat: 'Normalized % Return',
    color: '#38BDF8',
  },
  {
    title: 'Portfolio Intelligence',
    route: '/portfolio',
    badge: 'Risk Engine',
    icon: Briefcase,
    desc: 'Automated portfolio thesis monitoring, sector diversification metrics, and AI health score warnings.',
    stat: 'Auto Health Scored',
    color: '#F59E0B',
  },
  {
    title: 'AI Insights ("Why It Moved")',
    route: '/insights',
    badge: 'Gemini RAG',
    icon: Brain,
    desc: 'Transparent causal engine citing actual financial news and volume anomalies. Know why your stock moved today.',
    stat: '100% Evidence-Backed',
    color: '#E11D2E',
  },
  {
    title: 'Smart Watchlist',
    route: '/watchlist',
    badge: 'Alerts',
    icon: Star,
    desc: 'Custom price thresholds and AI catalyst alerts delivered in real-time before earnings and market breaks.',
    stat: 'Multi-Condition Alerts',
    color: '#A855F7',
  },
];

export default function FeatureCards() {
  return (
    <section className="relative py-24 sm:py-32 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* Background ambient red glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[500px] bg-brand-red/5 blur-[160px] pointer-events-none" />

      {/* Section Header */}
      <div className="text-center max-w-3xl mx-auto mb-16 relative z-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1 text-xs font-heading font-semibold uppercase tracking-widest text-text-secondary mb-4 backdrop-blur-md">
          <Zap size={13} className="text-brand-red" />
          <span>Institutional Architecture</span>
        </div>
        <h2 className="font-heading text-3xl sm:text-5xl font-extrabold uppercase tracking-wider text-white">
          Intelligent Tools for <span className="text-brand-red">Bharat's</span> Retail Investors
        </h2>
        <p className="mt-4 text-base sm:text-lg text-text-secondary leading-relaxed">
          Hover over each module to experience multi-layer 3D perspective tilt and real-time edge illumination.
        </p>
      </div>

      {/* 3D Tilt Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7 relative z-10">
        {PLATFORM_FEATURES.map((item) => {
          const Icon = item.icon;
          return (
            <TiltCard
              key={item.title}
              maxTilt={14}
              edgeColor={item.color === '#22C55E' ? 'rgba(34, 197, 94, 0.45)' : 'rgba(225, 29, 46, 0.45)'}
              className="h-full"
            >
              <Link
                to={item.route}
                className="group flex flex-col justify-between h-full rounded-2xl glass-panel p-7 sm:p-8 transition-all duration-300 hover:border-brand-red/50 hover:shadow-[0_15px_40px_-15px_rgba(225,29,46,0.25)] relative overflow-hidden"
              >
                {/* Top Row: Icon + Badge + Arrow */}
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div
                      className="flex h-12 w-12 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 shadow-lg"
                      style={{
                        backgroundColor: `${item.color}15`,
                        border: `1px solid ${item.color}40`,
                        color: item.color,
                      }}
                    >
                      <Icon size={22} strokeWidth={2} />
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-white/[0.04] border border-white/10 px-2.5 py-1 text-[11px] font-mono-numbers font-medium text-text-muted">
                        {item.badge}
                      </span>
                      <div className="h-8 w-8 rounded-full bg-white/[0.02] border border-white/10 flex items-center justify-center text-text-muted transition-all duration-300 group-hover:border-brand-red/60 group-hover:text-white group-hover:bg-brand-red group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                        <ArrowUpRight size={15} />
                      </div>
                    </div>
                  </div>

                  {/* Title */}
                  <h3 className="font-heading text-xl font-bold uppercase tracking-wide text-white group-hover:text-brand-red transition-colors duration-200">
                    {item.title}
                  </h3>

                  {/* Description */}
                  <p className="mt-3 text-sm text-text-muted leading-relaxed group-hover:text-text-secondary transition-colors duration-200">
                    {item.desc}
                  </p>
                </div>

                {/* Bottom Metric Stat */}
                <div className="mt-8 pt-4 border-t border-white/[0.06] flex items-center justify-between text-xs">
                  <span className="text-text-muted">Performance</span>
                  <span className="font-mono-numbers font-semibold text-white group-hover:text-brand-red transition-colors duration-200">
                    {item.stat}
                  </span>
                </div>
              </Link>
            </TiltCard>
          );
        })}
      </div>
    </section>
  );
}
