const express = require('express');
const Intent = require('../models/Intent');
const nlpEngine = require('../services/nlpEngine');

const router = express.Router();

async function retrainFromDb() {
  const intents = await Intent.find({}).lean();
  return nlpEngine.train(intents);
}

router.get('/', async (_req, res, next) => {
  try {
    const intents = await Intent.find({}).sort({ category: 1, tag: 1 });
    res.json({ intents, nlpStats: nlpEngine.stats });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { tag, category, patterns, responses, structuredAdvice, isEmergency } = req.body;
    if (!tag || !Array.isArray(patterns) || patterns.length === 0 || !Array.isArray(responses) || responses.length === 0) {
      return res.status(400).json({ error: 'tag, patterns[], and responses[] are required' });
    }

    const cleanTag = String(tag).trim().toLowerCase().replace(/\s+/g, '_');
    const existing = await Intent.findOne({ tag: cleanTag });
    if (existing) {
      return res.status(409).json({ error: `Intent tag "${cleanTag}" already exists` });
    }

    const created = await Intent.create({
      tag: cleanTag,
      category: category || 'general',
      patterns: patterns.map((p) => String(p).trim()).filter(Boolean),
      responses: responses.map((r) => String(r).trim()).filter(Boolean),
      structuredAdvice,
      isEmergency: Boolean(isEmergency)
    });

    const nlpStats = await retrainFromDb();
    return res.status(201).json({ intent: created, nlpStats });
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const { category, patterns, responses, structuredAdvice, isEmergency } = req.body;
    const intent = await Intent.findById(req.params.id);
    if (!intent) {
      return res.status(404).json({ error: 'Intent not found' });
    }

    if (category) intent.category = category;
    if (Array.isArray(patterns) && patterns.length > 0) {
      intent.patterns = patterns.map((p) => String(p).trim()).filter(Boolean);
    }
    if (Array.isArray(responses) && responses.length > 0) {
      intent.responses = responses.map((r) => String(r).trim()).filter(Boolean);
    }
    if (structuredAdvice !== undefined) intent.structuredAdvice = structuredAdvice;
    if (isEmergency !== undefined) intent.isEmergency = Boolean(isEmergency);

    await intent.save();
    const nlpStats = await retrainFromDb();
    return res.json({ intent, nlpStats });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await Intent.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Intent not found' });
    }
    const nlpStats = await retrainFromDb();
    return res.json({ deleted: true, nlpStats });
  } catch (err) {
    return next(err);
  }
});

router.post('/retrain', async (_req, res, next) => {
  try {
    const nlpStats = await retrainFromDb();
    return res.json({ nlpStats });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
