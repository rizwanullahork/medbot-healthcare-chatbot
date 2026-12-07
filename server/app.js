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

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: process.env.CLIENT_ORIGIN || true,
      credentials: true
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
