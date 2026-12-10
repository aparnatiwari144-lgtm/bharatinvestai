import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load root .env first, then server/.env as fallback
dotenv.config();
dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });
import express from 'express';
import cors from 'cors';
import stockRoutes from './routes/stock.js';
import predictionRoutes from './routes/prediction.js';
import authRoutes from './routes/auth.js';
import portfolioRoutes from './routes/portfolio.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.set('trust proxy', 1);

const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

if (process.env.NODE_ENV !== 'production') {
  allowedOrigins.push('http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173');
} else if (allowedOrigins.length === 0) {
  console.warn('[CORS Warning] FRONTEND_URL is not set in production; set it to lock down CORS origins.');
}

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin.replace(/\/+$/, ''))) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));

app.use(express.json());

// Health check
app.get(['/api/health', '/health'], (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Routes — support both /api/* and /* for maximum serverless routing compatibility
app.use(['/api/auth', '/auth'], authRoutes);
app.use(['/api/stock', '/stock'], stockRoutes);
app.use(['/api/stock-prediction', '/stock-prediction'], predictionRoutes);
app.use(['/api/portfolio', '/portfolio'], portfolioRoutes);

// Global error handler
app.use((err, req, res, next) => {
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ message: 'Origin not allowed by CORS policy' });
  }
  console.error('[Server Error]', err.message);
  res.status(500).json({ message: 'Internal server error' });
});

if (!process.env.VERCEL) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n  BharatInvest AI Server`);
    console.log(`  → http://0.0.0.0:${PORT}`);
    console.log(`  → Health: http://0.0.0.0:${PORT}/api/health\n`);
  });
}

export default app;
