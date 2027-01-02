'use strict';

const path = require('node:path');
const express = require('express');
const { Pool } = require('pg');
const { createStudioWebRouter } = require('./lib/studio-web');
const { createStudioProductionRouter } = require('./lib/studio-production-web');

function createStudioApp({ pool, env = process.env, expressLib = express } = {}) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('A dedicated PostgreSQL pool is required.');
  const app = expressLib();
  app.disable('x-powered-by');
  if (env.STUDIO_TRUST_PROXY === '1') app.set('trust proxy', 1);

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    if (env.NODE_ENV === 'production' && req.secure) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  const studioPage = (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.sendFile(path.join(__dirname, 'smm', 'studio.html'));
  };
  app.get('/', studioPage);
  app.get('/studio', studioPage);
  const ideasPage = (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.sendFile(path.join(__dirname, 'smm', 'ideas.html'));
  };
  app.get('/ideas', ideasPage);
  const productionPage = (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.sendFile(path.join(__dirname, 'smm', 'production.html'));
  };
  app.get('/production', productionPage);
  app.get('/studio/production', productionPage);
  app.get('/healthz', async (req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok', service: 'mushii-studio-web' });
    } catch {
      res.status(503).json({ status: 'unavailable', service: 'mushii-studio-web' });
    }
  });

  const getPool = () => pool;
  app.use('/api/studio', expressLib.json({ limit: '3mb' }),
    createStudioWebRouter({ express: expressLib, getPool, env }),
    createStudioProductionRouter({ express: expressLib, getPool, env })
  );
  app.use((req, res) => res.status(404).json({ error: 'Studio route not found.' }));
  return app;
}

async function startStudioServer({ env = process.env, PoolClass = Pool, log = console } = {}) {
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL is required for the private Studio service.');
  if (!env.STUDIO_OWNER_PASSWORD_HASH) throw new Error('STUDIO_OWNER_PASSWORD_HASH is required; public access is disabled until owner authentication is configured.');
  if (env.NODE_ENV === 'production' && env.STUDIO_TRUST_PROXY === '1') {
    log.info('[Studio] Trusting one TLS-terminating reverse proxy as explicitly configured.');
  }
  const pool = new PoolClass({
    connectionString: env.DATABASE_URL,
    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 8000,
    ssl: env.DATABASE_SSL === 'disable' ? false : { rejectUnauthorized: true }
  });
  pool.on?.('error', error => log.error('[Studio] PostgreSQL pool error: ' + String(error.message || error)));
  try {
    await pool.query('SELECT 1');
    const app = createStudioApp({ pool, env });
    const port = Number(env.STUDIO_PORT || env.PORT || 3000);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('STUDIO_PORT must be a valid TCP port.');
    const server = await new Promise((resolve, reject) => {
      const listener = app.listen(port, '0.0.0.0', () => resolve(listener));
      listener.once('error', reject);
    });
    log.info('[Studio] Private owner workspace listening on port ' + port + '.');
    const shutdown = signal => {
      log.info('[Studio] Received ' + signal + '; closing the web server.');
      server.close(() => pool.end().finally(() => process.exit(0)));
    };
    process.once('SIGINT', () => shutdown('SIGINT'));
    process.once('SIGTERM', () => shutdown('SIGTERM'));
    return { app, server, pool };
  } catch (error) {
    await pool.end().catch(() => {});
    throw error;
  }
}

if (require.main === module) {
  startStudioServer().catch(error => {
    console.error('[Studio] Startup refused: ' + String(error.message || error));
    process.exitCode = 1;
  });
}

module.exports = { createStudioApp, startStudioServer };
