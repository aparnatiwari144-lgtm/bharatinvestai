import { useState, useEffect, useRef, useMemo } from 'react';
import { Search, TrendingUp, X } from 'lucide-react';
import axiosClient from '../../api/axiosClient.js';

export default function StockSearchBar({ currentSymbol, onSelect }) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [results, setResults] = useState([]);
  const wrapperRef = useRef(null);

  useEffect(() => {
    async function doSearch() {
      try {
        // Debounce simple fetch
        const res = await axiosClient.get(`/stock/search?q=${query}`);
        setResults(res);
      } catch (err) {
        console.error('Search failed', err);
      }
    }
    const timer = setTimeout(doSearch, 150);
    return () => clearTimeout(timer);
  }, [query]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function handleSelect(symbol) {
    onSelect(symbol);
    setQuery('');
    setIsOpen(false);
  }

  return (
    <div ref={wrapperRef} className="relative w-full max-w-md">
      {/* Search Input */}
      <div className="flex items-center gap-2 rounded-lg border border-brand-border bg-brand-card px-3 py-2 transition-colors focus-within:border-brand-red/50 focus-within:shadow-[0_0_12px_rgba(227,30,36,0.1)]">
        <Search size={16} className="shrink-0 text-text-muted" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder="Search stocks... (e.g. TCS, Reliance)"
          className="w-full bg-transparent text-sm text-white placeholder-text-muted outline-none"
        />
        {query && (
          <button
            onClick={() => { setQuery(''); setIsOpen(false); }}
            className="shrink-0 text-text-muted transition-colors hover:text-white"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Current selection indicator */}
      {currentSymbol && !isOpen && (
        <div className="mt-1.5 flex items-center gap-1.5 text-xs text-text-muted">
          <TrendingUp size={12} className="text-brand-red" />
          <span>
            Tracking: <span className="font-semibold text-white">{currentSymbol}</span>
          </span>
        </div>
      )}

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute top-full z-50 mt-1.5 w-full overflow-hidden rounded-lg border border-brand-border bg-brand-card shadow-xl shadow-black/40">
          <div className="max-h-64 overflow-y-auto">
            {results.length === 0 ? (
              <div className="px-4 py-3 text-center text-sm text-text-muted">
                No stocks found for &ldquo;{query}&rdquo;
              </div>
            ) : (
              <>
                <div className="sticky top-0 bg-brand-card px-3 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-text-muted">
                  {query.trim() ? 'Results' : 'Popular Stocks'}
                </div>
                {results.map((stock) => (
                  <button
                    key={stock.symbol}
                    onClick={() => handleSelect(stock.symbol)}
                    className={`flex w-full items-center justify-between px-3 py-2.5 text-left transition-colors hover:bg-brand-card-hover ${
                      stock.symbol === currentSymbol ? 'bg-brand-red/5' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-brand-card-hover font-heading text-[10px] font-bold text-brand-red">
                        {stock.symbol.slice(0, 3)}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {stock.symbol}
                        </p>
                        <p className="text-xs text-text-muted flex items-center gap-2">
                          {stock.name} <span className="text-[10px] rounded bg-brand-border px-1.5 py-0.5 text-text-muted">{stock.sector}</span>
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
