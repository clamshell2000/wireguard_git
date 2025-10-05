"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.config = void 0;
exports.validateConfig = validateConfig;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
exports.config = {
    port: parseInt(process.env.PORT || '3000', 10),
    nodeEnv: process.env.NODE_ENV || 'development',
    apiKey: process.env.API_KEY || 'default-secure-api-key-change-me',
    wireguard: {
        interface: process.env.WIREGUARD_INTERFACE || 'wg0',
        serverPort: parseInt(process.env.WIREGUARD_SERVER_PORT || '51820', 10),
        serverIP: process.env.WIREGUARD_SERVER_IP || '10.0.0.1',
        subnet: process.env.WIREGUARD_SUBNET || '10.0.0.0/24',
        dns: process.env.WIREGUARD_DNS || '8.8.8.8',
        serverPublicKey: process.env.WIREGUARD_SERVER_PUBLIC_KEY || 'YOUR_SERVER_PUBLIC_KEY',
        serverEndpoint: process.env.WIREGUARD_SERVER_ENDPOINT || 'your-server.com',
        defaultMonthlyDataLimitGB: parseInt(process.env.DEFAULT_MONTHLY_DATA_LIMIT_GB || '2', 10),
        dataResetDay: parseInt(process.env.DATA_RESET_DAY || '1', 10),
    },
    get isDevelopment() {
        return this.nodeEnv === 'development';
    }
};
function validateConfig() {
    const required = [
        'API_KEY',
        'ADMIN_API_KEY',
        'WEBHOOK_SECRET',
    ];
    const missing = required.filter(key => !process.env[key]);
    if (missing.length > 0) {
    }
}
//# sourceMappingURL=app.js.map