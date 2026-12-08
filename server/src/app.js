import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import authRoutes from './routes/authRoutes.js';
import donorRoutes from './routes/donorRoutes.js';
import patientRoutes from './routes/patientRoutes.js';
import hospitalRoutes from './routes/hospitalRoutes.js';
import requestRoutes from './routes/requestRoutes.js';
import donationRoutes from './routes/donationRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import supportRoutes from './routes/supportRoutes.js';
import matchingRoutes from './routes/matchingRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { BLOOD_GROUPS, COMPONENT_TYPES, getCompatibilitySummary } from './utils/bloodCompatibility.js';
import { CITY_COORDINATES } from './utils/geo.js';

export function isOriginAllowed(origin) {
  if (!origin) return true; // Non-browser tools, curl, health checks
  const normalized = origin.replace(/\/+$/, '');
  if (env.allowedOrigins.includes(normalized)) return true;
  if (env.allowVercelPreviews && /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalized)) {
    return true;
  }
  return false;
}

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`CORS origin not allowed: ${origin}`));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 500,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again shortly.' },
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts, please wait 15 minutes.' },
  });

  app.use('/api', apiLimiter);
  app.use('/api/auth', authLimiter);

  app.get('/api/health', (_req, res) => {
    const dbConnected = mongoose.connection.readyState === 1;
    res.json({
      status: 'ok',
      service: 'BloodConnect API',
      environment: env.nodeEnv,
      database: dbConnected ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
      demoSeedEnabled: env.seedDemoData,
    });
  });

  app.get('/api/reference/compatibility', (req, res) => {
    const { bloodGroup = 'O+', componentType = 'rbc' } = req.query;
    if (!BLOOD_GROUPS.includes(bloodGroup) || !COMPONENT_TYPES.includes(componentType)) {
      return res.status(400).json({ error: 'Invalid bloodGroup or componentType' });
    }
    res.json(getCompatibilitySummary(bloodGroup, componentType));
  });

  app.get('/api/reference/cities', (_req, res) => {
    const cities = Object.values(CITY_COORDINATES).reduce((acc, item) => {
      if (!acc.some((c) => c.label === item.label)) {
        acc.push(item);
      }
      return acc;
    }, []);
    res.json({ cities });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/donors', donorRoutes);
  app.use('/api/patients', patientRoutes);
  app.use('/api/hospitals', hospitalRoutes);
  app.use('/api/requests', requestRoutes);
  app.use('/api/donations', donationRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/support', supportRoutes);
  app.use('/api/matching', matchingRoutes);
  app.use('/api/ai', aiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
