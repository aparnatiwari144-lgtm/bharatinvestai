import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Briefcase,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Plus,
  Trash2,
  ExternalLink,
  ShieldAlert,
  Target,
  RefreshCw,
  Sparkles,
  DollarSign,
  PieChart,
  CheckCircle,
} from 'lucide-react';
import axiosClient from '../api/axiosClient.js';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';

const POPULAR_SYMBOLS = ['TCS', 'RELIANCE', 'INFY', 'HDFCBANK', 'ICICIBANK', 'SBIN', 'ITC', 'BHARTIARTL', 'TATAMOTORS', 'LT'];

export default function Portfolio() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form state
  const [symbol, setSymbol] = useState('TCS');
  const [quantity, setQuantity] = useState('');
  const [buyPrice, setBuyPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const loadPortfolio = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await axiosClient.get('/portfolio');
      setData(res);
    } catch (err) {
      console.error('Error fetching portfolio:', err);
      setError('Unable to fetch portfolio data. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPortfolio();
  }, []);

  const handleAddHolding = async (e) => {
    e.preventDefault();
    if (!symbol || !quantity || !buyPrice) {
      setFormError('Please fill in all required fields.');
      return;
    }
    try {
      setSubmitting(true);
      setFormError('');
      await axiosClient.post('/portfolio/holdings', {
        symbol: symbol.toUpperCase().trim(),
        quantity: parseFloat(quantity),
        buy_price: parseFloat(buyPrice),
        notes,
      });
      setModalOpen(false);
      setQuantity('');
      setBuyPrice('');
      setNotes('');
      await loadPortfolio();
    } catch (err) {
      setFormError(err.response?.data?.error || 'Failed to add holding.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteHolding = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Remove this holding from your portfolio?')) return;
    try {
      await axiosClient.delete(`/portfolio/holdings/${id}`);
      await loadPortfolio();
    } catch (err) {
      alert('Failed to remove holding.');
    }
  };

  const summary = data?.summary || {
    totalInvested: 0,
    totalCurrentValue: 0,
    totalPnl: 0,
    totalPnlPercent: 0,
    totalDayChangeInr: 0,
    totalDayChangePercent: 0,
    bullScenarioImpactInr: 0,
    bearScenarioImpactInr: 0,
  };

  const holdings = data?.holdings || [];
  const alerts = data?.thesisAlerts || [];

  const isPnlPositive = summary.totalPnl >= 0;
  const isDayPositive = summary.totalDayChangeInr >= 0;

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-heading text-3xl font-bold uppercase tracking-wide text-white sm:text-4xl">
              Portfolio
            </h1>
            <span className="rounded-full bg-brand-red/10 border border-brand-red/30 px-2.5 py-0.5 text-xs font-bold text-brand-red">
              Live ₹ Impact
            </span>
          </div>
          <p className="mt-1 text-sm text-text-secondary">
            Personalized holdings tracker with real-time monetary impact calculations & Thesis Health Alerts
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadPortfolio}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-brand-border bg-brand-card px-3.5 py-2 text-xs font-semibold text-text-secondary transition-colors hover:bg-brand-card-hover hover:text-white"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-red px-4 py-2 text-xs font-bold uppercase tracking-wider text-white shadow-[0_0_12px_rgba(227,30,36,0.3)] transition-all hover:bg-brand-red-dark"
          >
            <Plus size={15} />
            <span>Add Holding</span>
          </button>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Value */}
        <Card className="border-brand-border bg-brand-card p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">Total Portfolio Value</p>
          <p className="mt-1 text-2xl font-black text-white">
            ₹{summary.totalCurrentValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </p>
          <div className={`mt-2 inline-flex items-center gap-1 text-xs font-bold ${isDayPositive ? 'text-success' : 'text-danger'}`}>
            {isDayPositive ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
            <span>
              {isDayPositive ? '+' : ''}₹{Math.abs(summary.totalDayChangeInr).toLocaleString('en-IN')} ({summary.totalDayChangePercent >= 0 ? '+' : ''}{summary.totalDayChangePercent.toFixed(2)}%) Today
            </span>
          </div>
        </Card>

        {/* Total Invested */}
        <Card className="border-brand-border bg-brand-card p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">Total Invested Capital</p>
          <p className="mt-1 text-2xl font-black text-white">
            ₹{summary.totalInvested.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </p>
          <p className="mt-2 text-xs text-text-muted">
            Across {holdings.length} active holdings
          </p>
        </Card>

        {/* Total Return P&L */}
        <Card className={`border p-5 ${isPnlPositive ? 'border-success/20 bg-success/5' : 'border-danger/20 bg-danger/5'}`}>
          <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">Total Unrealized Return</p>
          <p className={`mt-1 text-2xl font-black ${isPnlPositive ? 'text-success' : 'text-danger'}`}>
            {isPnlPositive ? '+' : ''}₹{summary.totalPnl.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </p>
          <div className="mt-2 flex items-center gap-1 text-xs font-bold">
            <span className={`rounded px-1.5 py-0.5 text-[10px] ${isPnlPositive ? 'bg-success/20 text-success' : 'bg-danger/20 text-danger'}`}>
              {isPnlPositive ? '+' : ''}{summary.totalPnlPercent.toFixed(2)}% Overall
            </span>
          </div>
        </Card>

        {/* Projected Tomorrow Scenario Impact */}
        <Card className="border-brand-border bg-gradient-to-br from-brand-card to-brand-red/[0.05] p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">Tomorrow's Scenario Range</p>
          <div className="mt-1.5 flex items-center justify-between text-xs">
            <span className="text-text-secondary">Bull Scenario (+2.5%):</span>
            <span className="font-bold text-success">+₹{summary.bullScenarioImpactInr?.toLocaleString('en-IN')}</span>
          </div>
          <div className="mt-1 flex items-center justify-between text-xs">
            <span className="text-text-secondary">Bear Risk (-2.5%):</span>
            <span className="font-bold text-danger">₹{summary.bearScenarioImpactInr?.toLocaleString('en-IN')}</span>
          </div>
          <p className="mt-2 text-[10px] text-text-muted uppercase tracking-wider">Estimated next-session band</p>
        </Card>
      </div>

      {/* Thesis Health Alerts Section */}
      {alerts.length > 0 && (
        <div className="rounded-xl border border-danger/30 bg-danger/5 p-4 sm:p-5">
          <div className="flex items-center gap-2 text-danger">
            <ShieldAlert size={20} />
            <h2 className="text-sm font-bold uppercase tracking-wider">
              Thesis Health Alerts ({alerts.length})
            </h2>
            <span className="rounded bg-danger/20 px-2 py-0.5 text-[10px] font-bold text-danger uppercase">
              Proactive Warning
            </span>
          </div>
          <p className="mt-1 text-xs text-text-muted">
            The AI engine detected technical deterioration or bearish signals on stocks currently in your portfolio.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className="rounded-lg border border-danger/20 bg-brand-card p-4 transition-colors hover:border-danger/40"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white text-base">{alert.symbol}</span>
                    <Badge variant="danger">{alert.type === 'BEARISH_SIGNAL' ? 'Bearish Signal' : 'Drawdown Warning'}</Badge>
                  </div>
                  <span className="text-[10px] font-semibold text-danger">
                    Risk: ₹{Math.abs(alert.potentialImpact).toLocaleString('en-IN')}
                  </span>
                </div>

                <p className="mt-2 text-xs text-text-secondary leading-relaxed">
                  {alert.message}
                </p>

                <div className="mt-3 flex items-center justify-between border-t border-brand-border pt-2.5">
                  <p className="text-[11px] font-medium text-amber-400/90">
                    Action: {alert.actionRecommendation}
                  </p>
                  <button
                    onClick={() => navigate(`/tracker?symbol=${alert.symbol}`)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-brand-red hover:underline"
                  >
                    <span>Analyze</span>
                    <ExternalLink size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Holdings Table */}
      <Card className="overflow-hidden border-brand-border bg-brand-card p-0">
        <div className="border-b border-brand-border bg-brand-black/40 px-5 py-4">
          <h2 className="font-heading text-lg font-bold uppercase tracking-wider text-white">
            Current Holdings ({holdings.length})
          </h2>
        </div>

        {loading && holdings.length === 0 ? (
          <div className="p-8 text-center text-sm text-text-muted">Loading your holdings...</div>
        ) : holdings.length === 0 ? (
          <div className="p-12 text-center">
            <Briefcase size={36} className="mx-auto text-text-muted mb-3" />
            <p className="text-base font-semibold text-white">No stock holdings yet</p>
            <p className="mt-1 text-xs text-text-muted">
              Add your actual stock holdings above to enable personalized ₹ impact tracking and Thesis Health Alerts.
            </p>
            <button
              onClick={() => setModalOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-brand-red px-4 py-2 text-xs font-bold text-white"
            >
              <Plus size={14} /> Add First Holding
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-brand-border bg-brand-black/20 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                <tr>
                  <th className="px-5 py-3.5">Asset</th>
                  <th className="px-4 py-3.5 text-right">Qty</th>
                  <th className="px-4 py-3.5 text-right">Avg Buy Price</th>
                  <th className="px-4 py-3.5 text-right">Live Price</th>
                  <th className="px-4 py-3.5 text-right">Holding Value</th>
                  <th className="px-4 py-3.5 text-right">Day Change (₹)</th>
                  <th className="px-4 py-3.5 text-right">Overall P&L</th>
                  <th className="px-4 py-3.5 text-center">AI Signal</th>
                  <th className="px-5 py-3.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {holdings.map((h) => {
                  const isDayUp = h.dayChangeInr >= 0;
                  const isPnlUp = h.pnl >= 0;
                  return (
                    <tr
                      key={h.id}
                      onClick={() => navigate(`/tracker?symbol=${h.symbol}`)}
                      className="cursor-pointer transition-colors hover:bg-brand-card-hover"
                    >
                      {/* Asset */}
                      <td className="px-5 py-4">
                        <div className="font-bold text-white text-sm">{h.symbol}</div>
                        <div className="text-[11px] text-text-muted line-clamp-1">{h.name}</div>
                      </td>

                      {/* Qty */}
                      <td className="px-4 py-4 text-right font-medium text-white">{h.quantity}</td>

                      {/* Buy Price */}
                      <td className="px-4 py-4 text-right text-text-secondary">₹{h.buyPrice?.toLocaleString('en-IN')}</td>

                      {/* Live Price */}
                      <td className="px-4 py-4 text-right font-bold text-white">₹{h.currentPrice?.toLocaleString('en-IN')}</td>

                      {/* Holding Value */}
                      <td className="px-4 py-4 text-right font-black text-white">₹{h.currentValue?.toLocaleString('en-IN')}</td>

                      {/* Day Change */}
                      <td className={`px-4 py-4 text-right font-bold ${isDayUp ? 'text-success' : 'text-danger'}`}>
                        {isDayUp ? '+' : ''}₹{h.dayChangeInr?.toLocaleString('en-IN')}
                        <span className="block text-[10px] font-medium">({isDayUp ? '+' : ''}{h.dayChangePercent?.toFixed(2)}%)</span>
                      </td>

                      {/* Overall P&L */}
                      <td className={`px-4 py-4 text-right font-bold ${isPnlUp ? 'text-success' : 'text-danger'}`}>
                        {isPnlUp ? '+' : ''}₹{h.pnl?.toLocaleString('en-IN')}
                        <span className="block text-[10px] font-medium">({isPnlUp ? '+' : ''}{h.pnlPercent?.toFixed(2)}%)</span>
                      </td>

                      {/* AI Signal */}
                      <td className="px-4 py-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            h.aiOutlook === 'BULLISH'
                              ? 'bg-success/15 text-success'
                              : h.aiOutlook === 'BEARISH'
                              ? 'bg-danger/15 text-danger'
                              : 'bg-brand-card-hover text-text-secondary'
                          }`}
                        >
                          {h.aiOutlook === 'BULLISH' && <TrendingUp size={11} />}
                          {h.aiOutlook === 'BEARISH' && <TrendingDown size={11} />}
                          <span>{h.aiOutlook}</span>
                        </span>
                        <span className="block text-[9px] text-text-muted mt-0.5">
                          {Math.round(h.upProbability * 100)}% P(Up)
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/tracker?symbol=${h.symbol}`);
                            }}
                            className="rounded p-1.5 text-text-muted hover:bg-brand-card hover:text-white"
                            title="View Analysis"
                          >
                            <ExternalLink size={14} />
                          </button>
                          <button
                            onClick={(e) => handleDeleteHolding(h.id, e)}
                            className="rounded p-1.5 text-text-muted hover:bg-danger/10 hover:text-danger"
                            title="Remove Holding"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add Holding Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md rounded-2xl border border-brand-border bg-brand-card p-6 shadow-2xl">
            <h3 className="font-heading text-xl font-bold uppercase text-white">Add Stock Holding</h3>
            <p className="mt-1 text-xs text-text-muted">
              Add your actual equity position to enable live ₹ impact calculations and Thesis Health monitoring.
            </p>

            {formError && (
              <div className="mt-3 rounded-lg border border-danger/30 bg-danger/10 p-2.5 text-xs text-danger">
                {formError}
              </div>
            )}

            <form onSubmit={handleAddHolding} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-text-muted">
                  Stock Symbol (NSE)
                </label>
                <div className="mt-1 flex gap-2">
                  <input
                    type="text"
                    value={symbol}
                    onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                    placeholder="e.g. TCS, RELIANCE, INFY"
                    required
                    className="w-full rounded-lg border border-brand-border bg-brand-black px-3 py-2 text-sm text-white placeholder:text-text-muted focus:border-brand-red focus:outline-none"
                  />
                </div>
                {/* Popular Pills */}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {POPULAR_SYMBOLS.slice(0, 6).map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => setSymbol(sym)}
                      className={`rounded px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                        symbol === sym ? 'bg-brand-red text-white' : 'bg-brand-black border border-brand-border text-text-muted hover:text-white'
                      }`}
                    >
                      {sym}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-text-muted">
                    Quantity (Shares)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="e.g. 50"
                    required
                    className="mt-1 w-full rounded-lg border border-brand-border bg-brand-black px-3 py-2 text-sm text-white placeholder:text-text-muted focus:border-brand-red focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-text-muted">
                    Buy Price (₹)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={buyPrice}
                    onChange={(e) => setBuyPrice(e.target.value)}
                    placeholder="e.g. 3850.00"
                    required
                    className="mt-1 w-full rounded-lg border border-brand-border bg-brand-black px-3 py-2 text-sm text-white placeholder:text-text-muted focus:border-brand-red focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-text-muted">
                  Thesis / Investment Notes (Optional)
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Core compounder held for multi-year cloud digital transformation cycle"
                  rows={2}
                  className="mt-1 w-full rounded-lg border border-brand-border bg-brand-black px-3 py-2 text-sm text-white placeholder:text-text-muted focus:border-brand-red focus:outline-none"
                />
              </div>

              <div className="mt-5 flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-brand-border px-4 py-2 text-xs font-semibold text-text-secondary hover:bg-brand-card-hover"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-brand-red px-5 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-brand-red-dark disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Add to Portfolio'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Regulatory Disclaimer */}
      <div className="rounded-lg border border-brand-border bg-brand-card/40 p-4 text-center text-xs text-text-muted">
        <p className="font-semibold text-text-secondary uppercase tracking-wider text-[10px]">Regulatory Notice</p>
        <p className="mt-1">
          This is an AI-generated analysis tool for informational purposes only and does not constitute financial advice.
          Calculations are estimates based on market data feeds.
        </p>
      </div>
    </div>
  );
}
