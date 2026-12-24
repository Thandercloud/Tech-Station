import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongoMemoryServer = null;

export const connectDB = async () => {
  try {
    let mongoUri = process.env.MONGODB_URI;

    if (!mongoUri || process.env.USE_MEMORY_DB === 'true') {
      console.log('Starting MongoMemoryServer for isolated MongoDB database...');
      mongoMemoryServer = await MongoMemoryServer.create();
      mongoUri = mongoMemoryServer.getUri();
      console.log(`MongoMemoryServer running at: ${mongoUri}`);
    }

    try {
      console.log(`Connecting to MongoDB Atlas at: ${mongoUri.replace(/:[^:@]+@/, ':****@')}`);
      await mongoose.connect(mongoUri, {
        dbName: process.env.MONGODB_DB_NAME || 'techstation',
        serverSelectionTimeoutMS: 15000
      });
      console.log(`MongoDB Connected successfully to Atlas Host: ${mongoose.connection.host}`);
    } catch (err) {
      console.error(`MongoDB Atlas Direct Connection Error: ${err.message}`);
      if (!mongoMemoryServer && process.env.NODE_ENV !== 'production') {
        console.warn('Direct MongoDB Atlas connection failed. Falling back to MongoMemoryServer for local dev...');
        mongoMemoryServer = await MongoMemoryServer.create();
        mongoUri = mongoMemoryServer.getUri();
        await mongoose.connect(mongoUri);
        console.log(`MongoDB Memory Server Connected successfully at: ${mongoUri}`);
      } else {
        throw err;
      }
    }
  } catch (error) {
    console.error(`MongoDB Fatal Connection Error: ${error.message}`);
    process.exit(1);
  }
};
