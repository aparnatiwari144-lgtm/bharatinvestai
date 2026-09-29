import React from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { Link } from 'react-router-dom';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[Application ErrorBoundary]', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[60vh] items-center justify-center p-6 text-center">
          <div className="max-w-md rounded-2xl border border-brand-red/30 bg-[#111116] p-8 shadow-[0_0_35px_rgba(225,29,46,0.2)]">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-red/15 text-brand-red">
              <AlertTriangle size={28} />
            </div>
            <h2 className="font-heading text-2xl font-bold uppercase text-white tracking-wide">
              Something went wrong
            </h2>
            <p className="mt-2 text-sm text-text-secondary leading-relaxed">
              An unexpected display issue occurred in this section. Our platform safeguards prevent data loss.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-red px-5 py-2.5 text-xs font-heading font-bold uppercase tracking-wider text-white shadow-lg transition-transform hover:scale-105"
              >
                <RefreshCw size={14} />
                <span>Reload Application</span>
              </button>
              <Link
                to="/"
                onClick={() => this.setState({ hasError: false, error: null })}
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-5 py-2.5 text-xs font-heading font-bold uppercase tracking-wider text-text-secondary hover:text-white hover:bg-white/[0.04]"
              >
                <Home size={14} />
                <span>Return Home</span>
              </Link>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
