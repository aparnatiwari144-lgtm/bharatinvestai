import { Canvas } from '@react-three/fiber';
import { Briefcase, TrendingUp, ShieldAlert, ArrowRight, PieChart } from 'lucide-react';
import { Link } from 'react-router-dom';
import PortfolioDonut3D from '../3d/PortfolioDonut3D.jsx';
import AnimatedCounter from '../animations/AnimatedCounter.jsx';
import TiltCard from '../animations/TiltCard.jsx';

const SECTORS = [
  { name: 'Technology & Cloud', pct: 32, value: '₹3,99,520', color: '#22C55E' },
  { name: 'Energy & Petrochem', pct: 28, value: '₹3,49,580', color: '#E11D2E' },
  { name: 'Banking & Financials', pct: 24, value: '₹2,99,640', color: '#38BDF8' },
  { name: 'FMCG & Consumer', pct: 16, value: '₹1,99,760', color: '#F59E0B' },
];

export default function PortfolioSection() {
  return (
    <section className="relative py-24 sm:py-32 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto overflow-hidden">
      {/* Background ambient glow */}
      <div className="absolute top-1/2 right-1/4 w-[500px] h-[500px] bg-brand-red/10 blur-[170px] pointer-events-none" />

      {/* Section Header */}
      <div className="text-center max-w-3xl mx-auto mb-16 relative z-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1 text-xs font-heading font-semibold uppercase tracking-widest text-text-secondary mb-4">
          <Briefcase size={14} className="text-brand-red" />
          <span>Real-Time Valuation & Health Engine</span>
        </div>
        <h2 className="font-heading text-3xl sm:text-5xl font-extrabold uppercase tracking-wider text-white">
          3D Portfolio <span className="text-brand-red">Intelligence</span>
        </h2>
        <p className="mt-4 text-base sm:text-lg text-text-secondary leading-relaxed">
          Monitor multi-asset Indian equity allocations with continuous AI thesis health checks and downside protection alerts.
        </p>
      </div>

      {/* Metrics Row with Animated Counters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-12 relative z-10">
        <TiltCard maxTilt={10}>
          <div className="glass-panel rounded-2xl p-6 border border-white/10 h-full">
            <span className="text-xs text-text-muted font-medium block mb-2">Total Net Worth</span>
            <div className="font-heading text-2xl sm:text-4xl font-extrabold text-white">
              <AnimatedCounter value={1248500} prefix="₹" />
            </div>
            <div className="flex items-center gap-1.5 mt-2 text-xs font-mono-numbers text-success font-semibold">
              <TrendingUp size={13} />
              <span>+18.4% All-Time</span>
            </div>
          </div>
        </TiltCard>

        <TiltCard maxTilt={10}>
          <div className="glass-panel rounded-2xl p-6 border border-white/10 h-full">
            <span className="text-xs text-text-muted font-medium block mb-2">Total Unrealized P&L</span>
            <div className="font-heading text-2xl sm:text-4xl font-extrabold text-success">
              <AnimatedCounter value={214350} prefix="+₹" />
            </div>
            <div className="text-xs font-mono-numbers text-text-muted mt-2">
              Across 8 Active Holdings
            </div>
          </div>
        </TiltCard>

        <TiltCard maxTilt={10}>
          <div className="glass-panel rounded-2xl p-6 border border-white/10 h-full">
            <span className="text-xs text-text-muted font-medium block mb-2">AI Thesis Health</span>
            <div className="font-heading text-2xl sm:text-4xl font-extrabold text-white">
              <AnimatedCounter value={94} suffix=" / 100" />
            </div>
            <div className="text-xs font-mono-numbers text-brand-red mt-2 font-semibold">
              Institutional Grade A+
            </div>
          </div>
        </TiltCard>

        <TiltCard maxTilt={10}>
          <div className="glass-panel rounded-2xl p-6 border border-white/10 h-full">
            <span className="text-xs text-text-muted font-medium block mb-2">Downside Risk Alerts</span>
            <div className="font-heading text-2xl sm:text-4xl font-extrabold text-white">
              <AnimatedCounter value={0} suffix=" Critical" />
            </div>
            <div className="text-xs font-mono-numbers text-success mt-2 font-semibold">
              100% Capital Insulated
            </div>
          </div>
        </TiltCard>
      </div>

      {/* Main 3D Donut Chart + Allocation Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
        {/* Left: 3D Donut Chart Viewport (6 cols) */}
        <div className="lg:col-span-6 h-[380px] sm:h-[440px] rounded-2xl glass-panel border border-white/10 relative overflow-hidden flex items-center justify-center">
          <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
            <PieChart size={15} className="text-brand-red" />
            <span className="text-xs font-heading uppercase tracking-wider text-text-secondary font-bold">
              3D Spatial Asset Allocation
            </span>
          </div>

          <div className="absolute inset-0">
            <Canvas
              camera={{ position: [0, 0, 7], fov: 42 }}
              dpr={[1, 1.5]}
              gl={{ antialias: true, alpha: true }}
            >
              <ambientLight intensity={0.5} />
              <directionalLight position={[5, 10, 5]} intensity={1.5} color="#ffffff" />
              <pointLight position={[-5, 5, 5]} intensity={2.5} color="#E11D2E" />
              <pointLight position={[5, -5, 5]} intensity={2} color="#22C55E" />
              <PortfolioDonut3D />
            </Canvas>
          </div>

          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 text-[11px] font-mono-numbers text-text-muted">
            Continuous Real-Time Rotation • Drag to Inspect
          </div>
        </div>

        {/* Right: Sector Progress Bars (6 cols) */}
        <div className="lg:col-span-6 space-y-4">
          <div className="glass-panel rounded-2xl p-7 sm:p-8 border border-white/10">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/[0.08]">
              <h3 className="font-heading text-xl font-bold uppercase text-white tracking-wide">
                Target Sector Weightings
              </h3>
              <Link
                to="/portfolio"
                className="inline-flex items-center gap-1.5 text-xs font-heading font-bold uppercase tracking-wider text-brand-red hover:text-white transition-colors"
              >
                <span>Full Portfolio View</span>
                <ArrowRight size={13} />
              </Link>
            </div>

            <div className="space-y-5">
              {SECTORS.map((sec) => (
                <div key={sec.name}>
                  <div className="flex justify-between items-center text-xs mb-1.5 font-mono-numbers">
                    <span className="text-white font-medium flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block"
                        style={{ backgroundColor: sec.color }}
                      />
                      {sec.name}
                    </span>
                    <span className="text-text-muted">
                      <span className="text-white font-bold">{sec.pct}%</span> ({sec.value})
                    </span>
                  </div>
                  <div className="w-full bg-white/[0.06] rounded-full h-2 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-1000 ease-out"
                      style={{
                        width: `${sec.pct}%`,
                        backgroundColor: sec.color,
                        boxShadow: `0 0 10px ${sec.color}80`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-8 pt-6 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-xs text-text-muted">Diversification Ratio</span>
              <span className="font-mono-numbers font-bold text-sm text-success">
                Optimal (0.82 Gini-Sharpe)
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
