const { createApp } = require('../app');
const { ensureInitialized } = require('../services/bootstrap');

const app = createApp();

module.exports = async function handler(req, res) {
  try {
    await ensureInitialized();
    return app(req, res);
  } catch (err) {
    console.error('Serverless invocation error:', err);
    return res.status(500).json({
      error: 'Backend initialization failed',
      details: err.message
    });
  }
};
