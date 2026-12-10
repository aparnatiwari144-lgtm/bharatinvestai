import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcrypt';

const { Pool } = pg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let dbClient = null;
let isPgLite = false;

const DEFAULT_INIT_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS holdings (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  symbol VARCHAR(20) NOT NULL,
  name VARCHAR(100),
  quantity NUMERIC NOT NULL,
  buy_price NUMERIC NOT NULL,
  buy_date DATE DEFAULT CURRENT_DATE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS thesis_alerts (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  symbol VARCHAR(20) NOT NULL,
  alert_type VARCHAR(50) NOT NULL,
  severity VARCHAR(20) DEFAULT 'MODERATE',
  message TEXT NOT NULL,
  action_recommendation TEXT,
  potential_loss NUMERIC DEFAULT 0,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_holdings_user ON holdings(user_id);
CREATE INDEX IF NOT EXISTS idx_holdings_symbol ON holdings(symbol);
CREATE INDEX IF NOT EXISTS idx_thesis_alerts_user ON thesis_alerts(user_id);
`;

// Initialize Database Connection
async function initializeDatabase() {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  let initSql = DEFAULT_INIT_SQL;
  try {
    const initSqlPath = path.join(__dirname, 'init.sql');
    if (fs.existsSync(initSqlPath)) {
      initSql = fs.readFileSync(initSqlPath, 'utf8');
    }
  } catch (err) {
    // Keep DEFAULT_INIT_SQL
  }

  if (databaseUrl) {
    try {
      console.log('[DB] Attempting connection to Neon PostgreSQL...');
      const pool = new Pool({
        connectionString: databaseUrl,
        ssl: { rejectUnauthorized: false },
        connectionTimeoutMillis: 10000,
      });

      // Test connection
      await pool.query('SELECT 1');
      console.log('[DB] Connected to Neon PostgreSQL successfully.');
      await pool.query(initSql);
      console.log('[DB] Neon Database initialized successfully.');

      dbClient = pool;
      isPgLite = false;
      await seedDemoData(dbClient);
      return;
    } catch (err) {
      console.warn(`[DB] Neon PostgreSQL connection failed (${err.message}). Falling back to embedded PGlite.`);
    }
  }

  // Fallback to embedded PGlite
  try {
    const { PGlite } = await import('@electric-sql/pglite');
    let pglite;

    if (process.env.VERCEL) {
      pglite = new PGlite();
      console.log('[DB] In-memory PGlite PostgreSQL initialized for Vercel serverless environment.');
    } else {
      const dataDir = path.join(__dirname, 'data');
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      pglite = new PGlite(dataDir);
      console.log('[DB] Embedded PGlite PostgreSQL initialized at:', dataDir);
    }

    await pglite.exec(initSql);
    console.log('[DB] PGlite schema initialized successfully.');

    dbClient = pglite;
    isPgLite = true;
    await seedDemoData(dbClient);
  } catch (err) {
    console.error('[DB] Critical: Failed to initialize PGlite:', err);
    throw err;
  }
}

// Seed demo user and default portfolio holdings if empty
async function seedDemoData(client) {
  try {
    const userRes = await client.query('SELECT COUNT(*) as count FROM users');
    const count = parseInt(userRes.rows[0]?.count || 0);

    if (count === 0) {
      console.log('[DB] Seeding demo investor account...');
      const passwordHash = await bcrypt.hash('password123', 10);
      const insertUser = await client.query(
        `INSERT INTO users (name, email, password_hash)
         VALUES ($1, $2, $3)
         RETURNING id`,
        ['Aarav Sharma', 'investor@bharatinvest.ai', passwordHash]
      );
      const demoUserId = insertUser.rows[0].id;

      // Seed 5 diversified Indian holdings
      const holdings = [
        { symbol: 'TCS', name: 'Tata Consultancy Services', qty: 50, price: 3850.00 },
        { symbol: 'RELIANCE', name: 'Reliance Industries', qty: 35, price: 2920.00 },
        { symbol: 'INFY', name: 'Infosys Ltd', qty: 80, price: 1740.00 },
        { symbol: 'HDFCBANK', name: 'HDFC Bank Ltd', qty: 45, price: 1610.00 },
        { symbol: 'BHARTIARTL', name: 'Bharti Airtel', qty: 65, price: 1540.00 },
      ];

      for (const h of holdings) {
        await client.query(
          `INSERT INTO holdings (user_id, symbol, name, quantity, buy_price, notes)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [demoUserId, h.symbol, h.name, h.qty, h.price, 'Core long-term investment holding']
        );
      }
      console.log(`[DB] Seeded 5 initial holdings for demo user (ID: ${demoUserId}).`);
    }
  } catch (err) {
    console.warn('[DB] Seeding note:', err.message);
  }
}

// Initialize on startup
const initPromise = initializeDatabase();

// Unified query wrapper
const pool = {
  async query(text, params) {
    await initPromise;
    if (!dbClient) {
      throw new Error('Database client not initialized');
    }
    return dbClient.query(text, params);
  },
  isPgLite: () => isPgLite,
};

export default pool;
