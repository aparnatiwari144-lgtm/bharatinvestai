import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  TrendingDown,
  Activity,
  BarChart3,
  ArrowRight,
  Zap,
} from 'lucide-react';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import axiosClient from '../api/axiosClient.js';

const marketIndices = [
  { name: 'NIFTY 50', value: '24,832.15', change: '+0.78%', up: true },
  { name: 'SENSEX', value: '81,455.40', change: '+0.65%', up: true },
  { name: 'NIFTY BANK', value: '50,712.30', change: '-0.32%', up: false },
  { name: 'NIFTY IT', value: '38,140.75', change: '-1.24%', up: false },
];

export default function Dashboard() {
  const [topMovers, setTopMovers] = useState([]);

  useEffect(() => {
    async function loadMovers() {
      try {
        const res = await axiosClient.get('/stock/top-movers');
        setTopMovers(res);
      } catch (err) {
        console.error('Failed to load top movers', err);
      }
    }
    loadMovers();
  }, []);

  return (
    <div className="space-y-8">
      {/* Hero / Welcome */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-3xl font-bold uppercase tracking-wide text-white sm:text-4xl">
            Dashboard
          </h1>
          <p className="mt-1 text-text-secondary">
            Real-time market overview &amp; AI-powered insights
          </p>
        </div>
        <Link to="/tracker">
          <Button variant="primary">
            <Activity size={16} />
            Open Stock Tracker
            <ArrowRight size={14} />
          </Button>
        </Link>
      </div>

      {/* Market Indices */}
      <section>
        <h2 className="mb-4 flex items-center gap-2 font-heading text-lg font-semibold uppercase tracking-wider text-text-secondary">
          <BarChart3 size={18} className="text-brand-red" />
          Market Indices
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {marketIndices.map((idx) => (
            <Card key={idx.name} hover>
              <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
                {idx.name}
              </p>
              <p className="mt-1 text-xl font-bold text-white">{idx.value}</p>
              <Badge variant={idx.up ? 'success' : 'danger'} className="mt-2">
                {idx.up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                {idx.change}
              </Badge>
            </Card>
          ))}
        </div>
      </section>

      {/* Top Movers */}
      <section>
        <h2 className="mb-4 flex items-center gap-2 font-heading text-lg font-semibold uppercase tracking-wider text-text-secondary">
          <Zap size={18} className="text-brand-red" />
          Top Movers Today
        </h2>
        <Card>
          <div className="divide-y divide-brand-border">
            {topMovers.map((stock) => (
              <Link
                key={stock.symbol}
                to={`/tracker?symbol=${stock.symbol}`}
                className="flex items-center justify-between py-3 first:pt-0 last:pb-0 transition-colors hover:bg-brand-card-hover -mx-5 px-5"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-card-hover font-heading text-xs font-bold text-brand-red">
                    {stock.symbol.slice(0, 2)}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{stock.symbol}</p>
                    <p className="text-xs text-text-muted">{stock.name}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-white">{stock.price}</p>
                  <Badge variant={stock.up ? 'success' : 'danger'}>
                    {stock.up ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
                    {stock.change}
                  </Badge>
                </div>
              </Link>
            ))}
          </div>
        </Card>
      </section>

      {/* Feature highlight */}
      <Card className="border-brand-red/20 bg-gradient-to-br from-brand-card to-brand-red/[0.04]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-heading text-lg font-bold uppercase text-white">
              AI-Powered &ldquo;Why It Moved&rdquo; Engine
            </h3>
            <p className="mt-1 max-w-lg text-sm text-text-secondary">
              Our causal analysis engine explains exactly why a stock moved — with
              confidence scores and evidence from market, sector, and company signals.
            </p>
          </div>
          <Link to="/tracker">
            <Button variant="secondary">
              Try It
              <ArrowRight size={14} />
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
