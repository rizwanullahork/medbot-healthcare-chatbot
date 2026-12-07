const { connectDB } = require('../config/db');
const { seedDefaultIntents } = require('../scripts/seedIntents');
const Intent = require('../models/Intent');
const nlpEngine = require('./nlpEngine');
const heartRiskService = require('./heartRiskService');

let initPromise = null;

async function runInitialization() {
  const dbInfo = await connectDB();
  const seedResult = await seedDefaultIntents();

  if (!nlpEngine.trained) {
    const intents = await Intent.find({}).lean();
    nlpEngine.train(intents);
  }

  if (!heartRiskService.loaded) {
    heartRiskService.init();
  }

  return {
    dbInfo,
    seedResult,
    nlpStats: nlpEngine.stats,
    heartAccuracy: heartRiskService.testAccuracy
  };
}

function ensureInitialized() {
  if (!initPromise) {
    initPromise = runInitialization().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

module.exports = { ensureInitialized };
