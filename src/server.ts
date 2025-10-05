import express from 'express';
import cors from 'cors';
import { config } from './config/app';
import { logger } from './services/logger';
import { validateApiKey, securityHeaders } from './middleware/auth';
import simpleRoutes from './routes/simple';

const app = express();

// Security headers middleware (apply to all routes)
app.use(securityHeaders);

// Basic middleware
app.use(cors());
app.use(express.json());

// Health check endpoint (no auth required)
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    service: 'WireGuard Proxy Server'
  });
});

// API key authentication middleware (for all /api routes)
app.use('/api', validateApiKey);

// Simple API routes (protected by API key)
app.use('/api', simpleRoutes);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'Not Found',
    message: 'Endpoint not found',
    timestamp: new Date().toISOString()
  });
});

// Global error handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Unhandled error:', err);
  
  res.status(500).json({
    success: false,
    error: 'Internal Server Error',
    message: 'Something went wrong',
    timestamp: new Date().toISOString()
  });
});

// Start server
app.listen(config.port, '0.0.0.0', () => {
  logger.info(`🚀 WireGuard Proxy Server running on port ${config.port}`);
  logger.info(`📊 Health check: http://localhost:${config.port}/health`);
  logger.info(`🔗 Create peer: POST http://localhost:${config.port}/api/create`);
  logger.info(`❌ Delete peer: POST http://localhost:${config.port}/api/delete`);
  logger.info(`🐛 Debug status: GET http://localhost:${config.port}/api/debug`);
  logger.info(`🔐 API Key required for /api/* endpoints`);
});

export default app; 