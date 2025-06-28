"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.webhookController = exports.WebhookController = void 0;
const storage_1 = require("../services/storage");
const logger_1 = require("../services/logger");
const wireguard_1 = require("../utils/wireguard");
class WebhookController {
    async handleWebhook(req, res) {
        try {
            const { action, user_id, reason } = req.body;
            logger_1.logger.info('Webhook received:', { action, user_id, reason });
            switch (action) {
                case 'delete_user':
                    await this.deleteUser(user_id, reason);
                    break;
                case 'suspend_user':
                    await this.suspendUser(user_id, reason);
                    break;
                case 'activate_user':
                    await this.activateUser(user_id, reason);
                    break;
                default:
                    const response = {
                        success: false,
                        error: 'Invalid action',
                        message: `Unknown action: ${action}`,
                        timestamp: new Date().toISOString(),
                    };
                    res.status(400).json(response);
                    return;
            }
            const response = {
                success: true,
                message: `User ${action} completed successfully`,
                timestamp: new Date().toISOString(),
            };
            res.json(response);
        }
        catch (error) {
            logger_1.logger.error('Webhook processing failed:', error);
            const response = {
                success: false,
                error: 'Webhook processing failed',
                message: error instanceof Error ? error.message : 'Unable to process webhook',
                timestamp: new Date().toISOString(),
            };
            res.status(500).json(response);
        }
    }
    async deleteUser(userId, reason) {
        try {
            const devices = await storage_1.storageService.getDevicesByUserId(userId);
            for (const device of devices) {
                try {
                    (0, wireguard_1.removePeerFromServer)(device.public_key);
                    logger_1.logger.info('Removed peer from WireGuard:', {
                        deviceId: device.id,
                        publicKey: device.public_key
                    });
                }
                catch (error) {
                    logger_1.logger.warn('Failed to remove peer from WireGuard:', {
                        deviceId: device.id,
                        error
                    });
                }
            }
            await storage_1.storageService.deleteUser(userId);
            logger_1.logger.info('User deleted successfully:', {
                userId,
                reason,
                devicesDeleted: devices.length
            });
        }
        catch (error) {
            logger_1.logger.error('Failed to delete user:', { userId, error });
            throw error;
        }
    }
    async suspendUser(userId, reason) {
        try {
            const devices = await storage_1.storageService.getDevicesByUserId(userId);
            for (const device of devices) {
                if (device.is_active) {
                    try {
                        (0, wireguard_1.removePeerFromServer)(device.public_key);
                        await storage_1.storageService.updateDevice(device.id, { is_active: false });
                        logger_1.logger.info('Device suspended:', {
                            deviceId: device.id,
                            userId
                        });
                    }
                    catch (error) {
                        logger_1.logger.warn('Failed to suspend device:', {
                            deviceId: device.id,
                            error
                        });
                    }
                }
            }
            const user = await storage_1.storageService.getUser(userId);
            if (user) {
                await storage_1.storageService.updateUser(userId, {
                    is_active: false,
                    subscription_active: false
                });
            }
            logger_1.logger.info('User suspended successfully:', {
                userId,
                reason,
                devicesSuspended: devices.filter(d => d.is_active).length
            });
        }
        catch (error) {
            logger_1.logger.error('Failed to suspend user:', { userId, error });
            throw error;
        }
    }
    async activateUser(userId, reason) {
        try {
            const user = await storage_1.storageService.getUser(userId);
            if (user) {
                await storage_1.storageService.updateUser(userId, {
                    is_active: true,
                    subscription_active: true
                });
            }
            logger_1.logger.info('User activated successfully:', {
                userId,
                reason
            });
        }
        catch (error) {
            logger_1.logger.error('Failed to activate user:', { userId, error });
            throw error;
        }
    }
    async getStats(req, res) {
        try {
            const allDevices = await storage_1.storageService.getAllDevices();
            const allUsers = await storage_1.storageService.getAllDevices();
            const stats = {
                total_devices: allDevices.length,
                active_devices: allDevices.filter(d => d.is_active).length,
                inactive_devices: allDevices.filter(d => !d.is_active).length,
                total_users: allUsers.length,
                server_uptime: process.uptime(),
                timestamp: new Date().toISOString(),
            };
            const response = {
                success: true,
                data: stats,
                message: 'Statistics retrieved successfully',
                timestamp: new Date().toISOString(),
            };
            res.json(response);
        }
        catch (error) {
            logger_1.logger.error('Error getting stats:', error);
            const response = {
                success: false,
                error: 'Failed to get statistics',
                message: 'Unable to retrieve server statistics',
                timestamp: new Date().toISOString(),
            };
            res.status(500).json(response);
        }
    }
}
exports.WebhookController = WebhookController;
exports.webhookController = new WebhookController();
//# sourceMappingURL=webhook.js.map