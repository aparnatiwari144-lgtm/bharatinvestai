import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BarChart3,
  TrendingUp,
  Briefcase,
  Brain,
  Star,
  Search,
  Menu,
  X,
  GitCompare,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import UserMenu from './UserMenu.jsx';
import MarketTicker from './MarketTicker.jsx';
import ThemeSwitcher from './ThemeSwitcher.jsx';

const navLinks = [
  { to: '/dashboard', label: 'Dashboard', icon: BarChart3 },
  { to: '/tracker', label: 'Stock Tracker', icon: TrendingUp },
  { to: '/compare', label: 'Compare', icon: GitCompare },
  { to: '/portfolio', label: 'Portfolio', icon: Briefcase },
  { to: '/insights', label: 'AI Insights', icon: Brain },
  { to: '/watchlist', label: 'Watchlist', icon: Star },
];

export default function Navbar() {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => {
      const scrollPos = window.scrollY || document.documentElement.scrollTop || 0;
      setIsScrolled(scrollPos > 20);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  function handleSearchSubmit(e) {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/tracker?symbol=${searchQuery.trim().toUpperCase()}`);
      setSearchQuery('');
    }
  }

  return (
    <header className="sticky top-0 z-50 w-full transition-all duration-300">
      {/* Main Navbar */}
      <nav
        className={`border-b transition-all duration-300 ${
          isScrolled
            ? 'border-brand-primary/40 bg-[var(--header-bg)] backdrop-blur-2xl shadow-[0_10px_30px_-10px_var(--primary-glow)]'
            : 'border-brand-border bg-[var(--header-bg)] backdrop-blur-xl'
        }`}
      >
        <div
          className={`mx-auto flex max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8 transition-all duration-300 ${
            isScrolled ? 'h-14' : 'h-16'
          }`}
        >
          {/* Logo */}
          <NavLink to="/" className="flex shrink-0 items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-red font-heading text-lg font-bold text-white shadow-[0_0_16px_var(--primary-glow)] transition-transform duration-300 group-hover:scale-105">
              B
            </div>
            <div className="flex flex-col leading-none">
              <span className="font-heading text-base font-bold uppercase tracking-wide text-text-primary group-hover:text-brand-red transition-colors">
                BHARATINVEST
              </span>
              <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-brand-red flex items-center gap-1">
                <span>AI PLATFORM</span>
                <span className="h-1 w-1 rounded-full bg-brand-red animate-ping" />
              </span>
            </div>
          </NavLink>

          {/* Search Bar — center */}
          <form
            onSubmit={handleSearchSubmit}
            className="hidden flex-1 justify-center md:flex"
          >
            <div className="relative w-full max-w-md">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted transition-colors group-focus-within:text-brand-red"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search NSE/BSE stocks, funds & insights..."
                className="w-full rounded-xl border border-brand-border bg-[var(--input-bg)] py-1.5 pl-10 pr-4 text-xs font-medium text-text-primary placeholder:text-text-muted transition-all duration-200 focus:border-brand-border-hover focus:bg-brand-card focus:outline-none focus:ring-1 focus:ring-brand-border-hover focus:shadow-[0_0_15px_var(--primary-glow)]"
              />
            </div>
          </form>

          {/* Nav Links — desktop with sliding red underline */}
          <div className="hidden items-center gap-1 lg:flex relative">
            {navLinks.map(({ to, label, icon: Icon }) => {
              const isActive = location.pathname === to;
              return (
                <NavLink
                  key={to}
                  to={to}
                  className={`relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-heading font-semibold uppercase tracking-wider transition-all duration-200 hover:text-text-primary ${
                    isActive ? 'text-text-primary' : 'text-text-secondary'
                  }`}
                >
                  <Icon size={14} strokeWidth={2} />
                  <span>{label}</span>

                  {/* Active sliding indicator */}
                  {isActive && (
                    <motion.div
                      layoutId="navbar-active-underline"
                      className="absolute bottom-0 left-2 right-2 h-[2px] rounded-full bg-brand-red shadow-[0_0_12px_var(--primary-glow)]"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    />
                  )}
                </NavLink>
              );
            })}
          </div>

          {/* Right section — Theme Switcher & Auth */}
          <div className="ml-auto flex items-center gap-3 lg:ml-0">
            {/* Theme Switcher */}
            <ThemeSwitcher />

            {user ? (
              <UserMenu />
            ) : (
              <Link
                to="/login"
                className="relative inline-flex items-center gap-2 rounded-xl border border-brand-red/70 bg-brand-red/10 px-4 py-1.5 text-xs font-heading font-bold uppercase tracking-wider text-white transition-all duration-200 hover:bg-brand-red hover:shadow-[0_0_20px_var(--primary-glow)]"
              >
                <span>Login / Sign In</span>
              </Link>
            )}

            {/* Mobile menu toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="rounded-lg p-2 text-text-secondary hover:bg-brand-border/30 hover:text-text-primary lg:hidden"
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile menu dropdown */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="border-t border-brand-border px-4 py-3 lg:hidden bg-[var(--header-bg)] backdrop-blur-xl overflow-hidden"
            >
              {/* Mobile search */}
              <form onSubmit={handleSearchSubmit} className="mb-3 md:hidden">
                <div className="relative">
                  <Search
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search stocks..."
                    className="w-full rounded-lg border border-brand-border bg-[var(--input-bg)] py-2 pl-9 pr-4 text-xs text-text-primary placeholder:text-text-muted focus:border-brand-border-hover focus:outline-none"
                  />
                </div>
              </form>

              {/* Mobile nav links */}
              <div className="flex flex-col gap-1">
                {navLinks.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-heading font-semibold uppercase tracking-wider transition-all ${
                        isActive
                          ? 'bg-brand-red/15 text-brand-red border border-brand-red/30'
                          : 'text-text-secondary hover:bg-brand-border/30 hover:text-text-primary'
                      }`
                    }
                  >
                    <Icon size={16} strokeWidth={2} />
                    {label}
                  </NavLink>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {/* Market Ticker Strip */}
      <MarketTicker />
    </header>
  );
}
