const mongoose = require('mongoose');

const structuredAdviceSchema = new mongoose.Schema(
  {
    medicines: { type: [String], default: [] },
    preventions: { type: [String], default: [] },
    foods: { type: [String], default: [] },
    disclaimer: { type: String, default: '' }
  },
  { _id: false }
);

const intentSchema = new mongoose.Schema(
  {
    tag: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true
    },
    category: {
      type: String,
      enum: ['general', 'symptoms', 'prevention', 'consultation', 'emergency'],
      default: 'general'
    },
    patterns: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one pattern is required'
      }
    },
    responses: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one response is required'
      }
    },
    structuredAdvice: {
      type: structuredAdviceSchema,
      default: undefined
    },
    isEmergency: {
      type: Boolean,
      default: false
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Intent', intentSchema);
