"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const device_1 = __importDefault(require("./device"));
const webhook_1 = __importDefault(require("./webhook"));
const router = (0, express_1.Router)();
const API_VERSION = '/api';
router.use(`${API_VERSION}/devices`, device_1.default);
router.use(`${API_VERSION}/webhook`, webhook_1.default);
router.get(`${API_VERSION}/health`, (req, res) => {
    res.json({
        success: true,
        message: 'WireGuard Server is healthy',
        timestamp: new Date().toISOString(),
        version: '1.0.0',
    });
});
router.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'WireGuard Server API - Simplified Version',
        version: '1.0.0',
        description: 'Simple WireGuard configuration server for Firebase integration',
        authentication: {
            api_key: 'Required for device operations',
            webhook_secret: 'Required for webhook endpoints',
            admin_key: 'Admin access for viewing all devices'
        },
        endpoints: {
            health: `${API_VERSION}/health`,
            devices: {
                list: `GET ${API_VERSION}/devices?user_id=<user_id>`,
                list_all: `GET ${API_VERSION}/devices (admin only)`,
                create: `POST ${API_VERSION}/devices`,
                generate: `POST ${API_VERSION}/devices/generate`,
                update: `PUT ${API_VERSION}/devices/:deviceId`,
                delete: `DELETE ${API_VERSION}/devices/:deviceId`,
                config: `POST ${API_VERSION}/devices/:deviceId/config`,
            },
            webhooks: {
                handle: `POST ${API_VERSION}/webhook`,
                stats: `GET ${API_VERSION}/webhook/stats`,
            },
        },
        example_usage: {
            create_device: {
                url: `POST ${API_VERSION}/devices`,
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer <your-api-key>'
                },
                body: {
                    user_id: 'user123',
                    name: 'iPhone 14',
                    public_key: 'wG8kB7QWt8JKSZ4qKGTFp9XyZmOcF5Qv2nP9a3E7Zw8='
                }
            },
            webhook_delete_user: {
                url: `POST ${API_VERSION}/webhook`,
                headers: {
                    'Content-Type': 'application/json',
                    'X-Webhook-Secret': '<webhook-secret>'
                },
                body: {
                    action: 'delete_user',
                    user_id: 'user123',
                    reason: 'Subscription expired'
                }
            }
        },
        timestamp: new Date().toISOString(),
    });
});
exports.default = router;
//# sourceMappingURL=index.js.map