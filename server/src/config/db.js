import mongoose from 'mongoose';

const globalCache = globalThis;
if (!globalCache.__cruxledgerMongoose) {
  globalCache.__cruxledgerMongoose = { conn: null, promise: null };
}

export async function connectDB(uri) {
  const cached = globalCache.__cruxledgerMongoose;

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!cached.promise) {
    mongoose.set('strictQuery', true);
    cached.promise = mongoose.connect(uri, {
      bufferCommands: false,
    });
  }

  try {
    await cached.promise;
    cached.conn = mongoose.connection;
    return cached.conn;
  } catch (err) {
    cached.promise = null;
    throw err;
  }
}

export async function disconnectDB() {
  const cached = globalCache.__cruxledgerMongoose;
  cached.conn = null;
  cached.promise = null;
  await mongoose.disconnect();
}
