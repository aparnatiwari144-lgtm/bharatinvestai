import { useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Globe,
  Building2,
  BarChart3,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';

const LEVEL_CONFIG = {
  Market: { icon: Globe, label: 'Market Signal', color: 'text-blue-400', bg: 'bg-blue-400/10', border: 'border-blue-400/30' },
  Sector: { icon: BarChart3, label: 'Sector Signal', color: 'text-amber-400', bg: 'bg-amber-400/10', border: 'border-amber-400/30' },
  Company: { icon: Building2, label: 'Company Signal', color: 'text-brand-red', bg: 'bg-brand-red/10', border: 'border-brand-red/30' },
};

function ConfidenceMeter({ confidence }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs font-medium text-text-muted">RAG Grounding Confidence</span>
      <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-brand-border">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-brand-red to-brand-red/60 transition-all duration-700 ease-out"
          style={{ width: `${Math.min(100, Math.max(0, confidence))}%` }}
        />
      </div>
      <span className="min-w-[36px] text-right text-xs font-bold text-white">
        {confidence}%
      </span>
    </div>
  );
}

function EvidenceStepper({ evidenceChain }) {
  if (!evidenceChain || evidenceChain.length === 0) return null;

  return (
    <div className="relative ml-1">
      {evidenceChain.map((item, i) => {
        const config = LEVEL_CONFIG[item.level] || LEVEL_CONFIG.Market;
        const Icon = config.icon;
        const isLast = i === evidenceChain.length - 1;

        return (
          <div key={i} className="relative flex gap-3 pb-4 last:pb-0">
            {/* Vertical connector line */}
            {!isLast && (
              <div className="absolute left-[13px] top-[28px] bottom-0 w-px bg-brand-border" />
            )}

            {/* Node circle */}
            <div
              className={`relative z-10 flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full border ${config.border} ${config.bg}`}
            >
              <Icon size={12} className={config.color} />
            </div>

            {/* Content */}
            <div className="flex-1 pt-0.5">
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-bold uppercase tracking-wider ${config.color}`}>
                  {item.level}
                </span>
                <span className="text-xs font-semibold text-white">
                  {item.signal}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] leading-relaxed text-text-muted">
                {item.detail}
              </p>
              {item.source && (item.source.name || item.source.title) && (
                <div className="mt-1.5 flex items-center gap-1.5">
                  <span className="rounded bg-brand-card-hover px-1.5 py-0.5 text-[9px] font-medium text-text-secondary border border-brand-border">
                    {item.source.name || 'Financial News'}
                  </span>
                  {item.source.url && item.source.url !== '#' && (
                    <a
                      href={item.source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[10px] text-brand-red hover:underline"
                    >
                      <span>Verified Citation</span>
                      <ExternalLink size={9} />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function WhyItMovedCard({ reason, selectedEvent, onClearEvent }) {
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const isMomentView = !!selectedEvent;

  if (!reason && !selectedEvent) return null;

  // Render variables depending on active view
  const direction = isMomentView 
    ? (selectedEvent.changePercent >= 0 ? 'up' : 'down')
    : (reason.direction || 'up');
  
  const changeVal = isMomentView ? selectedEvent.changePercent : reason.changePercent;
  const isPositive = direction === 'up';

  const primaryHeadline = isMomentView ? "Intraday Event Detected" : reason.primaryReason;
  const confidence = isMomentView ? selectedEvent.confidence : reason.confidence;
  const summaryText = isMomentView ? selectedEvent.reason : reason.summary;

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-[var(--stock-border)] bg-[var(--stock-bg-card)] shadow-lg">
      {/* Header Tabs */}
      <div className="flex items-center justify-between border-b border-[var(--stock-border)] bg-[#0A0A0A]/70 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex gap-4">
            <button 
              onClick={onClearEvent}
              className={`text-sm font-bold uppercase tracking-wider transition-colors ${!isMomentView ? 'text-white' : 'text-[var(--stock-text-muted)] hover:text-white'}`}
            >
              Why It Moved
            </button>
            <button 
              className={`text-sm font-bold uppercase tracking-wider transition-colors ${isMomentView ? 'text-white' : 'text-[var(--stock-text-muted)] opacity-50 cursor-not-allowed'}`}
            >
              Intraday Moment
            </button>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-full bg-brand-red/10 border border-brand-red/30 px-2 py-0.5 text-[10px] font-bold text-brand-red">
            <Sparkles size={10} />
            <span>Gemini 2.5 Flash RAG</span>
          </div>
          <div
            className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 ${
              isPositive
                ? 'bg-[var(--stock-success-bg)] text-[var(--stock-up-color)]'
                : 'bg-[var(--stock-danger-bg)] text-[var(--stock-danger)]'
            }`}
          >
            {isPositive ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
            <span className="text-xs font-bold">
              {isPositive ? '+' : ''}
              {changeVal?.toFixed(2)}%
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-4 px-4 py-4">
        <div>
          <p className="text-base font-bold text-white leading-snug">{primaryHeadline}</p>
        </div>

        <ConfidenceMeter confidence={confidence} />

        <p className="text-xs leading-relaxed text-[var(--stock-text-secondary)]">
          {summaryText}
        </p>

        {/* Evidence section */}
        <div>
          <div className="mb-2.5 flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--stock-text-muted)]">
              Transparent Evidence Chain
            </p>
            <span className="inline-flex items-center gap-1 text-[9px] text-text-muted">
              <ShieldCheck size={11} className="text-success" />
              Source Grounded
            </span>
          </div>
          
          {isMomentView ? (
            <div className="space-y-3">
              {selectedEvent.evidenceSnippets?.map((snip, i) => (
                <div key={i} className="rounded-lg border border-[var(--stock-border)] bg-[#0A0A0A] p-3">
                  <div className="flex items-center gap-2 mb-1.5">
                    <Globe size={12} className="text-[var(--stock-accent-color)]" />
                    <span className="text-[10px] font-bold uppercase text-[var(--stock-text-muted)]">{snip.type}</span>
                  </div>
                  <p className="text-xs text-[var(--stock-text-secondary)]">{snip.text}</p>
                </div>
              ))}
            </div>
          ) : (
            <EvidenceStepper evidenceChain={reason.evidenceChain} />
          )}
        </div>

        {/* Cited Sources Collapsible */}
        {!isMomentView && reason.sources && reason.sources.length > 0 && (
          <div className="border-t border-[var(--stock-border)] pt-3">
            <button
              onClick={() => setSourcesOpen(!sourcesOpen)}
              className="flex w-full items-center justify-between text-xs text-[var(--stock-text-muted)] transition-colors hover:text-white"
            >
              <span className="font-semibold text-text-secondary">
                Cited Financial Sources ({reason.sources.length})
              </span>
              {sourcesOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>

            {sourcesOpen && (
              <div className="mt-2.5 space-y-2">
                {reason.sources.map((src, i) => (
                  <a
                    key={i}
                    href={src.url || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-col gap-0.5 rounded-lg border border-brand-border bg-[#0A0A0A] p-2.5 text-[11px] transition-colors hover:border-brand-red/40 hover:bg-brand-card-hover"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-brand-red">{src.name || 'Financial News'}</span>
                      {src.time && <span className="text-[9px] text-text-muted">{src.time}</span>}
                    </div>
                    <span className="font-medium text-white line-clamp-1">{src.title}</span>
                    <span className="inline-flex items-center gap-1 text-[10px] text-text-muted mt-1">
                      <ExternalLink size={10} /> View full article
                    </span>
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Scenarios — What to Watch */}
        {(isMomentView ? selectedEvent.scenarios : reason.scenarios) && (
          <div className="border-t border-brand-border pt-3">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-[var(--stock-text-muted)]">
              Forward Scenario Outlook
            </p>
            <div className="space-y-2">
              <div className="rounded-lg border border-success/20 bg-success/5 p-2.5">
                <p className="text-[10px] font-bold uppercase text-success mb-0.5">Bull Case</p>
                <p className="text-[11px] text-text-secondary">{(isMomentView ? selectedEvent.scenarios : reason.scenarios).bull}</p>
              </div>
              <div className="rounded-lg border border-brand-border bg-[#0A0A0A] p-2.5">
                <p className="text-[10px] font-bold uppercase text-white mb-0.5">Base Case</p>
                <p className="text-[11px] text-text-muted">{(isMomentView ? selectedEvent.scenarios : reason.scenarios).base}</p>
              </div>
              <div className="rounded-lg border border-danger/20 bg-danger/5 p-2.5">
                <p className="text-[10px] font-bold uppercase text-danger mb-0.5">Bear Case</p>
                <p className="text-[11px] text-text-secondary">{(isMomentView ? selectedEvent.scenarios : reason.scenarios).bear}</p>
              </div>
            </div>
            
            <p className="mt-3 text-center text-[9px] text-text-muted/60 tracking-wider">
              This is an AI-generated analysis tool for informational purposes only and does not constitute financial advice.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
