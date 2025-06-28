"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateApiKey = validateApiKey;
exports.securityHeaders = securityHeaders;
const app_1 = require("../config/app");
const logger_1 = require("../services/logger");
function validateApiKey(req, res, next) {
    try {
        if (req.path === '/health') {
            return next();
        }
        const apiKey = req.headers['x-api-key'];
        if (!apiKey) {
            logger_1.logger.warn('Missing API key in request', {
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
        if (apiKey !== app_1.config.apiKey) {
            logger_1.logger.warn('Invalid API key provided', {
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
        req.isAuthenticated = true;
        logger_1.logger.info('API key validated successfully', {
            path: req.path,
            method: req.method,
            ip: req.ip
        });
        next();
    }
    catch (error) {
        logger_1.logger.error('Error in API key validation:', error);
        res.status(500).json({
            success: false,
            error: 'Internal Server Error',
            message: 'Authentication error',
            timestamp: new Date().toISOString()
        });
    }
}
function securityHeaders(req, res, next) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    res.setHeader('X-RateLimit-Limit', '100');
    res.setHeader('X-RateLimit-Window', '900');
    res.setHeader('X-API-Version', '1.0.0');
    res.setHeader('X-Service', 'WireGuard-Proxy');
    next();
}
//# sourceMappingURL=auth.js.map