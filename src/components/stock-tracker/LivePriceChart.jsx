import { useState, useMemo } from 'react';
import {
  ComposedChart,
  Area,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceDot,
  ReferenceLine,
} from 'recharts';

function generateSyntheticHistory(timeframe, currentPrice) {
  const points = [];
  const now = new Date();
  
  let days = 7;
  if (timeframe === '1M') days = 30;
  if (timeframe === '3M') days = 90;
  if (timeframe === '1Y') days = 365;

  let price = currentPrice * (1 - (Math.random() * 0.1 - 0.05)); // Start price somewhere slightly different
  
  for (let i = days; i >= 0; i--) {
    const time = new Date(now.getTime() - i * 86400000);
    // skip weekends
    if (time.getDay() === 0 || time.getDay() === 6) continue;

    // random walk
    const noise = (Math.random() - 0.5) * price * 0.02;
    price += noise;
    
    // last point should converge exactly to currentPrice
    if (i === 0) {
      price = currentPrice;
    }

    points.push({
      time: time.toISOString(),
      price: Math.round(price * 100) / 100,
      volume: Math.floor(100000 + Math.random() * 500000),
    });
  }
  return points;
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;

  const data = payload[0].payload;
  const time = new Date(data.time).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="rounded-lg border border-brand-border bg-brand-black/95 px-3 py-2 shadow-lg shadow-black/50">
      <p className="text-[10px] font-medium text-text-muted">{time}</p>
      <p className="text-sm font-bold text-white">
        ₹{data.price?.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
      </p>
      {data.volume && (
        <p className="text-[10px] text-text-muted">
          Vol: {(data.volume / 1000).toFixed(1)}k
        </p>
      )}
      {data.event && (
        <div className="mt-2 flex items-start gap-1.5 border-t border-white/10 pt-2">
          <div className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-[var(--stock-accent-color)] shadow-[0_0_4px_var(--stock-accent-color)]" />
          <div>
            <p className="max-w-[160px] text-[10px] leading-tight text-white/90">
              {data.event}
            </p>
            {data.confidence && (
              <p className="mt-1 text-[9px] font-medium text-[var(--stock-text-muted)]">
                AI Confidence: {data.confidence}%
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const TIMEFRAMES = ['1D', '1W', '1M', '3M', '1Y'];

export default function LivePriceChart({ chartData, reason, isPositive, quote, onEventClick, selectedEvent }) {
  const [timeframe, setTimeframe] = useState('1D');

  const processedData = useMemo(() => {
    let sourceData = chartData;
    
    // Generate synthetic history for non-1D timeframes
    if (timeframe !== '1D' && quote) {
      sourceData = generateSyntheticHistory(timeframe, quote.price);
    }

    if (!sourceData || sourceData.length === 0) return [];

    // Use the isEvent and reason from the backend RAG pipeline
    return sourceData.map((point) => {
      const isSignificant = point.isEvent && timeframe === '1D';

      return {
        ...point,
        isEvent: isSignificant,
        event: isSignificant ? point.reason : null,
      };
    });
  }, [chartData, timeframe, quote, reason]);

  const eventPoints = useMemo(
    () => processedData.filter((d) => d.isEvent),
    [processedData]
  );

  const { minPrice, maxPrice, maxVol } = useMemo(() => {
    if (processedData.length === 0) return { minPrice: 0, maxPrice: 100, maxVol: 100 };
    const prices = processedData.map((d) => d.price);
    const vols = processedData.map((d) => d.volume || 0);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const padding = (max - min) * 0.1 || max * 0.01;
    return { 
      minPrice: min - padding, 
      maxPrice: max + padding,
      maxVol: Math.max(...vols) * 4 // Scale volume bars down to bottom 25% of chart
    };
  }, [processedData]);

  const gradientId = isPositive ? 'chartGradientGreen' : 'chartGradientRed';
  const lineColor = isPositive ? '#22C55E' : '#E31E24';
  const gradientColor = isPositive ? '34, 197, 94' : '227, 30, 36';
  
  // Format X-axis ticks sensibly based on timeframe
  const tickFormatter = (t) => {
    const d = new Date(t);
    if (timeframe === '1D') {
      return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
  };

  return (
    <div className="flex flex-col rounded-xl border border-brand-border bg-brand-card p-3 sm:p-4">
      {/* Timeframe Selector */}
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-text-secondary">
          Price Chart
        </h3>
        <div className="flex rounded-lg border border-brand-border bg-[#0A0A0A] p-0.5">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf}
              onClick={() => setTimeframe(tf)}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                timeframe === tf
                  ? 'bg-brand-card-hover text-white shadow-sm'
                  : 'text-text-muted hover:text-white'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      {processedData.length === 0 ? (
        <div className="flex h-[320px] items-center justify-center rounded-lg border border-brand-border bg-brand-black/30">
          <p className="text-sm text-text-muted">No chart data available</p>
        </div>
      ) : (
        <div className="h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={processedData}
              margin={{ top: 20, right: 0, left: 0, bottom: 0 }}
              onClick={(e) => {
                if (e && e.activePayload && e.activePayload.length > 0) {
                  const clickedPoint = e.activePayload[0].payload;
                  if (clickedPoint.isEvent && onEventClick) {
                    onEventClick(clickedPoint);
                  }
                }
              }}
              style={{ cursor: 'pointer' }}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={lineColor} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={lineColor} stopOpacity={0} />
                </linearGradient>
              </defs>

              <CartesianGrid
                strokeDasharray="3 3"
                stroke="rgba(255,255,255,0.04)"
                vertical={false}
              />

              <XAxis
                dataKey="time"
                tickFormatter={tickFormatter}
                tick={{ fill: '#6B7280', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                minTickGap={40}
                dy={10}
              />

              <YAxis
                yAxisId="priceAxis"
                domain={[minPrice, maxPrice]}
                tick={{ fill: '#6B7280', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(val) => `₹${val}`}
                dx={-10}
                orientation="right"
              />

              {/* Hidden Volume Axis */}
              <YAxis
                yAxisId="volumeAxis"
                domain={[0, maxVol * 4]}
                hide={true}
              />

              <Tooltip
                content={<CustomTooltip />}
                cursor={{
                  stroke: 'rgba(255,255,255,0.1)',
                  strokeWidth: 1,
                  strokeDasharray: '4 4',
                }}
                isAnimationActive={false}
              />

              {/* Previous Close Reference Line */}
              {timeframe === '1D' && quote?.previousClose && (
                <ReferenceLine
                  yAxisId="priceAxis"
                  y={quote.previousClose}
                  stroke="rgba(255,255,255,0.15)"
                  strokeDasharray="3 3"
                  label={{ 
                    position: 'insideTopLeft', 
                    value: `Prev Close ₹${quote.previousClose.toFixed(2)}`, 
                    fill: '#9CA3AF', 
                    fontSize: 10 
                  }}
                />
              )}

              {/* Selected Event Vertical Line */}
              {selectedEvent && (
                <ReferenceLine
                  yAxisId="priceAxis"
                  x={selectedEvent.time}
                  stroke="var(--stock-accent-color)"
                  strokeDasharray="3 3"
                  strokeOpacity={0.5}
                />
              )}

              {/* Volume Bars */}
              <Bar
                yAxisId="volumeAxis"
                dataKey="volume"
                fill="rgba(255,255,255,0.05)"
                isAnimationActive={false}
                radius={[2, 2, 0, 0]}
              />

              {/* Price Area Line */}
              <Area
                yAxisId="priceAxis"
                type="monotone"
                dataKey="price"
                stroke={lineColor}
                strokeWidth={2}
                fill={`url(#${gradientId})`}
                isAnimationActive={true}
                animationDuration={600}
                animationEasing="ease-out"
                dot={false}
                activeDot={{
                  r: 4,
                  stroke: lineColor,
                  strokeWidth: 2,
                  fill: '#0A0A0A',
                }}
              />

              {/* Selected Event Highlight Ring */}
              {selectedEvent && (
                <ReferenceDot
                  yAxisId="priceAxis"
                  x={selectedEvent.time}
                  y={selectedEvent.price}
                  r={10}
                  fill="var(--stock-accent-color)"
                  fillOpacity={0.2}
                  stroke="none"
                  isFront={false}
                />
              )}

              {/* Event markers */}
              {eventPoints.slice(0, 8).map((point, i) => (
                <ReferenceDot
                  key={`evt-${i}`}
                  yAxisId="priceAxis"
                  x={point.time}
                  y={point.price}
                  r={5}
                  fill={lineColor}
                  stroke="var(--stock-bg-main)"
                  strokeWidth={2}
                  className="transition-transform duration-200 hover:scale-[1.5]"
                  style={{ pointerEvents: 'none' }}
                />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
