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

app.use(cors({
  origin: true,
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
  console.error('[Server Error]', err.message);
  res.status(500).json({ message: 'Internal server error' });
});

if (process.env.NODE_ENV !== 'production' && !process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`\n  BharatInvest AI Server`);
    console.log(`  → http://localhost:${PORT}`);
    console.log(`  → Health: http://localhost:${PORT}/api/health\n`);
  });
}

export default app;
