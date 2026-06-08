import mongoose from 'mongoose';
import { config, validateConfig } from './config.js';

export async function connectDB() {
  validateConfig();
  mongoose.set('strictQuery', true);
  await mongoose.connect(config.mongoUri, {
    autoIndex: true,
    serverSelectionTimeoutMS: 15000
  });
  console.log('MongoDB connected');
}
