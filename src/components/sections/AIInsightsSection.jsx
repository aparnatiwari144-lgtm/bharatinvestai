import { useState, useEffect, Suspense, lazy } from 'react';
import { Canvas } from '@react-three/fiber';
import { Brain, Sparkles, ExternalLink, ShieldCheck, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import NeuralNodeSphere from '../3d/NeuralNodeSphere.jsx';
import TiltCard from '../animations/TiltCard.jsx';

const SAMPLE_INSIGHTS = {
  RELIANCE: {
    symbol: 'RELIANCE',
    name: 'Reliance Industries Ltd.',
    change: '+2.85%',
    up: true,
    confidence: 91,
    headline: 'Jio 5G ARPU Expansion & Retail Footprint Consolidation Drives Institutional Inflows',
    explanation:
      'Reliance gained +2.85% following Q3 subscriber metrics revealing a 9.2% YoY increase in blended ARPU to ₹181.70. Foreign Institutional Investors (FIIs) deployed ₹420 Cr in net equity purchases as petrochemical margins stabilized and telecom enterprise revenue growth outperformed broker consensus by 140 bps.',
    sources: [
      { name: 'Economic Times', time: '2h ago', url: '#' },
      { name: 'NSE Corporate Filing', time: '4h ago', url: '#' },
      { name: 'LiveMint', time: '5h ago', url: '#' },
    ],
  },
  TCS: {
    symbol: 'TCS',
    name: 'Tata Consultancy Services',
    change: '+1.75%',
    up: true,
    confidence: 88,
    headline: 'Multi-Year European Cloud Transformation Deal & Share Buyback Execution',
    explanation:
      'TCS advanced +1.75% after announcing a landmark $750M enterprise digital transformation contract with a Tier-1 European insurer. Domestic Institutional Investors increased allocation ahead of the record date for the ₹17,000 Cr share buyback program, tightening market float.',
    sources: [
      { name: 'CNBC-TV18', time: '1h ago', url: '#' },
      { name: 'Business Standard', time: '3h ago', url: '#' },
    ],
  },
  HDFCBANK: {
    symbol: 'HDFCBANK',
    name: 'HDFC Bank Ltd.',
    change: '-0.92%',
    up: false,
    confidence: 85,
    headline: 'Net Interest Margin (NIM) Compression Concerns Following Credit-to-Deposit Rebalancing',
    explanation:
      'HDFC Bank slipped -0.92% as regulatory commentary on systemic credit-deposit ratios prompted concerns over near-term margin normalization. Despite loan growth remaining robust at 16.5% YoY, treasury desk profit-taking led to temporary consolidation near key 200-DMA support levels.',
    sources: [
      { name: 'Moneycontrol', time: '3h ago', url: '#' },
      { name: 'Bloomberg Quint', time: '6h ago', url: '#' },
    ],
  },
};

export default function AIInsightsSection() {
  const [selectedStock, setSelectedStock] = useState('RELIANCE');
  const currentInsight = SAMPLE_INSIGHTS[selectedStock];

  // Typewriter effect state
  const [typedText, setTypedText] = useState('');
  const [isTyping, setIsTyping] = useState(true);

  useEffect(() => {
    setTypedText('');
    setIsTyping(true);
    let i = 0;
    const fullText = currentInsight.explanation;
    const interval = setInterval(() => {
      if (i < fullText.length) {
        setTypedText(fullText.slice(0, i + 1));
        i++;
      } else {
        setIsTyping(false);
        clearInterval(interval);
      }
    }, 12); // smooth fast typing speed

    return () => clearInterval(interval);
  }, [selectedStock, currentInsight.explanation]);

  return (
    <section className="relative py-24 sm:py-32 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto overflow-hidden">
      {/* Background radial glow */}
      <div className="absolute top-1/3 left-1/4 w-[600px] h-[600px] bg-brand-red/10 blur-[180px] pointer-events-none" />

      {/* Header */}
      <div className="text-center max-w-3xl mx-auto mb-16 relative z-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-brand-red/30 bg-brand-red/10 px-3.5 py-1 text-xs font-heading font-semibold uppercase tracking-widest text-brand-red mb-4">
          <Brain size={14} className="text-brand-red" />
          <span>Generative Causal Engine</span>
        </div>
        <h2 className="font-heading text-3xl sm:text-5xl font-extrabold uppercase tracking-wider text-white">
          "Why It Moved" <span className="text-brand-red">Neural RAG</span>
        </h2>
        <p className="mt-4 text-base sm:text-lg text-text-secondary leading-relaxed">
          Google Gemini 2.5 Flash ingests live NSE tick anomalies, order book shifts, and real-time news to synthesize transparent evidence chains.
        </p>
      </div>

      {/* Stock Switcher Tabs */}
      <div className="flex justify-center gap-2.5 mb-12 relative z-10">
        {Object.keys(SAMPLE_INSIGHTS).map((sym) => {
          const item = SAMPLE_INSIGHTS[sym];
          const active = selectedStock === sym;
          return (
            <button
              key={sym}
              onClick={() => setSelectedStock(sym)}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-heading text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
                active
                  ? 'bg-brand-red text-white shadow-[0_0_20px_rgba(225,29,46,0.5)] border border-red-500'
                  : 'glass-panel text-text-secondary hover:text-white hover:border-white/20'
              }`}
            >
              <span>{item.symbol}</span>
              <span
                className={`text-xs font-mono-numbers ${
                  item.up ? 'text-green-400' : 'text-red-400'
                }`}
              >
                {item.change}
              </span>
            </button>
          );
        })}
      </div>

      {/* 2-Column Grid: 3D Neural Sphere + Live Typewriter Terminal */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
        {/* Left Column: 3D Interactive Neural Node Sphere (5 cols) */}
        <div className="lg:col-span-5 h-[380px] sm:h-[450px] relative rounded-2xl glass-panel border border-white/10 flex items-center justify-center overflow-hidden">
          <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-brand-red animate-ping" />
            <span className="text-[11px] font-mono-numbers text-text-muted uppercase">
              Synaptic Graph Active
            </span>
          </div>

          <div className="absolute inset-0">
            <Canvas
              camera={{ position: [0, 0, 7.5], fov: 45 }}
              dpr={[1, 1.5]}
              gl={{ antialias: true, alpha: true }}
            >
              <ambientLight intensity={0.6} />
              <pointLight position={[5, 5, 5]} intensity={2} color="#E11D2E" />
              <pointLight position={[-5, -5, 5]} intensity={1.5} color="#22C55E" />
              <NeuralNodeSphere />
            </Canvas>
          </div>

          <div className="absolute bottom-4 right-4 z-10 text-[10px] font-mono-numbers text-text-muted">
            3D Graph: 64 Connected Causal Signals
          </div>
        </div>

        {/* Right Column: Glassmorphism Causal Insight Terminal (7 cols) */}
        <div className="lg:col-span-7">
          <TiltCard maxTilt={8} className="w-full">
            <div className="glass-panel rounded-2xl p-7 sm:p-9 border border-white/10 shadow-2xl relative">
              {/* Terminal Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-white/[0.08]">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-heading text-2xl font-bold uppercase text-white">
                      {currentInsight.name}
                    </h3>
                    <span
                      className={`font-mono-numbers text-sm font-bold ${
                        currentInsight.up ? 'text-success' : 'text-danger'
                      }`}
                    >
                      {currentInsight.change}
                    </span>
                  </div>
                  <p className="text-xs text-text-muted mt-0.5 font-mono-numbers">
                    NSE: {currentInsight.symbol} • Real-time Attribution
                  </p>
                </div>

                {/* Confidence Score Pill */}
                <div className="flex items-center gap-2 rounded-full bg-white/[0.04] border border-white/10 px-3.5 py-1.5">
                  <ShieldCheck size={14} className="text-success" />
                  <span className="text-xs text-text-secondary">Confidence:</span>
                  <span className="font-mono-numbers font-bold text-xs text-white">
                    {currentInsight.confidence}%
                  </span>
                </div>
              </div>

              {/* Core Headline */}
              <div className="mt-6 mb-4">
                <div className="text-[11px] font-heading font-semibold uppercase tracking-wider text-brand-red mb-1">
                  Primary Market Driver
                </div>
                <h4 className="text-base sm:text-lg font-bold text-white leading-snug">
                  {currentInsight.headline}
                </h4>
              </div>

              {/* Typewriter Explanation Body */}
              <div className="rounded-xl bg-black/40 border border-white/[0.06] p-5 font-mono-numbers text-sm text-text-secondary leading-relaxed min-h-[120px]">
                {typedText}
                {isTyping && (
                  <span className="inline-block w-2 h-4 ml-1 bg-brand-red animate-pulse align-middle" />
                )}
              </div>

              {/* Evidence Chain & Sources */}
              <div className="mt-6 pt-5 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-xs text-text-muted">
                  <Sparkles size={14} className="text-brand-red" />
                  <span>Grounding Sources:</span>
                  <div className="flex gap-2">
                    {currentInsight.sources.map((src, i) => (
                      <span
                        key={i}
                        className="rounded bg-white/[0.05] border border-white/10 px-2 py-0.5 text-[11px] text-text-secondary font-mono-numbers"
                      >
                        {src.name}
                      </span>
                    ))}
                  </div>
                </div>

                <Link
                  to={`/tracker?symbol=${currentInsight.symbol}`}
                  className="inline-flex items-center gap-1.5 text-xs font-heading font-bold uppercase tracking-wider text-brand-red hover:text-white transition-colors"
                >
                  <span>Deep Dive on Tracker</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            </div>
          </TiltCard>
        </div>
      </div>
    </section>
  );
}
