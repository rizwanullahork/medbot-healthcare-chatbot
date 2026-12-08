const dns = require('dns');
const mongoose = require('mongoose');

let memoryServer = null;
let cachedConnPromise = null;

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return { mode: 'cached', uri: mongoose.connection.host };
  }

  const useMemory = process.env.USE_MEMORY_DB === 'true';
  let mongoUri = process.env.MONGO_URI;

  if (!useMemory && !mongoUri) {
    if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
      throw new Error('MONGO_URI environment variable is not set');
    }
    mongoUri = 'mongodb://127.0.0.1:27017/medbot';
  }

  if (!useMemory && process.platform === 'win32' && !process.env.VERCEL && mongoUri.startsWith('mongodb+srv://')) {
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
    if (!cachedConnPromise) {
      cachedConnPromise = mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 8000
      });
    }
    await cachedConnPromise;
    return {
      mode: useMemory ? 'memory' : 'mongodb',
      uri: mongoUri
    };
  } catch (err) {
    cachedConnPromise = null;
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
  cachedConnPromise = null;
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
