const express = require('express');
const HeartAssessment = require('../models/HeartAssessment');
const heartRiskService = require('../services/heartRiskService');

const router = express.Router();

const REQUIRED_FIELDS = [
  'age', 'sex', 'cp', 'trestbps', 'chol', 'fbs',
  'restecg', 'thalach', 'exang', 'oldpeak', 'slope', 'ca', 'thal'
];

router.get('/stats', (_req, res) => {
  const stats = heartRiskService.getDatasetStats();
  res.json({ stats });
});

router.get('/history', async (req, res, next) => {
  try {
    const filter = req.user
      ? { userId: req.user._id }
      : { guestId: req.guestId, userId: null };

    const history = await HeartAssessment.find(filter)
      .sort({ createdAt: -1 })
      .limit(20);

    res.json({ history });
  } catch (err) {
    next(err);
  }
});

router.post('/predict', async (req, res, next) => {
  try {
    const inputs = {};
    for (const field of REQUIRED_FIELDS) {
      const val = Number(req.body[field]);
      if (req.body[field] === undefined || req.body[field] === '' || Number.isNaN(val)) {
        return res.status(400).json({ error: `Valid numeric value required for "${field}"` });
      }
      inputs[field] = val;
    }

    const result = heartRiskService.predict(inputs);
    const saved = await HeartAssessment.create({
      userId: req.user ? req.user._id : null,
      guestId: req.user ? null : req.guestId,
      inputs,
      result: {
        probability: result.probability,
        prediction: result.prediction,
        riskLevel: result.riskLevel,
        factors: result.factors
      }
    });

    return res.status(201).json({
      assessment: saved,
      modelAccuracy: result.modelAccuracy
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
