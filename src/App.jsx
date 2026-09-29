import { Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Navbar from './components/layout/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import HomeRouter from './components/HomeRouter.jsx';
import Dashboard from './pages/Dashboard.jsx';
import StockTracker from './pages/StockTracker.jsx';
import Compare from './pages/Compare.jsx';
import Portfolio from './pages/Portfolio.jsx';
import Watchlist from './pages/Watchlist.jsx';
import AIInsights from './pages/AIInsights.jsx';
import Profile from './pages/Profile.jsx';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import About from './pages/About.jsx';

import SmoothScrollProvider from './components/animations/SmoothScrollProvider.jsx';
import CustomCursor from './components/animations/CustomCursor.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import StockBackdrop from './components/background/StockBackdrop.jsx';

function App() {
  const location = useLocation();
  const isLanding = location.pathname === '/' || location.pathname === '/index.html';

  return (
    <SmoothScrollProvider>
      {/* Layer 0: Fixed Theme Base Color + Drifting Ambient Aurora Glow Blobs */}
      <div
        className="fixed inset-0 pointer-events-none -z-30 overflow-hidden bg-[var(--bg)] transition-colors duration-500"
        aria-hidden="true"
      >
        <div
          className="absolute -top-[15%] -left-[10%] w-[65vw] h-[65vw] max-w-[850px] max-h-[850px] rounded-full bg-[var(--primary)]/15 blur-[130px] animate-pulse"
          style={{ animationDuration: '9s' }}
        />
        <div
          className="absolute top-[35%] -right-[15%] w-[60vw] h-[60vw] max-w-[800px] max-h-[800px] rounded-full bg-[var(--accent)]/12 blur-[140px] animate-pulse"
          style={{ animationDuration: '11s' }}
        />
        <div
          className="absolute -bottom-[20%] left-[25%] w-[55vw] h-[55vw] max-w-[750px] max-h-[750px] rounded-full bg-[var(--primary)]/10 blur-[130px] animate-pulse"
          style={{ animationDuration: '13s' }}
        />
      </div>

      {/* Layer 1: Fixed Stock Backdrop Canvas */}
      <ErrorBoundary>
        <StockBackdrop />
      </ErrorBoundary>

      {/* Layer 2: Subtle Foreground Vignette for high-contrast text readability */}
      <div
        className="fixed inset-0 pointer-events-none -z-10 bg-radial from-transparent via-[var(--bg)]/25 to-[var(--bg)]/75"
        aria-hidden="true"
      />

      {/* 3D Custom Magnetic Trailing Cursor */}
      <CustomCursor />

      {/* Layer 3: Foreground Content Shell */}
      <div className="relative z-10 min-h-screen bg-transparent font-body text-text-primary flex flex-col justify-between selection:bg-brand-red selection:text-white">
        <div>
          {/* Enhanced Glass Navbar & Live Ticker */}
          <Navbar />

          {/* Main Content Area with Route-Aware Full-Bleed Support */}
          <main className={isLanding ? 'w-full' : 'mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8'}>
            <ErrorBoundary>
              <AnimatePresence mode="wait">
                <motion.div
                  key={location.pathname}
                  initial={{ opacity: 0, scale: 0.985, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, scale: 1.01, filter: 'blur(2px)' }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                >
                  <Routes location={location}>
                    {/* Public routes */}
                    <Route path="/" element={<HomeRouter />} />
                    <Route path="/index.html" element={<Navigate to="/" replace />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/signup" element={<Signup />} />
                    <Route path="/about" element={<About />} />
                    <Route path="/tracker" element={<StockTracker />} />
                    <Route path="/compare" element={<Compare />} />

                    {/* Protected routes */}
                    <Route element={<ProtectedRoute />}>
                      <Route path="/dashboard" element={<Dashboard />} />
                      <Route path="/portfolio" element={<Portfolio />} />
                      <Route path="/watchlist" element={<Watchlist />} />
                      <Route path="/insights" element={<AIInsights />} />
                      <Route path="/profile" element={<Profile />} />
                    </Route>

                    {/* Catch-all route to home */}
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </motion.div>
              </AnimatePresence>
            </ErrorBoundary>
          </main>
        </div>

        {/* Global Regulatory Footer */}
        <footer className="border-t border-brand-border bg-[var(--footer-bg)] backdrop-blur-md py-8 text-center text-xs text-text-muted mt-16 transition-colors duration-300">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
              <div className="flex items-center gap-2">
                <span className="font-heading font-extrabold uppercase text-text-primary tracking-widest text-sm">
                  BHARATINVEST AI
                </span>
                <span className="text-[10px] text-brand-red font-semibold uppercase tracking-wider bg-brand-red/10 border border-brand-red/30 px-2 py-0.5 rounded-full">
                  INSTITUTIONAL
                </span>
              </div>
              <p className="max-w-2xl text-[11px] leading-relaxed text-text-muted/80">
                DISCLAIMER: BharatInvest AI provides algorithmic and causal data intelligence for educational and informational purposes only. It is not SEBI-registered investment advice. Stock market trading entails substantial risk of capital loss.
              </p>
              <p className="text-[11px] font-mono-numbers text-text-muted">
                © {new Date().getFullYear()} BharatInvest AI
              </p>
            </div>
          </div>
        </footer>
      </div>
    </SmoothScrollProvider>
  );
}

export default App;
