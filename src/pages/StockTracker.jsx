import { useSearchParams } from 'react-router-dom';
import StockTrackerPanel from '../components/stock-tracker/StockTrackerPanel.jsx';

export default function StockTracker() {
  const [searchParams] = useSearchParams();
  const symbolFromUrl = searchParams.get('symbol') || 'TCS';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-3xl font-bold uppercase tracking-wide text-white sm:text-4xl">
          Stock Tracker
        </h1>
        <p className="mt-1 text-text-secondary">
          Real-time price tracking with AI-powered movement analysis
        </p>
      </div>

      <StockTrackerPanel symbol={symbolFromUrl} />
    </div>
  );
}
