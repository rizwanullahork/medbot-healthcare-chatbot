require('dotenv').config();
const { createApp } = require('./app');
const { ensureInitialized } = require('./services/bootstrap');
const serverlessHandler = require('./api/index');

async function bootstrap() {
  const info = await ensureInitialized();
  console.log(`Connected to database (${info.dbInfo.mode})`);
  console.log(`Intents ready (${info.seedResult.count} total, seeded=${info.seedResult.seeded})`);
  console.log(`NLP Engine trained: ${info.nlpStats.intentCount} intents, accuracy=${info.nlpStats.trainingAccuracy}`);
  console.log(`Heart Risk Model initialized: testAccuracy=${info.heartAccuracy}`);

  const app = createApp();
  const port = Number(process.env.PORT) || 5000;
  app.listen(port, () => {
    console.log(`MedBot MERN server listening on http://localhost:${port}`);
  });
}

if (require.main === module) {
  bootstrap().catch((err) => {
    console.error('Failed to start MedBot server:', err);
    process.exit(1);
  });
}

module.exports = serverlessHandler;
