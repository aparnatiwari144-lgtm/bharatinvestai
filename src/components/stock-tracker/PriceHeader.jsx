import { TrendingUp, TrendingDown } from 'lucide-react';

export default function PriceHeader({ quote, lastUpdated }) {
  if (!quote) return null;

  const isPositive = quote.changePercent >= 0;
  const arrow = isPositive ? '▲' : '▼';
  const formattedPrice = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(quote.price);

  const formattedChange = `${isPositive ? '+' : ''}${quote.change?.toFixed(2)}`;
  const formattedPercent = `${isPositive ? '+' : ''}${quote.changePercent?.toFixed(2)}%`;

  const timeStr = lastUpdated
    ? lastUpdated.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '';

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      {/* Left: name + price */}
      <div>
        <div className="flex items-center gap-2">
          <h2 className="font-heading text-sm font-semibold uppercase tracking-wider text-text-secondary sm:text-base">
            {quote.name}
          </h2>
          <span className="rounded bg-brand-card-hover px-1.5 py-0.5 text-[11px] font-bold text-brand-red">
            {quote.symbol}
          </span>
        </div>

        <div className="mt-1 flex items-baseline gap-3">
          <span className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {formattedPrice}
          </span>

          <div className="flex items-center gap-2">
            {/* Change chip */}
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm font-semibold ${
                isPositive
                  ? 'bg-success/15 text-success'
                  : 'bg-danger/15 text-danger'
              }`}
            >
              {isPositive ? (
                <TrendingUp size={14} strokeWidth={2.5} />
              ) : (
                <TrendingDown size={14} strokeWidth={2.5} />
              )}
              {formattedChange} ({formattedPercent})
            </span>
          </div>
        </div>
      </div>

      {/* Right: live indicator + meta */}
      <div className="flex items-center gap-4">
        {/* Day High/Low */}
        <div className="hidden text-right text-xs text-text-muted sm:block">
          <div>
            H: <span className="text-text-secondary">{quote.dayHigh?.toFixed(2)}</span>
          </div>
          <div>
            L: <span className="text-text-secondary">{quote.dayLow?.toFixed(2)}</span>
          </div>
        </div>

        {/* Volume */}
        <div className="hidden text-right text-xs text-text-muted sm:block">
          <div>Vol</div>
          <div className="text-text-secondary">
            {quote.volume ? (quote.volume / 100000).toFixed(1) + 'L' : '—'}
          </div>
        </div>

        {/* Live / Closed indicator */}
        <div className="flex items-center gap-2 rounded-lg border border-brand-border bg-brand-card px-3 py-1.5">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              quote.isMarketOpen
                ? `animate-live-pulse ${isPositive ? 'bg-success shadow-[0_0_6px_rgba(34,197,94,0.6)]' : 'bg-brand-red shadow-[0_0_6px_rgba(227,30,36,0.6)]'}`
                : 'bg-text-muted'
            }`}
          />
          <span className="text-[10px] font-bold uppercase tracking-widest text-text-secondary">
            {quote.isMarketOpen ? 'Live' : 'Market Closed'}
          </span>
          {timeStr && quote.isMarketOpen && (
            <span className="text-[10px] text-text-muted">{timeStr}</span>
          )}
        </div>
      </div>
    </div>
  );
}
