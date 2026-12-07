const mongoose = require('mongoose');

const heartAssessmentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true
    },
    guestId: {
      type: String,
      default: null,
      index: true
    },
    inputs: {
      age: { type: Number, required: true, min: 1, max: 120 },
      sex: { type: Number, required: true, enum: [0, 1] },
      cp: { type: Number, required: true, min: 0, max: 3 },
      trestbps: { type: Number, required: true, min: 50, max: 300 },
      chol: { type: Number, required: true, min: 50, max: 700 },
      fbs: { type: Number, required: true, enum: [0, 1] },
      restecg: { type: Number, required: true, min: 0, max: 2 },
      thalach: { type: Number, required: true, min: 40, max: 250 },
      exang: { type: Number, required: true, enum: [0, 1] },
      oldpeak: { type: Number, required: true, min: 0, max: 10 },
      slope: { type: Number, required: true, min: 0, max: 2 },
      ca: { type: Number, required: true, min: 0, max: 4 },
      thal: { type: Number, required: true, min: 0, max: 3 }
    },
    result: {
      probability: { type: Number, required: true },
      prediction: { type: Number, required: true, enum: [0, 1] },
      riskLevel: { type: String, enum: ['Low', 'Moderate', 'High'], required: true },
      factors: { type: [String], default: [] }
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('HeartAssessment', heartAssessmentSchema);
