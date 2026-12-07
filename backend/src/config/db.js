const mongoose = require('mongoose');
const config = require('./env');

let memoryServer = null;
let dbMode = 'unconnected';

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return { mode: dbMode, uri: mongoose.connection.host };
  }

  if (config.mongoUri) {
    await mongoose.connect(config.mongoUri, {
      serverSelectionTimeoutMS: 10000,
    });
    dbMode = 'atlas';
    console.log('[DB] Connected to MongoDB Atlas');
    return { mode: dbMode };
  }

  if (config.allowMemoryDbFallback && config.nodeEnv !== 'production') {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create({
      instance: { dbName: 'campuscare_ai' },
    });
    const uri = memoryServer.getUri();
    await mongoose.connect(uri);
    dbMode = 'memory_fallback';
    console.log('[DB] MONGO_URI not set; running in-memory MongoDB development fallback');
    return { mode: dbMode };
  }

  throw new Error('MONGO_URI is required when ALLOW_MEMORY_DB_FALLBACK is disabled or in production.');
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

function getDbMode() {
  return dbMode;
}

module.exports = { connectDB, disconnectDB, getDbMode };
