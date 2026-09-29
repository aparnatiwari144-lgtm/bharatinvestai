import { Suspense, lazy, useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Zap, ArrowRight, ChevronRight, Sparkles, Activity } from 'lucide-react';
import MagneticButton from '../animations/MagneticButton.jsx';
import StockBackground from '../StockBackground.jsx';

// Lazy load the 3D Canvas scene for performance & mobile efficiency
const HeroScene = lazy(() => import('../3d/HeroScene.jsx'));

const HEADLINE_LINES = [
  [
    { text: 'FROM', highlight: false },
    { text: 'FRAGMENTED', highlight: false },
    { text: 'MARKET', highlight: false },
    { text: 'DATA', highlight: false },
    { text: 'TO', highlight: false },
  ],
  [
    { text: 'PERSONALIZED,', highlight: true },
    { text: 'EVIDENCE-BACKED', highlight: false },
  ],
  [
    { text: 'INVESTMENT', highlight: false },
    { text: 'INTELLIGENCE', highlight: false },
  ],
];

export default function Hero3D() {
  const [shouldRender3D, setShouldRender3D] = useState(false);

  useEffect(() => {
    // Only load 3D scene on non-reduced-motion environments
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReducedMotion) {
      setShouldRender3D(true);
    }
  }, []);

  return (
    <section className="relative min-h-[92vh] w-full flex items-center justify-center overflow-hidden bg-transparent">
      {/* 2D Canvas Candlestick & Drifting Percentage Tags Background */}
      <StockBackground candles={46} opacity={0.45} />

      {/* Dark gradient overlay so the headline stays fully readable */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[var(--bg)]/70 via-transparent to-[var(--bg)]" />

      {/* 3D WebGL Canvas Field Background */}
      {shouldRender3D ? (
        <Suspense
          fallback={
            <div className="absolute inset-0 bg-radial from-brand-red/10 via-[var(--bg)] to-[var(--bg)] pointer-events-none" />
          }
        >
          <HeroScene />
        </Suspense>
      ) : (
        <div className="absolute inset-0 bg-radial from-brand-red/15 via-[var(--bg)] to-[var(--bg)] pointer-events-none">
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-brand-red/10 blur-[140px]" />
        </div>
      )}

      {/* Subtle vignette & scanline grid overlay to ground the 3D space */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,rgba(0,0,0,0.5)_80%,var(--bg)_100%)]" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      {/* Hero Foreground Content */}
      <div className="relative z-10 mx-auto max-w-6xl px-4 py-16 text-center sm:px-6 lg:px-8">
        {/* Floating AI Status Badge */}
        <motion.div
          initial={{ opacity: 0, y: -20, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className="mb-8 inline-flex items-center gap-2.5 rounded-full border border-brand-red/40 bg-brand-red/10 px-4 py-1.5 backdrop-blur-md shadow-[0_0_20px_rgba(225,29,46,0.2)]"
        >
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-red opacity-80" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-red" />
          </span>
          <span className="font-heading text-xs font-bold uppercase tracking-widest text-white">
            AI-Engineered Market Intelligence
          </span>
          <span className="rounded-full bg-brand-red/20 px-1.5 py-0.5 text-[10px] font-mono-numbers font-semibold text-brand-red">
            v2.5
          </span>
        </motion.div>

        {/* 3D Staggered Animated Headline */}
        <h1 className="font-heading text-4xl font-extrabold uppercase leading-[1.08] tracking-wider text-white sm:text-6xl md:text-7xl lg:text-8xl">
          {HEADLINE_LINES.map((line, lineIdx) => (
            <div key={lineIdx} className="flex flex-wrap justify-center gap-x-3 sm:gap-x-4">
              {line.map((item, wordIdx) => {
                const totalDelay = (lineIdx * 3 + wordIdx) * 0.08;
                return (
                  <motion.span
                    key={`${lineIdx}-${wordIdx}`}
                    initial={{ opacity: 0, y: 35, rotateX: 65 }}
                    animate={{ opacity: 1, y: 0, rotateX: 0 }}
                    transition={{
                      duration: 0.75,
                      delay: 0.15 + totalDelay,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{ transformOrigin: '50% 100%' }}
                    className={`inline-block ${
                      item.highlight
                        ? 'text-brand-red animate-red-pulse text-glow-red font-black'
                        : 'text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]'
                    }`}
                  >
                    {item.text}
                  </motion.span>
                );
              })}
            </div>
          ))}
        </h1>

        {/* Subtitle */}
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.85, ease: 'easeOut' }}
          className="mx-auto mt-7 max-w-2xl text-base sm:text-lg lg:text-xl font-normal leading-relaxed text-text-secondary drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]"
        >
          BharatInvest AI transforms raw tick-by-tick NSE/BSE volume and news feeds into
          transparent causal reasoning. Understand not just <em>what</em> moved, but <em>why</em>.
        </motion.p>

        {/* Magnetic CTA Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 1.05, ease: 'easeOut' }}
          className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row"
        >
          <MagneticButton
            to="/signup"
            variant="primary"
            className="transition-all duration-300 hover:shadow-[0_0_35px_rgba(225,29,46,0.75)] hover:border-red-400/80"
          >
            <span>Get Started</span>
            <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
          </MagneticButton>

          <MagneticButton to="/login" variant="secondary">
            <span>Sign In</span>
            <ChevronRight size={16} />
          </MagneticButton>
        </motion.div>

        {/* Live Market Trust Metrics */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 1.25 }}
          className="mt-14 flex flex-wrap items-center justify-center gap-6 sm:gap-10 text-xs text-text-muted font-medium"
        >
          <div className="flex items-center gap-2">
            <Activity size={14} className="text-success" />
            <span>Real-time NSE & BSE Feeds</span>
          </div>
          <div className="flex items-center gap-2">
            <Sparkles size={14} className="text-brand-red" />
            <span>Gemini 2.5 Flash RAG Causal Models</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-red" />
            <span>Calibrated Directional Probabilities</span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
