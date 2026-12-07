import express from 'express';
import cors from 'cors';
import { config } from './config/env.js';

import healthRoutes from './routes/healthRoutes.js';
import menuRoutes from './routes/menuRoutes.js';
import assistantRoutes from './routes/assistantRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import serviceRequestRoutes from './routes/serviceRequestRoutes.js';
import bhashiniRoutes from './routes/bhashiniRoutes.js';
import documentRoutes from './routes/documentRoutes.js';
import ingestionRoutes from './routes/ingestionRoutes.js';
import preferenceRoutes from './routes/preferenceRoutes.js';
import memoryRoutes from './routes/memoryRoutes.js';
import agentRoutes from './routes/agentRoutes.js';
import securityRoutes from './routes/securityRoutes.js';

import { errorHandler } from './middleware/errorHandler.js';
import { notFoundHandler } from './middleware/notFoundHandler.js';
import { rateLimiter } from './middleware/rateLimiter.js';

const app = express();

// Security CORS & Body Parsers
app.use(cors({
  origin: config.clientOrigin,
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(rateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 300 }));

// API Routes
app.use('/api/health', healthRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/assistant', assistantRoutes);
app.use('/api/document', documentRoutes);
app.use('/api/ingest', ingestionRoutes);
app.use('/api/preferences', preferenceRoutes);
app.use('/api/memories', memoryRoutes);
app.use('/api/security', securityRoutes);
app.use('/api/agent', agentRoutes);

app.use('/api/orders', orderRoutes);
app.use('/api/service-requests', serviceRequestRoutes);
app.use('/api/bhashini', bhashiniRoutes);


// Error & Not Found Handlers
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
