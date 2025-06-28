import { Request, Response, NextFunction } from 'express';
import { config } from '../config/app';
import { logger } from '../services/logger';

interface AuthRequest extends Request {
  isAuthenticated?: boolean;
}

/**
 * API Key Authentication Middleware
 * Validates X-API-Key header
 */
export function validateApiKey(req: AuthRequest, res: Response, next: NextFunction): void {
  try {
    // Skip auth for health check
    if (req.path === '/health') {
      return next();
    }

    const apiKey = req.headers['x-api-key'] as string;
    
    if (!apiKey) {
      logger.warn('Missing API key in request', {
        path: req.path,
        method: req.method,
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });
      
      res.status(401).json({
        success: false,
        error: 'Unauthorized',
        message: 'API key is required',
        timestamp: new Date().toISOString()
      });
      return;
    }

    if (apiKey !== config.apiKey) {
      logger.warn('Invalid API key provided', {
        path: req.path,
        method: req.method,
        ip: req.ip,
        providedKey: apiKey.substring(0, 8) + '...',
        userAgent: req.get('User-Agent')
      });
      
      res.status(401).json({
        success: false,
        error: 'Unauthorized', 
        message: 'Invalid API key',
        timestamp: new Date().toISOString()
      });
      return;
    }

    // Mark request as authenticated
    req.isAuthenticated = true;
    
    logger.info('API key validated successfully', {
      path: req.path,
      method: req.method,
      ip: req.ip
    });
    
    next();
  } catch (error) {
    logger.error('Error in API key validation:', error);
    
    res.status(500).json({
      success: false,
      error: 'Internal Server Error',
      message: 'Authentication error',
      timestamp: new Date().toISOString()
    });
  }
}

/**
 * Security Headers Middleware
 */
export function securityHeaders(req: Request, res: Response, next: NextFunction): void {
  // Security headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  
  // Rate limiting info (basic)
  res.setHeader('X-RateLimit-Limit', '100');
  res.setHeader('X-RateLimit-Window', '900'); // 15 minutes
  
  // API version
  res.setHeader('X-API-Version', '1.0.0');
  res.setHeader('X-Service', 'WireGuard-Proxy');
  
  next();
} 