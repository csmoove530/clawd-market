import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { CONFIG } from './config.js';

// Import routes
import x402SkillsRouter from './routes/x402-skills.js';
import searchRouter from './routes/search.js';
import catalogRouter from './routes/catalog.js';
import reviewsRouter from './routes/reviews.js';
import authRouter from './routes/auth.js';
import githubSkillsRouter from './routes/github-skills.js';
import developersRouter from './routes/developers.js';

const app = new Hono();

// Middleware
app.use('*', logger());
app.use(
  '*',
  cors({
    origin: CONFIG.corsOrigins,
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    allowHeaders: ['Content-Type', 'Authorization', 'X-Payment-Proof'],
    credentials: true, // Allow cookies for session management
  })
);

// Health check
app.get('/health', (c) => {
  return c.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API routes
app.route('/api/v1/auth', authRouter);
app.route('/api/v1/x402', x402SkillsRouter);
app.route('/api/v1/skills/github', githubSkillsRouter);
app.route('/api/v1/developers', developersRouter);
app.route('/api/v1', searchRouter);
app.route('/api/v1', catalogRouter);
app.route('/api/v1', reviewsRouter);

// 404 handler
app.notFound((c) => {
  return c.json({ error: 'Not found' }, 404);
});

// Error handler
app.onError((err, c) => {
  console.error('Server error:', err);
  return c.json(
    {
      error: 'Internal server error',
      details: CONFIG.nodeEnv === 'development' ? err.message : undefined,
    },
    500
  );
});

// Start server
const port = CONFIG.port;

console.log(`🚀 CLAWD Market Server starting on port ${port}...`);
console.log(`📦 Environment: ${CONFIG.nodeEnv}`);
console.log(`💰 Treasury wallet: ${CONFIG.treasuryWallet}`);
console.log(`💵 Platform fee: ${CONFIG.platformFeeBps / 100}%`);

serve(
  {
    fetch: app.fetch,
    port,
  },
  (info) => {
    console.log(`✅ Server running at http://localhost:${info.port}`);
    console.log(`🔌 API endpoints:`);
    console.log(`   - GET  /health`);
    console.log(`\n   🔐 Auth:`);
    console.log(`   - GET  /api/v1/auth/github (OAuth login)`);
    console.log(`   - GET  /api/v1/auth/github/callback`);
    console.log(`   - POST /api/v1/auth/link-wallet`);
    console.log(`   - GET  /api/v1/auth/me`);
    console.log(`   - POST /api/v1/auth/logout`);
    console.log(`\n   📦 GitHub Skills:`);
    console.log(`   - POST /api/v1/skills/github/validate (validate manifest)`);
    console.log(`   - POST /api/v1/skills/github (publish from repo)`);
    console.log(`   - GET  /api/v1/skills/github/:slug/download (free skills)`);
    console.log(`\n   👥 Developers:`);
    console.log(`   - GET  /api/v1/developers/:githubLogin`);
    console.log(`   - GET  /api/v1/developers/:githubLogin/skills`);
    console.log(`   - GET  /api/v1/developers/:githubLogin/stats`);
    console.log(`\n   🛒 Skills (Legacy):`);
    console.log(`   - GET  /api/v1/x402/skills/:slug (402 Payment Required)`);
    console.log(`   - POST /api/v1/search (semantic search)`);
    console.log(`   - POST /api/v1/skills (publish ZIP)`);
    console.log(`   - GET  /api/v1/skills/:slug`);
    console.log(`   - GET  /api/v1/sellers/:wallet/skills`);
    console.log(`\n   ⭐ Reviews:`);
    console.log(`   - POST /api/v1/reviews`);
    console.log(`   - GET  /api/v1/skills/:slug/reviews`);
  }
);
