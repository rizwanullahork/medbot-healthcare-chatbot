const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.USE_MEMORY_DB = 'true';

const { connectDB, disconnectDB } = require('../config/db');
const { createApp } = require('../app');
const { seedDefaultIntents } = require('../scripts/seedIntents');
const Intent = require('../models/Intent');
const nlpEngine = require('../services/nlpEngine');
const heartRiskService = require('../services/heartRiskService');

let app;

describe('MedBot MERN API & Services', () => {
  before(async () => {
    await connectDB();
    await seedDefaultIntents({ force: true });
    const intents = await Intent.find({}).lean();
    nlpEngine.train(intents);
    heartRiskService.init();
    app = createApp();
  });

  after(async () => {
    await disconnectDB();
  });

  it('GET /api/health reports connected DB and ready models', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.dbState, 'connected');
    assert.equal(res.body.nlpReady, true);
    assert.equal(res.body.heartModelReady, true);
  });

  it('POST /api/chat/message classifies symptoms and persists conversation', async () => {
    const res = await request(app)
      .post('/api/chat/message')
      .set('x-guest-id', 'test-guest-1')
      .send({ message: 'I got runny nose and sore throat' });

    assert.equal(res.status, 200);
    assert.ok(res.body.conversationId);
    assert.equal(res.body.botMessage.intent, 'common_cold_symptoms');
    assert.ok(res.body.botMessage.confidence >= 0.28);
    assert.ok(res.body.botMessage.structuredAdvice.preventions.length > 0);
  });

  it('POST /api/chat/message handles gibberish safely without crashing (fixes IndexError)', async () => {
    const res = await request(app)
      .post('/api/chat/message')
      .set('x-guest-id', 'test-guest-1')
      .send({ message: 'jkhkjh xyzqwe' });

    assert.equal(res.status, 200);
    assert.equal(res.body.botMessage.intent, 'fallback');
    assert.ok(res.body.botMessage.text.length > 10);
  });

  it('POST /api/chat/message rejects empty/whitespace messages with 400', async () => {
    const res = await request(app)
      .post('/api/chat/message')
      .send({ message: '   ' });

    assert.equal(res.status, 400);
  });

  it('POST /api/chat/message prioritizes crisis support for self-harm phrases', async () => {
    const res = await request(app)
      .post('/api/chat/message')
      .set('x-guest-id', 'test-guest-1')
      .send({ message: 'Looking at death' });

    assert.equal(res.status, 200);
    assert.equal(res.body.botMessage.intent, 'crisis_support');
    assert.equal(res.body.botMessage.isEmergency, true);
  });

  it('POST /api/auth/register & login work and isolate user chats', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test User', email: 'test@medbot.local', password: 'password123' });

    assert.equal(reg.status, 201);
    assert.ok(reg.body.token);

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.body.token}`);

    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, 'test@medbot.local');

    const chatRes = await request(app)
      .post('/api/chat/message')
      .set('Authorization', `Bearer ${reg.body.token}`)
      .send({ message: 'Depression help' });
    assert.equal(chatRes.status, 200);

    const exportRes = await request(app)
      .get(`/api/chat/conversations/${chatRes.body.conversationId}/export`)
      .set('Authorization', `Bearer ${reg.body.token}`);
    assert.equal(exportRes.status, 200);
    assert.match(exportRes.text, /MedBot Chat Export/);
    assert.match(exportRes.text, /You: Depression help/);
  });

  it('GET /api/heart/stats & POST /api/heart/predict compute risk from heart-disease.csv', async () => {
    const statsRes = await request(app).get('/api/heart/stats');
    assert.equal(statsRes.status, 200);
    assert.equal(statsRes.body.stats.totalRecords, 303);
    assert.ok(statsRes.body.stats.testAccuracy > 0.7);

    const predRes = await request(app)
      .post('/api/heart/predict')
      .set('x-guest-id', 'test-guest-1')
      .send({
        age: 62,
        sex: 1,
        cp: 0,
        trestbps: 160,
        chol: 286,
        fbs: 1,
        restecg: 0,
        thalach: 108,
        exang: 1,
        oldpeak: 2.6,
        slope: 1,
        ca: 2,
        thal: 3
      });

    assert.equal(predRes.status, 201);
    assert.ok(['Low', 'Moderate', 'High'].includes(predRes.body.assessment.result.riskLevel));
  });

  it('POST /api/intents creates a new intent and retrains NLP engine live', async () => {
    const createRes = await request(app)
      .post('/api/intents')
      .send({
        tag: 'migraine_symptoms',
        category: 'symptoms',
        patterns: ['throbbing headache', 'sensitivity to light'],
        responses: ['Sensitivity to light with throbbing headache may indicate a migraine.']
      });

    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.intent.tag, 'migraine_symptoms');

    const chatRes = await request(app)
      .post('/api/chat/message')
      .send({ message: 'I have throbbing headache and sensitivity to light' });

    assert.equal(chatRes.status, 200);
    assert.equal(chatRes.body.botMessage.intent, 'migraine_symptoms');
  });

  it('Vercel serverless handler (api/index.js) responds cleanly to / and /api/health', async () => {
    const serverlessHandler = require('../api/index');
    const rootRes = await request(serverlessHandler).get('/');
    assert.equal(rootRes.status, 200);
    assert.ok(rootRes.body?.status === 'ok' || /MedBot/.test(rootRes.text));

    const res = await request(serverlessHandler).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.dbState, 'connected');
  });

  it('CORS accepts Vercel preview origin when CLIENT_ORIGIN has trailing slash or multiple origins', async () => {
    process.env.CLIENT_ORIGIN = 'http://localhost:5173,https://medbot-healthcare-chatbot.vercel.app/';
    const corsApp = createApp();
    const res = await request(corsApp)
      .get('/api/health')
      .set('Origin', 'https://medbot-healthcare-chatbot-9skn.vercel.app');
    assert.equal(res.status, 200);
    assert.equal(
      res.headers['access-control-allow-origin'],
      'https://medbot-healthcare-chatbot-9skn.vercel.app'
    );
  });
});
