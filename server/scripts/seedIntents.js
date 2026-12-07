const fs = require('fs');
const path = require('path');
const Intent = require('../models/Intent');

async function seedDefaultIntents({ force = false } = {}) {
  const existingCount = await Intent.countDocuments();
  if (existingCount > 0 && !force) {
    return { seeded: false, count: existingCount };
  }

  const intentsPath = path.join(__dirname, '..', 'data', 'intents.json');
  const raw = JSON.parse(fs.readFileSync(intentsPath, 'utf8'));

  if (force) {
    await Intent.deleteMany({});
  }

  const ops = raw.intents.map((item) => ({
    updateOne: {
      filter: { tag: item.tag.toLowerCase() },
      update: { $set: { ...item, tag: item.tag.toLowerCase() } },
      upsert: true
    }
  }));

  await Intent.bulkWrite(ops);
  const finalCount = await Intent.countDocuments();
  return { seeded: true, count: finalCount };
}

if (require.main === module) {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
  const { connectDB, disconnectDB } = require('../config/db');
  connectDB()
    .then(() => seedDefaultIntents({ force: true }))
    .then((res) => {
      console.log('Seeded intents:', res);
      return disconnectDB();
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

module.exports = { seedDefaultIntents };
