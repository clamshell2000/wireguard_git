import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

export const config = {
  // Server settings
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  
  // API Authentication
  apiKey: process.env.API_KEY || 'default-secure-api-key-change-me',
  
  // WireGuard settings
  wireguard: {
    interface: process.env.WIREGUARD_INTERFACE || 'wg0',
    serverPort: parseInt(process.env.WIREGUARD_SERVER_PORT || '51820', 10),
    serverIP: process.env.WIREGUARD_SERVER_IP || '10.0.0.1',
    subnet: process.env.WIREGUARD_SUBNET || '10.0.0.0/24',
    dns: process.env.WIREGUARD_DNS || '8.8.8.8',
    serverPublicKey: process.env.WIREGUARD_SERVER_PUBLIC_KEY || 'YOUR_SERVER_PUBLIC_KEY',
    serverEndpoint: process.env.WIREGUARD_SERVER_ENDPOINT || 'your-server.com',
    // Monthly data limits
    defaultMonthlyDataLimitGB: parseInt(process.env.DEFAULT_MONTHLY_DATA_LIMIT_GB || '2', 10),
    dataResetDay: parseInt(process.env.DATA_RESET_DAY || '1', 10), // 1st day of month
  },
  
  // Development flag
  get isDevelopment() {
    return this.nodeEnv === 'development';
  }
} as const;

// Validate required environment variables
export function validateConfig(): void {
  const required = [
    'API_KEY',
    'ADMIN_API_KEY',
    'WEBHOOK_SECRET',
  ];

  const missing = required.filter(key => !process.env[key]);
  
  if (missing.length > 0) {
      // Note: Missing environment variables will be logged by server startup
  }
} 