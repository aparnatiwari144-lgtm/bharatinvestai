import { Star, Clock } from 'lucide-react';
import Card from '../components/ui/Card.jsx';

export default function Watchlist() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-3xl font-bold uppercase tracking-wide text-white sm:text-4xl">
          Watchlist
        </h1>
        <p className="mt-1 text-text-secondary">
          Save and monitor your favorite stocks
        </p>
      </div>

      <Card className="border-brand-red/20 bg-gradient-to-br from-brand-card to-brand-red/[0.04]">
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="mb-4 rounded-2xl bg-brand-red/10 p-4">
            <Star size={32} className="text-brand-red" />
          </div>
          <h2 className="font-heading text-xl font-bold uppercase text-white">
            Watchlist — Coming Soon
          </h2>
          <p className="mt-2 max-w-md text-sm text-text-secondary">
            Create custom watchlists, set price alerts, and get AI notifications
            when your tracked stocks make significant moves.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-brand-card px-4 py-2 text-xs font-medium text-text-muted">
            <Clock size={12} />
            Under Development
          </div>
        </div>
      </Card>
    </div>
  );
}
