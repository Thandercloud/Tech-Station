import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { isSupabaseConfigured, checkSupabaseHealth } from './config/supabase.js';
import { SettingsRepo } from './repositories/supabaseRepo.js';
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

// Fast-fail when Supabase is not configured on the server
const requireSupabase = (req, res, next) => {
  if (!isSupabaseConfigured()) {
    return res.status(503).json({
      success: false,
      message: 'Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_ANON_KEY) in environment variables.'
    });
  }
  next();
};

// Public Store Settings Route (safe non-sensitive defaults when DB is unavailable)
app.get('/api/settings', async (req, res) => {
  try {
    const settings = isSupabaseConfigured() ? await SettingsRepo.get() : null;
    res.json({
      success: true,
      settings: {
        storeName: settings?.storeName || 'Tech Station',
        tagline: settings?.tagline || 'Powering Your Digital World.',
        supportPhone: settings?.supportPhone || '+880 1700-123456',
        supportEmail: settings?.supportEmail || 'support@techstation.com',
        storeAddress: settings?.storeAddress || 'House 14, Road 11, Banani, Dhaka-1213, Bangladesh',
        adminWhatsapp: settings?.adminWhatsapp || '+8801700123456',
        insideDhakaShippingFee: settings?.insideDhakaShippingFee ?? 60,
        outsideDhakaShippingFee: settings?.outsideDhakaShippingFee ?? 120,
        freeShippingThreshold: settings?.freeShippingThreshold ?? 5000
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to retrieve settings.' });
  }
});

// API Routes (100% Supabase-backed)
app.use('/api/auth', authLimiter, requireSupabase, authRoutes);
app.use('/api/products', requireSupabase, productRoutes);
app.use('/api/categories', requireSupabase, categoryRoutes);
app.use('/api/orders', orderLimiter, requireSupabase, orderRoutes);
app.use('/api/admin', requireSupabase, adminRoutes);

// Health Check Endpoint
app.get('/api/health', async (req, res) => {
  const health = await checkSupabaseHealth();
  res.json({
    status: 'online',
    app: 'Tech Station API',
    backend: 'supabase',
    database: health.connected ? 'connected' : health.configured ? 'error' : 'not_configured',
    ...(health.error ? { detail: health.error } : {}),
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
            <p>Backend powered by Supabase. Run Vite dev server for frontend development.</p>
          </body>
        </html>
      `);
    }
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Global Server Error:', err);
  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || 'Internal server error occurred.'
  });
});

export { app };
export default app;

if (process.env.NODE_ENV !== 'test' && !process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log('====================================================');
    console.log(`🚀 Tech Station Server running on port ${PORT}`);
    console.log(`🌐 API Base URL: http://localhost:${PORT}/api`);
    console.log(`🗄️  Backend: Supabase (${isSupabaseConfigured() ? 'configured' : 'missing env vars'})`);
    console.log('====================================================');
  });
}
