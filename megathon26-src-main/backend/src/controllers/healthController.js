import { db } from '../db/db.js';

export const getHealth = async (req, res) => {
  const dbHealth = await db.checkConnection();

  res.status(200).json({
    status: 'UP',
    name: 'Drishti Multilingual Accessibility API',
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
    services: {
      database: dbHealth
    }
  });
};

export const verifyDbReadWrite = async (req, res) => {
  const rwResult = await db.verifyReadWrite();
  res.status(rwResult.success ? 200 : 503).json({
    success: rwResult.success,
    data: rwResult
  });
};
