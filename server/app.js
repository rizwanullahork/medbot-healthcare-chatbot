const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');

const { optionalAuth } = require('./middleware/auth');
const authRoutes = require('./routes/auth');
const chatRoutes = require('./routes/chat');
const intentRoutes = require('./routes/intents');
const heartRoutes = require('./routes/heart');
const nlpEngine = require('./services/nlpEngine');
const heartRiskService = require('./services/heartRiskService');

function createApp() {
  const app = express();

  const configuredOrigins = (process.env.CLIENT_ORIGIN || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, '');
        if (configuredOrigins.length === 0) return callback(null, true);
        if (configuredOrigins.includes(normalized)) return callback(null, true);
        if (
          normalized.endsWith('.vercel.app') &&
          configuredOrigins.some((o) => o.endsWith('.vercel.app'))
        ) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'x-guest-id']
    })
  );
  app.use(express.json({ limit: '1mb' }));
  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      dbState: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      nlpReady: nlpEngine.trained,
      nlpStats: nlpEngine.stats,
      heartModelReady: heartRiskService.loaded
    });
  });

  app.use(optionalAuth);
  app.use('/api/auth', authRoutes);
  app.use('/api/chat', chatRoutes);
  app.use('/api/intents', intentRoutes);
  app.use('/api/heart', heartRoutes);

  // Serve built React frontend in combined production if present; otherwise expose API root info
  const clientDist = path.join(__dirname, '..', 'client', 'dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      return res.sendFile(path.join(clientDist, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({
        name: 'MedBot Healthcare Assistant API',
        status: 'ok',
        health: '/api/health'
      });
    });
  }

  // Central error handler
  app.use((err, _req, res, _next) => {
    const status = err.status || 500;
    res.status(status).json({
      error: err.message || 'Internal server error'
    });
  });

  return app;
}

module.exports = { createApp };
