"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deviceController = exports.DeviceController = void 0;
const storage_1 = require("../services/storage");
const logger_1 = require("../services/logger");
const wireguard_1 = require("../utils/wireguard");
const qrcode_1 = require("../utils/qrcode");
const app_1 = require("../config/app");
class DeviceController {
    async getDevices(req, res) {
        try {
            const { user_id } = req.query;
            let devices = [];
            if (req.is_admin) {
                if (user_id && typeof user_id === 'string') {
                    devices = await storage_1.storageService.getDevicesByUserId(user_id);
                }
                else {
                    devices = await storage_1.storageService.getAllDevices();
                }
            }
            else {
                if (!user_id || typeof user_id !== 'string') {
                    const response = {
                        success: false,
                        error: 'Missing user_id parameter',
                        message: 'user_id is required for device lookup',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(400).json(response);
                    return;
                }
                devices = await storage_1.storageService.getDevicesByUserId(user_id);
            }
            const wgPeers = (0, wireguard_1.getAllPeersWithStatus)();
            const devicesWithStatus = devices.map(device => {
                const wgPeer = wgPeers.find(peer => peer.publicKey === device.public_key);
                return {
                    ...device,
                    wireguard_status: {
                        is_active: wgPeer?.isActive || false,
                        last_handshake: wgPeer?.lastHandshake,
                    }
                };
            });
            const response = {
                success: true,
                data: devicesWithStatus,
                message: 'Devices retrieved successfully',
                timestamp: new Date().toISOString(),
            };
            res.json(response);
        }
        catch (error) {
            logger_1.logger.error('Error getting devices:', error);
            const response = {
                success: false,
                error: 'Failed to get devices',
                message: 'Unable to retrieve devices',
                timestamp: new Date().toISOString(),
            };
            res.status(500).json(response);
        }
    }
    async createDevice(req, res) {
        try {
            const { user_id, name, public_key } = req.body;
            const assignedIPs = await storage_1.storageService.getAssignedIPs();
            const nextIP = (0, wireguard_1.getNextAvailableIP)(assignedIPs);
            const device = await storage_1.storageService.createDevice({
                user_id,
                name,
                public_key: public_key,
                wireguard_ip: nextIP,
                is_active: true,
            });
            (0, wireguard_1.addPeerToServer)(public_key, nextIP);
            logger_1.logger.info('Device created successfully:', {
                userId: user_id,
                deviceId: device.id,
                deviceName: name,
                wireguardIP: nextIP
            });
            const response = {
                success: true,
                data: device,
                message: 'Device created successfully',
                timestamp: new Date().toISOString(),
            };
            res.status(201).json(response);
        }
        catch (error) {
            logger_1.logger.error('Error creating device:', error);
            const response = {
                success: false,
                error: 'Failed to create device',
                message: error instanceof Error ? error.message : 'Unable to create device',
                timestamp: new Date().toISOString(),
            };
            res.status(500).json(response);
        }
    }
    async generateDevice(req, res) {
        try {
            const { user_id, name } = req.body;
            const keyPair = (0, wireguard_1.generateWireGuardKeyPair)();
            const assignedIPs = await storage_1.storageService.getAssignedIPs();
            const nextIP = (0, wireguard_1.getNextAvailableIP)(assignedIPs);
            const device = await storage_1.storageService.createDevice({
                user_id,
                name,
                public_key: keyPair.publicKey,
                wireguard_ip: nextIP,
                is_active: true,
            });
            (0, wireguard_1.addPeerToServer)(keyPair.publicKey, nextIP);
            logger_1.logger.info('Device generated successfully:', {
                userId: user_id,
                deviceId: device.id,
                deviceName: name,
                wireguardIP: nextIP
            });
            const response = {
                success: true,
                data: {
                    device,
                    private_key: keyPair.privateKey,
                },
                message: 'Device generated successfully',
                timestamp: new Date().toISOString(),
            };
            res.status(201).json(response);
        }
        catch (error) {
            logger_1.logger.error('Error generating device:', error);
            const response = {
                success: false,
                error: 'Failed to generate device',
                message: error instanceof Error ? error.message : 'Unable to generate device',
                timestamp: new Date().toISOString(),
            };
            res.status(500).json(response);
        }
    }
    async updateDevice(req, res) {
        try {
            const { deviceId } = req.params;
            const updates = req.body;
            const device = await storage_1.storageService.getDevice(deviceId);
            if (!device) {
                const response = {
                    success: false,
                    error: 'Device not found',
                    message: 'Device does not exist',
                    timestamp: new Date().toISOString(),
                };
                res.status(404).json(response);
                return;
            }
            await storage_1.storageService.updateDevice(deviceId, updates);
            const response = {
                success: true,
                message: 'Device updated successfully',
                timestamp: new Date().toISOString(),
            };
            res.json(response);
        }
        catch (error) {
            logger_1.logger.error('Error updating device:', error);
            const response = {
                success: false,
                error: 'Failed to update device',
                message: 'Unable to update device',
                timestamp: new Date().toISOString(),
            };
            res.status(500).json(response);
        }
    }
    async deleteDevice(req, res) {
        try {
            const { deviceId } = req.params;
            const device = await storage_1.storageService.getDevice(deviceId);
            if (!device) {
                const response = {
                    success: false,
                    error: 'Device not found',
                    message: 'Device does not exist',
                    timestamp: new Date().toISOString(),
                };
                res.status(404).json(response);
                return;
            }
            (0, wireguard_1.removePeerFromServer)(device.public_key);
            await storage_1.storageService.deleteDevice(deviceId);
            logger_1.logger.info('Device deleted successfully:', {
                userId: device.user_id,
                deviceId,
                deviceName: device.name
            });
            const response = {
                success: true,
                message: 'Device deleted successfully',
                timestamp: new Date().toISOString(),
            };
            res.json(response);
        }
        catch (error) {
            logger_1.logger.error('Error deleting device:', error);
            const response = {
                success: false,
                error: 'Failed to delete device',
                message: 'Unable to delete device',
                timestamp: new Date().toISOString(),
            };
            res.status(500).json(response);
        }
    }
    async generateConfig(req, res) {
        try {
            const { deviceId } = req.params;
            const { private_key } = req.body;
            const device = await storage_1.storageService.getDevice(deviceId);
            if (!device) {
                const response = {
                    success: false,
                    error: 'Device not found',
                    message: 'Device does not exist',
                    timestamp: new Date().toISOString(),
                };
                res.status(404).json(response);
                return;
            }
            if (!private_key) {
                const response = {
                    success: false,
                    error: 'Private key required',
                    message: 'Device private key is required to generate configuration',
                    timestamp: new Date().toISOString(),
                };
                res.status(400).json(response);
                return;
            }
            const clientConfig = (0, wireguard_1.generateClientConfig)(private_key, device.wireguard_ip, 'YOUR_SERVER_PUBLIC_KEY', app_1.config.apiBaseUrl.replace('http://', '').replace('https://', ''), app_1.config.wireguard.serverPort);
            const qrCode = await (0, qrcode_1.generateConfigQRCode)(clientConfig);
            await storage_1.storageService.updateDevice(deviceId, { config: clientConfig });
            const response = {
                success: true,
                data: {
                    config: clientConfig,
                    qr_code: qrCode,
                    device,
                },
                message: 'Configuration generated successfully',
                timestamp: new Date().toISOString(),
            };
            res.json(response);
        }
        catch (error) {
            logger_1.logger.error('Error generating config:', error);
            const response = {
                success: false,
                error: 'Failed to generate configuration',
                message: 'Unable to generate device configuration',
                timestamp: new Date().toISOString(),
            };
            res.status(500).json(response);
        }
    }
}
exports.DeviceController = DeviceController;
exports.deviceController = new DeviceController();
//# sourceMappingURL=device.js.map