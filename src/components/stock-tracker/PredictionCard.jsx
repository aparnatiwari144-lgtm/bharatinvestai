import { useState } from 'react';
import {
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Briefcase,
  Layers,
  Sparkles,
  Target,
} from 'lucide-react';

const probability = (value) => `${Math.round(value * 100)}%`;

export default function PredictionCard({ prediction, error, loading }) {
  const [analysisOpen, setAnalysisOpen] = useState(true);
  if (loading && !prediction) {
    return <div className="h-48 animate-pulse rounded-xl border border-brand-border bg-brand-card" />;
  }

  if (!prediction) {
    return (
      <section className="rounded-xl border border-brand-border bg-brand-card p-4">
        <p className="text-sm font-semibold text-text-secondary">Tomorrow's Outlook unavailable</p>
        <p className="mt-1 text-xs text-text-muted">{error || 'Prediction model is gathering market data for this symbol.'}</p>
      </section>
    );
  }

  const uncertain = prediction.prediction === 'NEUTRAL';
  const bullish = prediction.prediction === 'BULLISH';
  const DirectionIcon = bullish ? TrendingUp : TrendingDown;
  const directionClass = bullish
    ? 'bg-success/15 text-success border border-success/30'
    : uncertain
    ? 'bg-brand-card-hover text-text-secondary border border-brand-border'
    : 'bg-danger/15 text-danger border border-danger/30';
  const date = new Date(prediction.timestamp).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

  const portfolio = prediction.portfolio_impact;

  return (
    <section className="rounded-xl border border-brand-border bg-brand-card p-4 sm:p-5 shadow-lg">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-brand-red/10 p-2.5 text-brand-red shadow-[0_0_12px_rgba(227,30,36,0.2)]">
            <BrainCircuit size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-[10px] font-bold uppercase tracking-widest text-text-muted">
                Tomorrow's Outlook — Hybrid Predictive Engine
              </p>
              <span className="rounded bg-brand-red/10 px-1.5 py-0.5 text-[9px] font-bold text-brand-red border border-brand-red/20">
                LightGBM + Gemini
              </span>
            </div>
            <p className="mt-0.5 text-sm font-semibold text-white">
              {prediction.ticker} · Horizon: {prediction.prediction_horizon}
            </p>
          </div>
        </div>
        <div className={`inline-flex items-center gap-2 self-start rounded-lg px-3.5 py-2 font-bold ${directionClass}`}>
          {!uncertain && <DirectionIcon size={17} />}
          <span className="text-sm tracking-wide">{uncertain ? 'UNCERTAIN / RANGE-BOUND' : prediction.prediction}</span>
        </div>
      </div>

      {/* Portfolio Impact Callout if held */}
      {portfolio && portfolio.held && (
        <div className="mt-4 flex flex-col gap-2.5 rounded-lg border border-brand-red/30 bg-gradient-to-r from-brand-red/[0.08] to-transparent p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-red/20 text-brand-red">
              <Briefcase size={16} />
            </div>
            <div>
              <p className="text-xs font-bold text-white">
                Personalized Portfolio Impact: <span className="text-brand-red">{portfolio.quantity} shares held</span>
              </p>
              <p className="text-[11px] text-text-muted">
                Current Position Value: ₹{portfolio.current_value?.toLocaleString('en-IN')} · P&L: {portfolio.unrealized_pnl >= 0 ? '+' : ''}₹{portfolio.unrealized_pnl?.toLocaleString('en-IN')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 self-end sm:self-center text-xs">
            <div className="rounded bg-success/10 px-2 py-1 border border-success/20">
              <span className="text-[10px] text-text-muted block">Bull Upside</span>
              <span className="font-bold text-success">+₹{portfolio.bull_impact_inr?.toLocaleString('en-IN')}</span>
            </div>
            <div className="rounded bg-danger/10 px-2 py-1 border border-danger/20">
              <span className="text-[10px] text-text-muted block">Bear Risk</span>
              <span className="font-bold text-danger">₹{portfolio.bear_impact_inr?.toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>
      )}

      {/* Quantitative Probability Metrics */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="P(UP) Tomorrow" value={probability(prediction.up_probability)} highlight={prediction.up_probability > 0.55 ? 'success' : null} />
        <Metric label="P(DOWN) Tomorrow" value={probability(prediction.down_probability)} highlight={prediction.down_probability > 0.55 ? 'danger' : null} />
        <Metric label="Model Confidence" value={`${prediction.confidence_score}%`} detail={prediction.confidence_level} />
        <Metric label="Directional Edge" value={probability(prediction.directional_edge)} detail={prediction.calibration_quality === 'UNAVAILABLE' ? '' : `Calibration: ${prediction.calibration_quality}`} />
      </div>

      {/* Visual Probability Split Bar */}
      <div className="mt-4">
        <div className="flex justify-between text-[10px] font-bold text-text-muted mb-1">
          <span className="text-danger">Bearish {probability(prediction.down_probability)}</span>
          <span className="text-success">Bullish {probability(prediction.up_probability)}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-danger/30 flex">
          <div className="h-full bg-success transition-all duration-700" style={{ width: probability(prediction.up_probability) }} />
          <div className="h-full bg-danger transition-all duration-700" style={{ width: probability(prediction.down_probability) }} />
        </div>
      </div>

      {uncertain && (
        <p className="mt-2 text-xs font-medium text-amber-400">
          Directional edge is within 10 percentage points — near-term market direction is uncertain.
        </p>
      )}

      {/* 3 Distinct Scenarios: Bull, Base, Bear */}
      {prediction.scenarios && (
        <div className="mt-4 border-t border-brand-border pt-4">
          <div className="flex items-center gap-1.5 mb-2.5">
            <Target size={14} className="text-brand-red" />
            <p className="text-[11px] font-bold uppercase tracking-widest text-white">
              Tomorrow's Three Scenarios (Quantitative + LLM Reasoning)
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
            <div className="rounded-lg border border-success/20 bg-success/5 p-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-success">Bull Case</span>
                <span className="text-[9px] font-bold text-success/80">+1.5% to +2.8%</span>
              </div>
              <p className="text-[11px] leading-relaxed text-text-secondary">
                {prediction.scenarios.bull || 'Strong order-book support and momentum carry the stock past key overhead resistance.'}
              </p>
            </div>

            <div className="rounded-lg border border-brand-border bg-[#0A0A0A] p-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white">Base Case</span>
                <span className="text-[9px] font-bold text-text-muted">-0.3% to +0.8%</span>
              </div>
              <p className="text-[11px] leading-relaxed text-text-muted">
                {prediction.scenarios.base || 'Consolidation around existing price levels as volume normalizes within recent trading bands.'}
              </p>
            </div>

            <div className="rounded-lg border border-danger/20 bg-danger/5 p-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-danger">Bear Case</span>
                <span className="text-[9px] font-bold text-danger/80">-1.5% to -2.5%</span>
              </div>
              <p className="text-[11px] leading-relaxed text-text-secondary">
                {prediction.scenarios.bear || 'Selling pressure triggers downside test toward next major moving average support level.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Toggle Detailed Analysis */}
      <button
        onClick={() => setAnalysisOpen((open) => !open)}
        className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-red transition-colors hover:text-white"
      >
        {analysisOpen ? 'Hide full technical & AI analysis' : 'View full technical & AI analysis'}
        {analysisOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>

      {analysisOpen && (
        <div className="mt-4 space-y-4 border-t border-brand-border pt-4">
          {/* Technical signals emitted by features.py */}
          <div className="rounded-lg border border-brand-border bg-brand-black/20 p-4">
            <p className="text-[11px] font-bold uppercase tracking-widest text-white">
              Model Feature Signals
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {prediction.feature_explanations?.map((item) => (
                <SignalCard key={`${item.factor}-card`} item={item} />
              ))}
            </div>
            <div className="mt-3 space-y-2">
              {prediction.feature_explanations?.map((item) => (
                <div key={item.factor} className="flex gap-2 text-xs leading-relaxed">
                  <CheckCircle2
                    size={14}
                    className={`mt-0.5 shrink-0 ${
                      item.signal === 'BULLISH'
                        ? 'text-success'
                        : item.signal === 'BEARISH'
                        ? 'text-danger'
                        : 'text-text-muted'
                    }`}
                  />
                  <p>
                    <span className="font-semibold text-text-secondary">{item.factor} ({item.value}): </span>
                    <span className="text-text-muted">{item.reason}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* AI Qualitative Explanation */}
          <div>
            <div className="flex items-center gap-1.5">
              <Sparkles size={13} className="text-brand-red" />
              <p className="text-[10px] font-bold uppercase tracking-widest text-text-muted">
                Gemini Qualitative Reasoning
              </p>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">
              {prediction.explanation?.summary || prediction.ai_explanation}
            </p>
          </div>

          {/* Evidence Citations */}
          {prediction.evidence?.length > 0 && (
            <div className="border-l-2 border-brand-red/60 pl-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-text-muted">
                Retrieved Evidence Citations
              </p>
              <div className="mt-1.5 space-y-1.5">
                {prediction.evidence.slice(0, 3).map((item, idx) => (
                  <p key={idx} className="text-xs leading-relaxed text-text-muted italic">
                    &ldquo;{item}&rdquo;
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Risk Factors & Disclaimers */}
          <div className="flex items-start gap-2 border-t border-brand-border pt-3 text-xs text-text-muted">
            <ShieldAlert size={15} className="mt-0.5 shrink-0 text-amber-400" />
            <div>
              <p>
                <span className="font-semibold text-text-secondary">{prediction.risk_level} risk: </span>
                {prediction.explanation?.risk_factors?.[0] || prediction.risk_warning}
              </p>
              {prediction.explanation?.what_could_change?.[0] && (
                <p className="mt-1">
                  <span className="font-semibold text-text-secondary">What could change this: </span>
                  {prediction.explanation.what_could_change[0]}
                </p>
              )}
              <span className="mt-2 block text-[10px] text-text-muted/70 uppercase tracking-wide">
                This is an AI-generated analysis tool for informational purposes only and does not constitute financial advice. Generated {date}.
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function Metric({ label, value, detail, highlight }) {
  const colorClass = highlight === 'success' ? 'text-success' : highlight === 'danger' ? 'text-danger' : 'text-white';
  return (
    <div className="rounded-lg border border-brand-border bg-brand-black/30 p-3">
      <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">{label}</p>
      <p className={`mt-1 text-lg font-bold ${colorClass}`}>{value}</p>
      {detail && <p className="text-[10px] font-medium text-text-secondary">{detail}</p>}
    </div>
  );
}

function SignalCard({ item }) {
  const tone =
    item.signal === 'BULLISH' ? 'text-success' : item.signal === 'BEARISH' ? 'text-danger' : 'text-text-muted';
  return (
    <div className="rounded-md border border-brand-border bg-brand-card p-2.5">
      <p className="truncate text-[10px] font-bold uppercase tracking-wide text-text-muted">{item.factor}</p>
      <p className="mt-1 text-sm font-bold text-white">{item.value}</p>
      <p className={`mt-0.5 text-[10px] font-semibold ${tone}`}>{item.signal}</p>
    </div>
  );
}
