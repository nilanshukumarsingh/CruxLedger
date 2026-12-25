import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import mongoose from 'mongoose';
import authRoutes from './routes/authRoutes.js';
import workspaceRoutes from './routes/workspaceRoutes.js';
import releaseRoutes from './routes/releaseRoutes.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import { AppError } from './utils/errors.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (!env.isProd || env.clientUrls.includes(origin)) {
          return callback(null, true);
        }
        const allowedVercelOrigins = [
          process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`,
          process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`,
          process.env.VERCEL_BRANCH_URL && `https://${process.env.VERCEL_BRANCH_URL}`,
        ].filter(Boolean);
        if (allowedVercelOrigins.includes(origin)) {
          return callback(null, true);
        }
        // Allow same-project Vercel domains (*.vercel.app) for preview/production aliases
        if (/^https:\/\/cruxledger(-[a-z0-9-]+)?\.vercel\.app$/i.test(origin)) {
          return callback(null, true);
        }
        return callback(new AppError(403, 'CORS_ORIGIN_DENIED', `Origin ${origin} is not allowed by CORS.`));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', async (_req, res) => {
    let dbErrorCode = null;
    if (!env.isTest && mongoose.connection.readyState !== 1) {
      try {
        await connectDB(env.mongodbUri);
      } catch (err) {
        dbErrorCode = err?.code || err?.name || 'DB_CONNECT_FAILED';
      }
    }
    const dbConnected = mongoose.connection.readyState === 1;
    res.status(dbConnected ? 200 : 503).json({
      ok: dbConnected,
      service: 'cruxledger-api',
      dbConnected,
      dbErrorCode,
      envConfigured: {
        hasMongoUri: Boolean(process.env.MONGODB_URI),
        hasJwtSecret: Boolean(process.env.JWT_SECRET),
        isVercel: Boolean(process.env.VERCEL),
      },
      timestamp: new Date().toISOString(),
    });
  });

  // Lazily connect to MongoDB on serverless runtimes (e.g. Vercel Functions)
  app.use('/api', async (_req, _res, next) => {
    if (env.isTest || mongoose.connection.readyState === 1) {
      return next();
    }
    try {
      await connectDB(env.mongodbUri);
      next();
    } catch (err) {
      next(err);
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api', workspaceRoutes);
  app.use('/api', releaseRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp;
