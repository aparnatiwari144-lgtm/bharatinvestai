import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import pool from '../db/pool.js';
import authMiddleware from '../middleware/authMiddleware.js';

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 15 : 100,
  message: { message: 'Too many attempts, please try again later' }
});

const JWT_SECRET = process.env.JWT_SECRET || 'bharatinvest_jwt_fallback_secret_key_2026';
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  console.warn('[Security Warning] JWT_SECRET is not set in production. Configure a strong JWT_SECRET environment variable.');
}

const generateToken = (userId) => {
  return jwt.sign({ userId }, JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
};

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /signup
router.post('/signup', authLimiter, async (req, res) => {
  try {
    const userName = (req.body.name || req.body.fullName || '').trim();
    const userEmail = (req.body.email || '').trim().toLowerCase();
    const { password, confirmPassword } = req.body;

    if (!userName) {
      return res.status(400).json({ message: 'Full name is required' });
    }

    if (!userEmail) {
      return res.status(400).json({ message: 'Email address is required' });
    }

    if (!emailRegex.test(userEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address (e.g. user@example.com)' });
    }

    if (!password) {
      return res.status(400).json({ message: 'Password is required' });
    }

    if (password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters long' });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match' });
    }

    // Check if user already exists
    const existing = await pool.query('SELECT id FROM users WHERE LOWER(email) = $1', [userEmail]);
    if (existing.rows && existing.rows.length > 0) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email, created_at',
      [userName, userEmail, passwordHash]
    );

    const user = result.rows[0];
    const token = generateToken(user.id);

    res.status(201).json({ token, user });
  } catch (err) {
    if (err.code === '23505' || err.message?.includes('duplicate') || err.message?.includes('unique')) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }
    console.error('[Signup Error]', err.message || err);
    res.status(500).json({ message: 'An unexpected server error occurred. Please try again.' });
  }
});

// POST /login
router.post('/login', authLimiter, async (req, res) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    const { password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }
    
    const result = await pool.query('SELECT * FROM users WHERE LOWER(email) = $1', [email]);
    const userRecord = result.rows[0];
    
    if (!userRecord) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    
    const isValid = await bcrypt.compare(password, userRecord.password_hash);
    if (!isValid) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    
    const token = generateToken(userRecord.id);
    const user = {
      id: userRecord.id,
      name: userRecord.name,
      email: userRecord.email,
      created_at: userRecord.created_at
    };
    
    res.json({ token, user });
  } catch (err) {
    console.error('[Login Error]', err.message || err);
    res.status(500).json({ message: 'An unexpected server error occurred during login. Please try again.' });
  }
});

// POST /logout
router.post('/logout', (req, res) => {
  // JWT is stateless — actual token invalidation happens client-side by removing the stored token. For production, consider a short-lived access token + refresh token pattern with server-side token blacklisting.
  res.json({ message: 'Logged out successfully' });
});

// GET /me
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, email, created_at FROM users WHERE id = $1',
      [req.user.userId]
    );
    
    const user = result.rows[0];
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({ user });
  } catch (err) {
    console.error('[Get Me Error]', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// PUT /profile
router.put('/profile', authMiddleware, async (req, res) => {
  try {
    const { name, email } = req.body;
    
    if (!name || !email) {
      return res.status(400).json({ message: 'Name and email are required' });
    }
    
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: 'Invalid email format' });
    }
    
    const result = await pool.query(
      'UPDATE users SET name = $1, email = $2 WHERE id = $3 RETURNING id, name, email, created_at',
      [name, email, req.user.userId]
    );
    
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({ user: result.rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ message: 'Email already registered' });
    }
    console.error('[Profile Update Error]', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// PUT /password
router.put('/password', authMiddleware, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required' });
    }
    
    const result = await pool.query('SELECT password_hash FROM users WHERE id = $1', [req.user.userId]);
    const userRecord = result.rows[0];
    
    if (!userRecord) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const isValid = await bcrypt.compare(currentPassword, userRecord.password_hash);
    if (!isValid) {
      return res.status(401).json({ message: 'Current password is incorrect' });
    }
    
    if (newPassword.length < 8) {
      return res.status(400).json({ message: 'New password must be at least 8 characters long' });
    }
    
    const newPasswordHash = await bcrypt.hash(newPassword, 10);
    
    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newPasswordHash, req.user.userId]);
    
    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    console.error('[Password Update Error]', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

export default router;
