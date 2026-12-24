import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { seedDatabase } from './seed.js';
import Product from './models/Product.js';
import Settings from './models/Settings.js';
import { generalLimiter, authLimiter, orderLimiter } from './middleware/rateLimiter.js';

import authRoutes from './routes/authRoutes.js';
import productRoutes from './routes/productRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Connect to database & Auto-seed initial catalog if fresh
const initDB = async () => {
  const connected = await connectDB();
  if (!connected) return;
  try {
    const productCount = await Product.countDocuments();
    if (productCount === 0) {
      console.log('Database empty. Auto-seeding initial Tech Station catalog...');
      await seedDatabase(false);
    }
  } catch (err) {
    console.warn('Auto-seed check notice:', err.message);
  }
};
initDB();

// Security Headers Middleware
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// General Rate Limiter for all API routes
app.use('/api', generalLimiter);

// Request logging in dev
if (process.env.NODE_ENV !== 'production') {
  app.use((req, res, next) => {
    console.log(`[${new Date().toISOString().split('T')[1].slice(0, 8)}] ${req.method} ${req.originalUrl}`);
    next();
  });
}

// Public Store Settings Route (Accessible to guests for checkout and shipping rates)
app.get('/api/settings', async (req, res) => {
  try {
    const settings = mongoose.connection.readyState === 1 ? (await Settings.findOne() || {}) : {};
    res.json({
      success: true,
      settings: {
        storeName: settings.storeName || 'Tech Station',
        tagline: settings.tagline || 'Powering Your Digital World.',
        supportPhone: settings.supportPhone || '+880 1700-123456',
        supportEmail: settings.supportEmail || 'support@techstation.com',
        storeAddress: settings.storeAddress || 'House 14, Road 11, Banani, Dhaka-1213, Bangladesh',
        adminWhatsapp: settings.adminWhatsapp || '+8801700123456',
        insideDhakaShippingFee: settings.insideDhakaShippingFee !== undefined ? settings.insideDhakaShippingFee : 60,
        outsideDhakaShippingFee: settings.outsideDhakaShippingFee !== undefined ? settings.outsideDhakaShippingFee : 120,
        freeShippingThreshold: settings.freeShippingThreshold !== undefined ? settings.freeShippingThreshold : 5000
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to retrieve settings.' });
  }
});

// Fast-fail on Vercel when MongoDB is not configured (prevents 504 timeouts)
const requireDatabase = (req, res, next) => {
  if (process.env.VERCEL && mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      message: 'Database not configured. Please connect MongoDB or migrate routes to Supabase.'
    });
  }
  next();
};

// API Routes with targeted rate limits
app.use('/api/auth', authLimiter, requireDatabase, authRoutes);
app.use('/api/products', requireDatabase, productRoutes);
app.use('/api/categories', requireDatabase, categoryRoutes);
app.use('/api/orders', orderLimiter, requireDatabase, orderRoutes);
app.use('/api/admin', requireDatabase, adminRoutes);

// Enhanced health check endpoint
app.get('/api/health', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.json({
    status: 'online',
    app: 'Tech Station API',
    database: dbConnected ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString()
  });
});

// Serve generated PDF memos
const memosPath = process.env.VERCEL
  ? path.join(os.tmpdir(), 'tech-station-memos')
  : path.join(__dirname, 'public/memos');
app.use('/memos', express.static(memosPath));

// Serve frontend build in production
const clientBuildPath = path.join(__dirname, '../client/dist');
app.use(express.static(clientBuildPath));

app.get('*', (req, res) => {
  if (req.originalUrl.startsWith('/api')) {
    return res.status(404).json({ success: false, message: 'API endpoint not found.' });
  }
  res.sendFile(path.join(clientBuildPath, 'index.html'), (err) => {
    if (err) {
      res.status(200).send(`
        <!DOCTYPE html>
        <html>
          <head><title>Tech Station Server Active</title></head>
          <body style="font-family: sans-serif; padding: 2rem; text-align: center;">
            <h1>⚡ Tech Station API Server Running</h1>
            <p>Frontend is currently running in development mode via Vite at <strong>http://localhost:3000</strong></p>
          </body>
        </html>
      `);
    }
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Global Server Error:', err);
  res.status(500).json({
    success: false,
    message: err.message || 'Internal server error occurred.'
  });
});

export { app };
export default app;

if (process.env.NODE_ENV !== 'test' && !process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`====================================================`);
    console.log(`🚀 Tech Station Server running on port ${PORT}`);
    console.log(`🌐 API Base URL: http://localhost:${PORT}/api`);
    console.log(`====================================================`);
  });
}
