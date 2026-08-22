import dotenv from "dotenv";
dotenv.config({ override: true });

import mongoose from "mongoose";

function getMongoUri(): string {
  return (
    process.env.MONGO_URI ||
    process.env.MONGODB_URI ||
    "mongodb://localhost:27017/todo-db"
  ).trim();
}

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var mongooseCache: MongooseCache | undefined;
}

let cached: MongooseCache = global.mongooseCache || { conn: null, promise: null };

if (!global.mongooseCache) {
  global.mongooseCache = cached;
}

export async function connectDB(): Promise<typeof mongoose> {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    const mongoUri = getMongoUri();
    const opts = {
      bufferCommands: false,
      serverSelectionTimeoutMS: 8000,
    };

    mongoose.set("strictQuery", true);
    const maskedUri = mongoUri.replace(/\/\/([^:]+):([^@]+)@/, "//$1:****@");
    console.log(`[DB] Connecting to MongoDB: ${maskedUri}`);

    cached.promise = mongoose
      .connect(mongoUri, opts)
      .then((m) => {
        console.log("[DB] Connected successfully to MongoDB");
        return m;
      })
      .catch((err) => {
        cached.promise = null;
        console.error("[DB] Connection failed:", err.message);
        throw err;
      });
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    throw e;
  }

  return cached.conn;
}
