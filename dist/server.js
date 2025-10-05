"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const app_1 = require("./config/app");
const logger_1 = require("./services/logger");
const auth_1 = require("./middleware/auth");
const simple_1 = __importDefault(require("./routes/simple"));
const app = (0, express_1.default)();
app.use(auth_1.securityHeaders);
app.use((0, cors_1.default)());
app.use(express_1.default.json());
app.get('/health', (req, res) => {
    res.json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        service: 'WireGuard Proxy Server'
    });
});
app.use('/api', auth_1.validateApiKey);
app.use('/api', simple_1.default);
app.use('*', (req, res) => {
    res.status(404).json({
        success: false,
        error: 'Not Found',
        message: 'Endpoint not found',
        timestamp: new Date().toISOString()
    });
});
app.use((err, req, res, next) => {
    logger_1.logger.error('Unhandled error:', err);
    res.status(500).json({
        success: false,
        error: 'Internal Server Error',
        message: 'Something went wrong',
        timestamp: new Date().toISOString()
    });
});
app.listen(app_1.config.port, '0.0.0.0', () => {
    logger_1.logger.info(`🚀 WireGuard Proxy Server running on port ${app_1.config.port}`);
    logger_1.logger.info(`📊 Health check: http://localhost:${app_1.config.port}/health`);
    logger_1.logger.info(`🔗 Create peer: POST http://localhost:${app_1.config.port}/api/create`);
    logger_1.logger.info(`❌ Delete peer: POST http://localhost:${app_1.config.port}/api/delete`);
    logger_1.logger.info(`🐛 Debug status: GET http://localhost:${app_1.config.port}/api/debug`);
    logger_1.logger.info(`🔐 API Key required for /api/* endpoints`);
});
exports.default = app;
//# sourceMappingURL=server.js.map