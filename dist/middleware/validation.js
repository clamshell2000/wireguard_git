"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.schemas = void 0;
exports.validateRequest = validateRequest;
exports.sanitizeInput = sanitizeInput;
const joi_1 = __importDefault(require("joi"));
const logger_1 = require("../services/logger");
function validateRequest(schema) {
    return (req, res, next) => {
        const errors = [];
        if (schema.body) {
            const { error } = schema.body.validate(req.body);
            if (error) {
                errors.push(...error.details.map(detail => detail.message));
            }
        }
        if (schema.query) {
            const { error } = schema.query.validate(req.query);
            if (error) {
                errors.push(...error.details.map(detail => detail.message));
            }
        }
        if (schema.params) {
            const { error } = schema.params.validate(req.params);
            if (error) {
                errors.push(...error.details.map(detail => detail.message));
            }
        }
        if (errors.length > 0) {
            logger_1.logger.warn('Validation failed:', { errors, path: req.path });
            res.status(400).json({
                success: false,
                error: 'Validation failed',
                message: 'Invalid request data',
                details: errors,
                timestamp: new Date().toISOString(),
            });
            return;
        }
        next();
    };
}
exports.schemas = {
    createDevice: joi_1.default.object({
        user_id: joi_1.default.string().trim().min(1).max(255).required(),
        name: joi_1.default.string().trim().min(1).max(100).required(),
        public_key: joi_1.default.string().pattern(/^[A-Za-z0-9+/]{42}[A-Za-z0-9+/=]{2}$/).required(),
    }),
    generateDevice: joi_1.default.object({
        user_id: joi_1.default.string().trim().min(1).max(255).required(),
        name: joi_1.default.string().trim().min(1).max(100).required(),
    }),
    updateDevice: joi_1.default.object({
        name: joi_1.default.string().trim().min(1).max(100).optional(),
        is_active: joi_1.default.boolean().optional(),
    }),
    pagination: joi_1.default.object({
        page: joi_1.default.number().integer().min(1).max(1000).default(1),
        limit: joi_1.default.number().integer().min(1).max(100).default(10),
        user_id: joi_1.default.string().trim().optional(),
    }),
    deviceId: joi_1.default.object({
        deviceId: joi_1.default.string().required(),
    }),
    generateConfig: joi_1.default.object({
        private_key: joi_1.default.string().pattern(/^[A-Za-z0-9+/]{42}[A-Za-z0-9+/=]{2}$/).required(),
    }),
    webhook: joi_1.default.object({
        action: joi_1.default.string().valid('delete_user', 'suspend_user', 'activate_user').required(),
        user_id: joi_1.default.string().trim().min(1).max(255).required(),
        reason: joi_1.default.string().trim().max(500).optional(),
    }),
};
function sanitizeInput(req, res, next) {
    if (req.body && typeof req.body === 'object') {
        sanitizeObject(req.body);
    }
    if (req.query && typeof req.query === 'object') {
        sanitizeObject(req.query);
    }
    next();
}
function sanitizeObject(obj) {
    for (const key in obj) {
        if (obj.hasOwnProperty(key)) {
            if (typeof obj[key] === 'string') {
                obj[key] = obj[key]
                    .trim()
                    .replace(/[<>'"&]/g, '')
                    .substring(0, 1000);
            }
            else if (typeof obj[key] === 'object' && obj[key] !== null) {
                sanitizeObject(obj[key]);
            }
        }
    }
}
//# sourceMappingURL=validation.js.map