import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  GitCompare,
  Download,
  Calendar,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Sparkles,
  ExternalLink,
  Shield,
  FileText,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

import axiosClient from '../api/axiosClient.js';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';

const POPULAR_PAIRS = [
  { s1: 'TCS', s2: 'INFY', label: 'TCS vs Infosys' },
  { s1: 'HDFCBANK', s2: 'ICICIBANK', label: 'HDFC Bank vs ICICI Bank' },
  { s1: 'RELIANCE', s2: 'BHARTIARTL', label: 'Reliance vs Bharti Airtel' },
  { s1: 'SBIN', s2: 'HDFCBANK', label: 'SBI vs HDFC Bank' },
];

const TIMEFRAMES = [
  { id: '1w', label: '1W' },
  { id: '1mo', label: '1M' },
  { id: '3mo', label: '3M' },
  { id: '6mo', label: '6M' },
  { id: '1y', label: '1Y' },
];

export default function Compare() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialS1 = searchParams.get('s1') || 'TCS';
  const initialS2 = searchParams.get('s2') || 'INFY';

  const [symbol1, setSymbol1] = useState(initialS1);
  const [symbol2, setSymbol2] = useState(initialS2);
  const [range, setRange] = useState('1mo');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState(null);

  const reportRef = useRef(null);

  const fetchComparison = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await axiosClient.get(`/stock/compare?s1=${symbol1}&s2=${symbol2}&range=${range}`);
      setData(res);
    } catch (err) {
      console.error('Error in stock compare:', err);
      setError('Unable to load comparison data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComparison();
    setSearchParams({ s1: symbol1, s2: symbol2 });
  }, [symbol1, symbol2, range]);

  const handleExportPDF = async () => {
    if (!reportRef.current) return;
    try {
      setExporting(true);

      const canvas = await html2canvas(reportRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#0A0A0A',
        logging: false,
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, Math.min(pdfHeight, 295));
      pdf.save(`BharatInvest_Comparison_${symbol1}_vs_${symbol2}.pdf`);
    } catch (err) {
      console.error('PDF Export error:', err);
      alert('Failed to export PDF report. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const s1 = data?.stock1;
  const s2 = data?.stock2;
  const chartData = data?.chartData || [];

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-heading text-3xl font-bold uppercase tracking-wide text-white sm:text-4xl">
              Compare Stocks
            </h1>
            <span className="rounded-full bg-brand-red/10 border border-brand-red/30 px-2.5 py-0.5 text-xs font-bold text-brand-red">
              Normalized Analysis
            </span>
          </div>
          <p className="mt-1 text-sm text-text-secondary">
            Side-by-side peer comparison with normalized %-change charting and one-click PDF export
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleExportPDF}
            disabled={exporting || loading || !data}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-red px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-[0_0_15px_rgba(227,30,36,0.3)] transition-all hover:bg-brand-red-dark disabled:opacity-50"
          >
            {exporting ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
            <span>{exporting ? 'Generating PDF...' : 'Export PDF Report'}</span>
          </button>
        </div>
      </div>

      {/* Selectors Bar */}
      <Card className="border-brand-border bg-brand-card p-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          {/* Symbol Selectors */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-brand-red">Stock 1:</span>
              <input
                type="text"
                value={symbol1}
                onChange={(e) => setSymbol1(e.target.value.toUpperCase())}
                className="w-24 rounded-lg border border-brand-red/40 bg-brand-black px-3 py-1.5 text-sm font-bold text-white focus:outline-none"
              />
            </div>

            <span className="text-sm font-bold text-text-muted">VS</span>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-cyan-400">Stock 2:</span>
              <input
                type="text"
                value={symbol2}
                onChange={(e) => setSymbol2(e.target.value.toUpperCase())}
                className="w-24 rounded-lg border border-cyan-400/40 bg-brand-black px-3 py-1.5 text-sm font-bold text-white focus:outline-none"
              />
            </div>

            {/* Quick Pairs */}
            <div className="hidden items-center gap-1.5 lg:flex">
              <span className="text-[10px] uppercase font-bold text-text-muted ml-2">Quick:</span>
              {POPULAR_PAIRS.map((pair) => (
                <button
                  key={pair.label}
                  onClick={() => {
                    setSymbol1(pair.s1);
                    setSymbol2(pair.s2);
                  }}
                  className="rounded border border-brand-border bg-brand-black px-2 py-1 text-[10px] font-semibold text-text-secondary hover:border-brand-red/40 hover:text-white"
                >
                  {pair.label}
                </button>
              ))}
            </div>
          </div>

          {/* Timeframe selector */}
          <div className="flex items-center gap-1 rounded-lg border border-brand-border bg-brand-black p-1">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf.id}
                onClick={() => setRange(tf.id)}
                className={`rounded px-3 py-1 text-xs font-bold transition-colors ${
                  range === tf.id ? 'bg-brand-red text-white' : 'text-text-muted hover:text-white'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Exportable Report Container */}
      <div ref={reportRef} className="space-y-6 rounded-2xl p-1">
        {/* PDF Header (Only visible in PDF or styled card) */}
        <div className="flex items-center justify-between border-b border-brand-border/60 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-red font-heading font-bold text-white">
              B
            </div>
            <div>
              <span className="font-heading text-sm font-bold uppercase tracking-wider text-white">
                BharatInvest AI Research
              </span>
              <span className="block text-[10px] text-text-muted">
                Executive Peer Comparison Report · {symbol1} vs {symbol2}
              </span>
            </div>
          </div>
          <span className="text-[10px] text-text-muted">
            Generated: {new Date().toLocaleDateString('en-IN', { dateStyle: 'medium' })}
          </span>
        </div>

        {/* Normalized Percentage Chart */}
        <Card className="border-brand-border bg-brand-card p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-4">
            <div>
              <h2 className="font-heading text-base font-bold uppercase tracking-wide text-white">
                Normalized Percentage Change ({range.toUpperCase()})
              </h2>
              <p className="text-xs text-text-muted">
                Both assets rebased to 0.0% on baseline date to eliminate price-scale distortion
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-bold">
              <div className="flex items-center gap-1.5 text-brand-red">
                <span className="h-2.5 w-2.5 rounded-full bg-brand-red"></span>
                <span>{symbol1}</span>
              </div>
              <div className="flex items-center gap-1.5 text-cyan-400">
                <span className="h-2.5 w-2.5 rounded-full bg-cyan-400"></span>
                <span>{symbol2}</span>
              </div>
            </div>
          </div>

          <div style={{ width: '100%', height: 340 }}>
            {loading ? (
              <div className="flex h-full items-center justify-center text-xs text-text-muted">
                Loading comparative chart data...
              </div>
            ) : chartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-text-muted">
                No historical series available for this range.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
                  <XAxis dataKey="date" stroke="#666" tick={{ fontSize: 10, fill: '#888' }} />
                  <YAxis
                    stroke="#666"
                    tick={{ fontSize: 10, fill: '#888' }}
                    tickFormatter={(val) => `${val >= 0 ? '+' : ''}${val.toFixed(1)}%`}
                    domain={['auto', 'auto']}
                  />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#111', borderColor: '#333', borderRadius: 8, fontSize: 12 }}
                    formatter={(val, name) => [`${val >= 0 ? '+' : ''}${val}%`, name]}
                  />
                  <Line
                    type="monotone"
                    dataKey={symbol1}
                    name={symbol1}
                    stroke="#E31E24"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey={symbol2}
                    name={symbol2}
                    stroke="#00D4FF"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        {/* Head-to-Head Comparison Table */}
        {s1 && s2 && (
          <Card className="overflow-hidden border-brand-border bg-brand-card p-0">
            <div className="border-b border-brand-border bg-brand-black/40 px-5 py-4">
              <h2 className="font-heading text-lg font-bold uppercase tracking-wider text-white">
                Head-to-Head Quantitative & AI Metrics
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-brand-border bg-brand-black/20 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                  <tr>
                    <th className="px-5 py-3.5">Metric</th>
                    <th className="px-5 py-3.5 text-right text-brand-red font-extrabold">{s1.symbol} ({s1.name})</th>
                    <th className="px-5 py-3.5 text-right text-cyan-400 font-extrabold">{s2.symbol} ({s2.name})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border">
                  {/* Current Price */}
                  <tr>
                    <td className="px-5 py-3 text-text-secondary font-semibold">Current Price</td>
                    <td className="px-5 py-3 text-right font-black text-white">₹{s1.price?.toLocaleString('en-IN')}</td>
                    <td className="px-5 py-3 text-right font-black text-white">₹{s2.price?.toLocaleString('en-IN')}</td>
                  </tr>

                  {/* Day Change */}
                  <tr>
                    <td className="px-5 py-3 text-text-secondary font-semibold">Today's Day Change</td>
                    <td className={`px-5 py-3 text-right font-bold ${s1.changePercent >= 0 ? 'text-success' : 'text-danger'}`}>
                      {s1.changePercent >= 0 ? '+' : ''}{s1.changePercent?.toFixed(2)}%
                    </td>
                    <td className={`px-5 py-3 text-right font-bold ${s2.changePercent >= 0 ? 'text-success' : 'text-danger'}`}>
                      {s2.changePercent >= 0 ? '+' : ''}{s2.changePercent?.toFixed(2)}%
                    </td>
                  </tr>

                  {/* 52-Week Range */}
                  <tr>
                    <td className="px-5 py-3 text-text-secondary font-semibold">52-Week Range</td>
                    <td className="px-5 py-3 text-right text-text-secondary">
                      ₹{s1.low52?.toFixed(0)} — ₹{s1.high52?.toFixed(0)}
                    </td>
                    <td className="px-5 py-3 text-right text-text-secondary">
                      ₹{s2.low52?.toFixed(0)} — ₹{s2.high52?.toFixed(0)}
                    </td>
                  </tr>

                  {/* P/E Ratio */}
                  <tr>
                    <td className="px-5 py-3 text-text-secondary font-semibold">P/E Valuation Ratio</td>
                    <td className="px-5 py-3 text-right text-white font-medium">{s1.pe?.toFixed(1)}x</td>
                    <td className="px-5 py-3 text-right text-white font-medium">{s2.pe?.toFixed(1)}x</td>
                  </tr>

                  {/* Market Cap */}
                  <tr>
                    <td className="px-5 py-3 text-text-secondary font-semibold">Market Capitalization</td>
                    <td className="px-5 py-3 text-right text-white font-medium">{s1.marketCap}</td>
                    <td className="px-5 py-3 text-right text-white font-medium">{s2.marketCap}</td>
                  </tr>

                  {/* RSI-14 */}
                  <tr>
                    <td className="px-5 py-3 text-text-secondary font-semibold">RSI (14-Day Momentum)</td>
                    <td className="px-5 py-3 text-right font-bold text-white">{s1.rsi}</td>
                    <td className="px-5 py-3 text-right font-bold text-white">{s2.rsi}</td>
                  </tr>

                  {/* Beta */}
                  <tr>
                    <td className="px-5 py-3 text-text-secondary font-semibold">20-Day Rolling Beta</td>
                    <td className="px-5 py-3 text-right text-white font-medium">{s1.beta}</td>
                    <td className="px-5 py-3 text-right text-white font-medium">{s2.beta}</td>
                  </tr>

                  {/* Tomorrow's AI Outlook */}
                  <tr className="bg-brand-black/30">
                    <td className="px-5 py-3.5 text-text-secondary font-bold">Tomorrow's AI Prediction</td>
                    <td className="px-5 py-3.5 text-right">
                      <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold ${
                        s1.upProbability >= 0.55 ? 'bg-success/20 text-success' : s1.upProbability <= 0.45 ? 'bg-danger/20 text-danger' : 'bg-brand-card text-text-secondary'
                      }`}>
                        {s1.upProbability >= 0.55 ? 'BULLISH' : s1.upProbability <= 0.45 ? 'BEARISH' : 'NEUTRAL'} ({Math.round(s1.upProbability * 100)}%)
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold ${
                        s2.upProbability >= 0.55 ? 'bg-success/20 text-success' : s2.upProbability <= 0.45 ? 'bg-danger/20 text-danger' : 'bg-brand-card text-text-secondary'
                      }`}>
                        {s2.upProbability >= 0.55 ? 'BULLISH' : s2.upProbability <= 0.45 ? 'BEARISH' : 'NEUTRAL'} ({Math.round(s2.upProbability * 100)}%)
                      </span>
                    </td>
                  </tr>

                  {/* Qualitative Synthesis */}
                  <tr>
                    <td className="px-5 py-4 text-text-secondary font-semibold align-top">Qualitative AI Thesis</td>
                    <td className="px-5 py-4 text-right text-[11px] leading-relaxed text-text-muted max-w-xs">{s1.outlook}</td>
                    <td className="px-5 py-4 text-right text-[11px] leading-relaxed text-text-muted max-w-xs">{s2.outlook}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* Regulatory Disclaimer in PDF & Web */}
        <div className="rounded-lg border border-brand-border bg-brand-card/40 p-4 text-center text-[10px] text-text-muted leading-relaxed">
          <p className="font-bold text-text-secondary uppercase tracking-widest">Mandatory Regulatory Disclaimer</p>
          <p className="mt-1">
            This is an AI-generated analysis tool for informational purposes only and does not constitute financial advice.
            Past normalized performance and machine learning probability scores are not guaranteed indicators of future outcomes.
          </p>
        </div>
      </div>
    </div>
  );
}
