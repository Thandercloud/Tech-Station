import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongoMemoryServer = null;

export const connectDB = async () => {
  try {
    let mongoUri = process.env.MONGODB_URI;

    // On Vercel serverless, never attempt to download/spawn MongoMemoryServer
    if (!mongoUri && process.env.VERCEL) {
      console.warn('MONGODB_URI not set in Vercel environment; skipping MongoDB connection.');
      return false;
    }

    if (!mongoUri || process.env.USE_MEMORY_DB === 'true') {
      console.log('Starting MongoMemoryServer for isolated MongoDB database...');
      mongoMemoryServer = await MongoMemoryServer.create();
      mongoUri = mongoMemoryServer.getUri();
      console.log(`MongoMemoryServer running at: ${mongoUri}`);
    }

    try {
      console.log(`Connecting to MongoDB at: ${mongoUri.replace(/:[^:@]+@/, ':****@')}`);
      await mongoose.connect(mongoUri, {
        dbName: process.env.MONGODB_DB_NAME || 'techstation',
        serverSelectionTimeoutMS: 15000
      });
      console.log(`MongoDB Connected successfully to Host: ${mongoose.connection.host}`);
      return true;
    } catch (err) {
      console.error(`MongoDB Direct Connection Error: ${err.message}`);
      if (!mongoMemoryServer && !process.env.VERCEL && process.env.NODE_ENV !== 'production') {
        console.warn('Direct MongoDB connection failed. Falling back to MongoMemoryServer for local dev...');
        mongoMemoryServer = await MongoMemoryServer.create();
        mongoUri = mongoMemoryServer.getUri();
        await mongoose.connect(mongoUri);
        console.log(`MongoDB Memory Server Connected successfully at: ${mongoUri}`);
        return true;
      } else {
        throw err;
      }
    }
  } catch (error) {
    console.error(`MongoDB Connection Error: ${error.message}`);
    if (!process.env.VERCEL) {
      process.exit(1);
    }
    return false;
  }
};
