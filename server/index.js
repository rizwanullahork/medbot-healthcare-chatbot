require('dotenv').config();
const { connectDB } = require('./config/db');
const { createApp } = require('./app');
const { seedDefaultIntents } = require('./scripts/seedIntents');
const Intent = require('./models/Intent');
const nlpEngine = require('./services/nlpEngine');
const heartRiskService = require('./services/heartRiskService');

async function bootstrap() {
  const dbInfo = await connectDB();
  console.log(`Connected to database (${dbInfo.mode})`);

  const seedResult = await seedDefaultIntents();
  console.log(`Intents ready (${seedResult.count} total, seeded=${seedResult.seeded})`);

  const intents = await Intent.find({}).lean();
  const nlpStats = nlpEngine.train(intents);
  console.log(`NLP Engine trained: ${nlpStats.intentCount} intents, accuracy=${nlpStats.trainingAccuracy}`);

  heartRiskService.init();
  console.log(`Heart Risk Model initialized: testAccuracy=${heartRiskService.testAccuracy}`);

  const app = createApp();
  const port = Number(process.env.PORT) || 5000;
  app.listen(port, () => {
    console.log(`MedBot MERN server listening on http://localhost:${port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start MedBot server:', err);
  process.exit(1);
});
