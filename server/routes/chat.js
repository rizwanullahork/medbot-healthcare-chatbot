const express = require('express');
const Conversation = require('../models/Conversation');
const nlpEngine = require('../services/nlpEngine');

const router = express.Router();

function buildOwnerFilter(req) {
  if (req.user) {
    return { userId: req.user._id };
  }
  return { guestId: req.guestId, userId: null };
}

router.get('/conversations', async (req, res, next) => {
  try {
    const filter = buildOwnerFilter(req);
    const list = await Conversation.find(filter)
      .select('title updatedAt createdAt messages')
      .sort({ updatedAt: -1 })
      .limit(50);

    const formatted = list.map((c) => ({
      _id: c._id,
      title: c.title,
      messageCount: c.messages.length,
      lastMessage: c.messages.length > 0 ? c.messages[c.messages.length - 1].text : '',
      updatedAt: c.updatedAt
    }));
    res.json({ conversations: formatted });
  } catch (err) {
    next(err);
  }
});

router.post('/conversations', async (req, res, next) => {
  try {
    const title = req.body?.title || 'New Health Chat';
    const conv = await Conversation.create({
      title,
      userId: req.user ? req.user._id : null,
      guestId: req.user ? null : req.guestId,
      messages: [
        {
          sender: 'bot',
          text: 'Hello! I am MedBot, your healthcare assistant. Describe your symptoms or ask about prevention, consultations, or heart risk.',
          intent: 'greetings',
          confidence: 1
        }
      ]
    });
    res.status(201).json({ conversation: conv });
  } catch (err) {
    next(err);
  }
});

router.get('/conversations/:id', async (req, res, next) => {
  try {
    const filter = { _id: req.params.id, ...buildOwnerFilter(req) };
    const conv = await Conversation.findOne(filter);
    if (!conv) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    return res.json({ conversation: conv });
  } catch (err) {
    return next(err);
  }
});

router.delete('/conversations/:id', async (req, res, next) => {
  try {
    const filter = { _id: req.params.id, ...buildOwnerFilter(req) };
    const deleted = await Conversation.findOneAndDelete(filter);
    if (!deleted) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
});

router.post('/conversations/:id/clear', async (req, res, next) => {
  try {
    const filter = { _id: req.params.id, ...buildOwnerFilter(req) };
    const conv = await Conversation.findOne(filter);
    if (!conv) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    conv.messages = [
      {
        sender: 'bot',
        text: 'Chat cleared. How can I help you today?',
        intent: 'greetings',
        confidence: 1
      }
    ];
    await conv.save();
    return res.json({ conversation: conv });
  } catch (err) {
    return next(err);
  }
});

router.get('/conversations/:id/export', async (req, res, next) => {
  try {
    const filter = { _id: req.params.id, ...buildOwnerFilter(req) };
    const conv = await Conversation.findOne(filter);
    if (!conv) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    const lines = [
      `MedBot Chat Export: ${conv.title}`,
      `Started: ${conv.createdAt.toISOString()}`,
      '----------------------------------------'
    ];
    for (const msg of conv.messages) {
      const who = msg.sender === 'user' ? 'You' : 'MedBot';
      lines.push(`[${new Date(msg.createdAt).toLocaleString()}] ${who}: ${msg.text}`);
    }

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="medbot-chat-${conv._id}.txt"`);
    return res.send(lines.join('\n'));
  } catch (err) {
    return next(err);
  }
});

router.post('/message', async (req, res, next) => {
  try {
    const { message, conversationId } = req.body;
    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Please enter a non-empty message' });
    }

    const cleanMessage = message.trim();
    const prediction = nlpEngine.predict(cleanMessage);

    let conv = null;
    if (conversationId) {
      conv = await Conversation.findOne({ _id: conversationId, ...buildOwnerFilter(req) });
    }
    if (!conv) {
      conv = new Conversation({
        title: cleanMessage.slice(0, 42) + (cleanMessage.length > 42 ? '...' : ''),
        userId: req.user ? req.user._id : null,
        guestId: req.user ? null : req.guestId,
        messages: []
      });
    } else if (conv.title === 'New Health Chat') {
      conv.title = cleanMessage.slice(0, 42) + (cleanMessage.length > 42 ? '...' : '');
    }

    const userMsg = {
      sender: 'user',
      text: cleanMessage
    };
    const botMsg = {
      sender: 'bot',
      text: prediction.reply,
      intent: prediction.tag,
      confidence: prediction.confidence,
      isEmergency: prediction.isEmergency,
      structuredAdvice: prediction.structuredAdvice || undefined
    };

    conv.messages.push(userMsg, botMsg);
    await conv.save();

    return res.json({
      conversationId: conv._id,
      title: conv.title,
      userMessage: conv.messages[conv.messages.length - 2],
      botMessage: conv.messages[conv.messages.length - 1],
      nlpStats: nlpEngine.stats
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
