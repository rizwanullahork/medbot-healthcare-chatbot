const dns = require('dns');
const mongoose = require('mongoose');

let memoryServer = null;

async function connectDB() {
  const useMemory = process.env.USE_MEMORY_DB === 'true';
  let mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/medbot';

  if (!useMemory && mongoUri.startsWith('mongodb+srv://')) {
    try {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
    } catch {
      // Ignore if custom DNS servers cannot be applied
    }
  }

  if (useMemory) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    mongoUri = memoryServer.getUri();
  }

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000
    });
    return {
      mode: useMemory ? 'memory' : 'mongodb',
      uri: mongoUri
    };
  } catch (err) {
    if (!useMemory && process.env.ALLOW_MEMORY_FALLBACK === 'true') {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      memoryServer = await MongoMemoryServer.create();
      mongoUri = memoryServer.getUri();
      await mongoose.connect(mongoUri);
      return {
        mode: 'memory-fallback',
        uri: mongoUri
      };
    }
    throw err;
  }
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
