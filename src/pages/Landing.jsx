import { ArrowRight, ShieldCheck, Zap, Sparkles } from 'lucide-react';
import Hero3D from '../components/hero/Hero3D.jsx';
import MarketInMotion from '../components/sections/MarketInMotion.jsx';
import FeatureCards from '../components/sections/FeatureCards.jsx';
import AIInsightsSection from '../components/sections/AIInsightsSection.jsx';
import PortfolioSection from '../components/sections/PortfolioSection.jsx';
import MagneticButton from '../components/animations/MagneticButton.jsx';
import TiltCard from '../components/animations/TiltCard.jsx';

export default function Landing() {
  return (
    <div className="min-h-screen bg-transparent text-text-primary selection:bg-brand-red selection:text-white">
      {/* 1. 3D Interactive Hero Section */}
      <Hero3D />

      {/* 2. Market In Motion - Live Visual Intelligence Grid */}
      <MarketInMotion />

      {/* 3. 3D Tilt Glassmorphism Feature Grid */}
      <FeatureCards />

      {/* 3. 3D Neural Node Sphere & "Why It Moved" Typewriter Causal RAG Section */}
      <AIInsightsSection />

      {/* 4. 3D Asset Allocation Donut & Portfolio Intelligence Metrics */}
      <PortfolioSection />

      {/* 5. Bottom Interactive Conversion Section */}
      <section className="relative py-28 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto text-center overflow-hidden">
        <div className="absolute inset-0 bg-radial from-brand-red/15 via-transparent to-transparent pointer-events-none blur-[140px]" />

        <TiltCard maxTilt={8} className="w-full">
          <div className="relative z-10 glass-panel rounded-3xl p-10 sm:p-16 border border-white/10 shadow-[0_20px_60px_-15px_rgba(225,29,46,0.3)]">
            <div className="inline-flex items-center gap-2 rounded-full border border-brand-red/40 bg-brand-red/10 px-4 py-1.5 text-xs font-heading font-semibold uppercase tracking-widest text-brand-red mb-6">
              <Sparkles size={14} className="text-brand-red" />
              <span>Free Institutional Alpha</span>
            </div>

            <h2 className="font-heading text-3xl sm:text-5xl font-black uppercase tracking-wider text-white">
              Ready to Upgrade from Blind Trading to <span className="text-brand-red">Causal Intelligence</span>?
            </h2>

            <p className="mt-5 text-base sm:text-lg text-text-secondary max-w-2xl mx-auto leading-relaxed">
              Join thousands of Indian retail investors using BharatInvest AI to decode market volatility with calibrated directional probabilities and causal RAG.
            </p>

            <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
              <MagneticButton to="/signup" variant="primary">
                <span>Create Free Account</span>
                <ArrowRight size={18} />
              </MagneticButton>

              <MagneticButton to="/tracker?symbol=RELIANCE" variant="secondary">
                <span>Explore Live Tracker</span>
              </MagneticButton>
            </div>

            {/* Regulatory Assurance */}
            <div className="mt-12 pt-8 border-t border-white/[0.08] flex flex-wrap items-center justify-center gap-8 text-xs text-text-muted">
              <div className="flex items-center gap-2">
                <ShieldCheck size={15} className="text-success" />
                <span>Zero Brokerage Lock-In</span>
              </div>
              <div className="flex items-center gap-2">
                <Zap size={15} className="text-brand-red" />
                <span>100% Causal Transparency</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-success" />
                <span>Real-Time NSE / BSE Feeds</span>
              </div>
            </div>
          </div>
        </TiltCard>
      </section>
    </div>
  );
}
