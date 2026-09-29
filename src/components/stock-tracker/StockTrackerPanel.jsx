import { useState, useEffect } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import useLiveStockData from './hooks/useLiveStockData.js';
import StockSearchBar from './StockSearchBar.jsx';
import PriceHeader from './PriceHeader.jsx';
import LivePriceChart from './LivePriceChart.jsx';
import WhyItMovedCard from './WhyItMovedCard.jsx';
import PredictionCard from './PredictionCard.jsx';

/* ── Skeleton Loaders ── */
function SkeletonBlock({ className = '' }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-brand-card-hover ${className}`}
    />
  );
}

function ChartSkeleton() {
  return (
    <div className="rounded-xl border border-brand-border bg-brand-card p-4">
      <div className="flex items-end gap-1" style={{ height: 320 }}>
        {Array.from({ length: 40 }).map((_, i) => (
          <div
            key={i}
            className="flex-1 animate-pulse rounded-t bg-brand-card-hover"
            style={{
              height: `${20 + Math.random() * 70}%`,
              animationDelay: `${i * 30}ms`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

function ReasonSkeleton() {
  return (
    <div className="rounded-xl border border-brand-border bg-brand-card p-4 space-y-4">
      <SkeletonBlock className="h-5 w-40" />
      <SkeletonBlock className="h-7 w-56" />
      <SkeletonBlock className="h-2 w-full" />
      <SkeletonBlock className="h-12 w-full" />
      <div className="space-y-3 pt-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex gap-3">
            <SkeletonBlock className="h-7 w-7 shrink-0 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <SkeletonBlock className="h-3 w-24" />
              <SkeletonBlock className="h-3 w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Error State ── */
function ErrorState({ message, onRetry }) {
  return (
    <div className="col-span-full flex flex-col items-center justify-center rounded-xl border border-danger/20 bg-danger/5 py-16">
      <AlertTriangle size={32} className="mb-3 text-danger" />
      <p className="text-sm font-medium text-white">Unable to load stock data</p>
      <p className="mt-1 max-w-md text-center text-xs text-text-muted">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-brand-card border border-brand-border px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-brand-card-hover"
        >
          <RefreshCw size={12} />
          Try Again
        </button>
      )}
    </div>
  );
}

/* ── Main Panel ── */
export default function StockTrackerPanel({ symbol: initialSymbol = 'TCS' }) {
  const [symbol, setSymbol] = useState(initialSymbol);
  const [selectedEvent, setSelectedEvent] = useState(null);
  
  const { quote, chartData, reason, prediction, predictionError, loading, error, lastUpdated } =
    useLiveStockData(symbol);

  // Clear selected event when symbol changes
  useEffect(() => {
    setSelectedEvent(null);
  }, [symbol]);

  const isPositive = quote ? quote.changePercent >= 0 : true;

  return (
    <div className="space-y-5">
      {/* Search bar */}
      <StockSearchBar currentSymbol={symbol} onSelect={setSymbol} />

      {/* Price header */}
      {loading && !quote ? (
        <div className="space-y-2">
          <SkeletonBlock className="h-4 w-48" />
          <SkeletonBlock className="h-10 w-64" />
        </div>
      ) : quote ? (
        <PriceHeader quote={quote} lastUpdated={lastUpdated} />
      ) : null}

      {/* Error state */}
      {error && !loading && (
        <ErrorState
          message={error}
          onRetry={() => setSymbol((s) => s)} // re-triggers the hook
        />
      )}

      <PredictionCard prediction={prediction} error={predictionError} loading={loading} />

      {/* Main content grid: chart (65%) + reason (35%) */}
      {!error && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[65fr_35fr]">
          {/* Chart */}
          <div>
            {loading && chartData.length === 0 ? (
              <ChartSkeleton />
            ) : (
              <LivePriceChart
                chartData={chartData}
                reason={reason}
                isPositive={isPositive}
                quote={quote}
                onEventClick={setSelectedEvent}
              />
            )}
          </div>

          {/* Why It Moved */}
          <div>
            {loading && !reason ? (
              <ReasonSkeleton />
            ) : (
              <WhyItMovedCard 
                reason={reason} 
                selectedEvent={selectedEvent}
                onClearEvent={() => setSelectedEvent(null)}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
