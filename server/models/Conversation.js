const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    sender: {
      type: String,
      enum: ['user', 'bot'],
      required: true
    },
    text: {
      type: String,
      required: true,
      trim: true
    },
    intent: { type: String, default: null },
    confidence: { type: Number, default: null },
    isEmergency: { type: Boolean, default: false },
    structuredAdvice: {
      medicines: { type: [String], default: [] },
      preventions: { type: [String], default: [] },
      foods: { type: [String], default: [] },
      disclaimer: { type: String, default: '' }
    }
  },
  { timestamps: true }
);

const conversationSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      default: 'New Health Chat',
      trim: true
    },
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
    messages: {
      type: [messageSchema],
      default: []
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Conversation', conversationSchema);
