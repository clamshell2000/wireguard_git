"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.simpleController = exports.SimpleController = void 0;
const logger_1 = require("../services/logger");
const wireguard_1 = require("../utils/wireguard");
const app_1 = require("../config/app");
function getAssignedIPs() {
    try {
        const wgStatus = (0, wireguard_1.getWireGuardStatus)();
        logger_1.logger.info('WireGuard Status:', { status: wgStatus });
        const assignedIPs = [];
        const lines = wgStatus.split('\n');
        for (const line of lines) {
            const trimmedLine = line.trim();
            if (trimmedLine.startsWith('allowed ips:')) {
                const allowedIPs = trimmedLine.replace('allowed ips:', '').trim();
                if (allowedIPs !== '(none)' && allowedIPs) {
                    const match = allowedIPs.match(/(\d+\.\d+\.\d+\.\d+)/);
                    if (match && match[1]) {
                        assignedIPs.push(match[1]);
                    }
                }
            }
        }
        logger_1.logger.info('Found assigned IPs:', { assignedIPs });
        return assignedIPs;
    }
    catch (error) {
        logger_1.logger.error('Error getting assigned IPs:', error);
        return [];
    }
}
function cleanupInvalidPeers() {
    try {
        const wgStatus = (0, wireguard_1.getWireGuardStatus)();
        const lines = wgStatus.split('\n');
        const peersToClean = [];
        let currentPeer = '';
        for (const line of lines) {
            const trimmedLine = line.trim();
            if (trimmedLine.startsWith('peer:')) {
                currentPeer = trimmedLine.replace('peer:', '').trim();
            }
            else if (trimmedLine.startsWith('allowed ips:') && currentPeer) {
                const allowedIPs = trimmedLine.replace('allowed ips:', '').trim();
                if (allowedIPs === '(none)') {
                    peersToClean.push(currentPeer);
                }
                currentPeer = '';
            }
        }
        for (const peerKey of peersToClean) {
            try {
                logger_1.logger.info('Cleaning up peer with no allowed IPs:', { publicKey: peerKey });
                (0, wireguard_1.removePeerFromServer)(peerKey);
            }
            catch (error) {
                logger_1.logger.error('Failed to clean up peer:', { publicKey: peerKey, error });
            }
        }
        return peersToClean;
    }
    catch (error) {
        logger_1.logger.error('Error cleaning up invalid peers:', error);
        return [];
    }
}
function generateClientConfigWithBandwidth(clientPrivateKey, clientIP, serverPublicKey, serverEndpoint, serverPort, bandwidth) {
    let config = `[Interface]
PrivateKey = ${clientPrivateKey}
Address = ${clientIP}/24
DNS = 8.8.8.8`;
    if (bandwidth && bandwidth !== 'unlimited') {
        config += `\n# Bandwidth limit: ${bandwidth}`;
    }
    config += `\n\n[Peer]
PublicKey = ${serverPublicKey}
Endpoint = ${serverEndpoint}:${serverPort}
AllowedIPs = 0.0.0.0/0
PersistentKeepalive = 25`;
    return config;
}
class SimpleController {
    async createPeer(req, res) {
        try {
            const { name = 'WireGuard Device', bandwidth = 'unlimited' } = req.body;
            const keyPair = (0, wireguard_1.generateWireGuardKeyPair)();
            logger_1.logger.info('Generated key pair:', { publicKey: keyPair.publicKey });
            const assignedIPs = getAssignedIPs();
            const clientIP = (0, wireguard_1.getNextAvailableIP)(assignedIPs);
            logger_1.logger.info('Selected IP for new peer:', { clientIP, assignedIPs });
            try {
                (0, wireguard_1.addPeerToServer)(keyPair.publicKey, clientIP, bandwidth);
                logger_1.logger.info('Successfully added peer to WireGuard server with bandwidth control:', {
                    publicKey: keyPair.publicKey,
                    clientIP,
                    bandwidth
                });
            }
            catch (wgError) {
                logger_1.logger.error('Failed to add peer to WireGuard server:', wgError);
                throw new Error(`WireGuard add peer failed: ${wgError}`);
            }
            const updatedStatus = (0, wireguard_1.getWireGuardStatus)();
            if (!updatedStatus.includes(keyPair.publicKey)) {
                throw new Error('Peer was not found in WireGuard status after adding');
            }
            const clientConfig = generateClientConfigWithBandwidth(keyPair.privateKey, clientIP, app_1.config.wireguard.serverPublicKey, app_1.config.wireguard.serverEndpoint, app_1.config.wireguard.serverPort, bandwidth);
            logger_1.logger.info('Peer created successfully:', {
                name,
                publicKey: keyPair.publicKey,
                clientIP,
                bandwidth
            });
            const response = {
                success: true,
                data: {
                    public_key: keyPair.publicKey,
                    private_key: keyPair.privateKey,
                    client_ip: clientIP,
                    bandwidth: bandwidth,
                    config: clientConfig,
                },
                message: 'Peer created successfully',
                timestamp: new Date().toISOString(),
            };
            res.status(201).json(response);
        }
        catch (error) {
            logger_1.logger.error('Error creating peer:', error);
            const response = {
                success: false,
                error: 'Failed to create peer',
                message: error instanceof Error ? error.message : 'Unable to create peer',
                timestamp: new Date().toISOString(),
            };
            res.status(500).json(response);
        }
    }
    async deletePeer(req, res) {
        try {
            const { public_key } = req.body;
            if (!public_key) {
                const response = {
                    success: false,
                    error: 'Missing public_key',
                    message: 'public_key is required',
                    timestamp: new Date().toISOString(),
                };
                res.status(400).json(response);
                return;
            }
            const currentStatus = (0, wireguard_1.getWireGuardStatus)();
            if (!currentStatus.includes(public_key)) {
                logger_1.logger.warn('Peer not found in WireGuard status:', { publicKey: public_key });
            }
            try {
                (0, wireguard_1.removePeerFromServer)(public_key);
                logger_1.logger.info('Successfully removed peer from WireGuard server with bandwidth cleanup');
            }
            catch (wgError) {
                logger_1.logger.error('Failed to remove peer from WireGuard server:', wgError);
                throw new Error(`WireGuard remove peer failed: ${wgError}`);
            }
            const updatedStatus = (0, wireguard_1.getWireGuardStatus)();
            if (updatedStatus.includes(public_key)) {
                throw new Error('Peer still found in WireGuard status after removal');
            }
            logger_1.logger.info('Peer deleted successfully:', { publicKey: public_key });
            const response = {
                success: true,
                message: 'Peer deleted successfully',
                timestamp: new Date().toISOString(),
            };
            res.json(response);
        }
        catch (error) {
            logger_1.logger.error('Error deleting peer:', error);
            const response = {
                success: false,
                error: 'Failed to delete peer',
                message: error instanceof Error ? error.message : 'Unable to delete peer',
                timestamp: new Date().toISOString(),
            };
            res.status(500).json(response);
        }
    }
    async debug(req, res) {
        try {
            const wgStatus = (0, wireguard_1.getWireGuardStatus)();
            const tcStatus = (0, wireguard_1.getTrafficControlStatus)();
            const assignedIPs = getAssignedIPs();
            const cleanedPeers = cleanupInvalidPeers();
            const response = {
                success: true,
                data: {
                    wireguard_status: wgStatus,
                    traffic_control_status: tcStatus,
                    assigned_ips: assignedIPs,
                    cleaned_peers: cleanedPeers,
                    next_available_ip: (0, wireguard_1.getNextAvailableIP)(assignedIPs)
                },
                message: 'Debug information retrieved',
                timestamp: new Date().toISOString(),
            };
            res.json(response);
        }
        catch (error) {
            logger_1.logger.error('Error getting debug info:', error);
            const response = {
                success: false,
                error: 'Failed to get debug info',
                message: error instanceof Error ? error.message : 'Unable to get debug info',
                timestamp: new Date().toISOString(),
            };
            res.status(500).json(response);
        }
    }
}
exports.SimpleController = SimpleController;
exports.simpleController = new SimpleController();
//# sourceMappingURL=simple.js.map