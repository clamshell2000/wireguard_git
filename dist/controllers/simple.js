"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.simpleController = exports.SimpleController = void 0;
const logger_1 = require("../services/logger");
const wireguard_1 = require("../utils/wireguard");
const app_1 = require("../config/app");
class SimpleController {
    async createPeer(req, res) {
        try {
            const { name = 'WireGuard Device' } = req.body;
            const keyPair = (0, wireguard_1.generateWireGuardKeyPair)();
            logger_1.logger.info('Generated key pair:', { publicKey: keyPair.publicKey });
            const assignedIPs = (0, wireguard_1.getAssignedIPs)();
            const clientIP = (0, wireguard_1.getNextAvailableIP)(assignedIPs);
            logger_1.logger.info('Selected IP for new peer:', { clientIP, assignedIPs });
            try {
                (0, wireguard_1.addPeerToServer)(keyPair.publicKey, clientIP);
                logger_1.logger.info('Successfully added peer to WireGuard server:', {
                    publicKey: keyPair.publicKey,
                    clientIP
                });
            }
            catch (wgError) {
                logger_1.logger.error('Failed to add peer to WireGuard server:', wgError);
                throw new Error(`WireGuard add peer failed: ${wgError}`);
            }
            logger_1.logger.info('Peer created without automatic limits - central server will manage:', {
                clientIP,
                note: 'Bandwidth and data limits will be applied by central server when needed'
            });
            const updatedStatus = (0, wireguard_1.getWireGuardStatus)();
            if (!updatedStatus.includes(keyPair.publicKey)) {
                throw new Error('Peer was not found in WireGuard status after adding');
            }
            const clientConfig = (0, wireguard_1.generateClientConfig)(keyPair.privateKey, clientIP, app_1.config.wireguard.serverPublicKey, app_1.config.wireguard.serverEndpoint, app_1.config.wireguard.serverPort);
            logger_1.logger.info('Peer created successfully:', {
                name,
                publicKey: keyPair.publicKey,
                clientIP,
                note: 'No automatic limits applied - central server will manage'
            });
            const response = {
                success: true,
                data: {
                    public_key: keyPair.publicKey,
                    private_key: keyPair.privateKey,
                    client_ip: clientIP,
                    config: clientConfig,
                    bandwidth_limit_mbps: 0,
                    monthly_data_limit_gb: 0,
                    current_month_usage_gb: 0,
                },
                message: `Peer created successfully without automatic limits - central server will manage bandwidth and data limits`,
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
            let peerIP;
            try {
                const currentStatus = (0, wireguard_1.getWireGuardStatus)();
                const lines = currentStatus.split('\n');
                let foundPeer = false;
                for (const line of lines) {
                    if (line.includes(public_key)) {
                        foundPeer = true;
                        continue;
                    }
                    if (foundPeer && line.trim().startsWith('allowed ips:')) {
                        const match = line.match(/(\d+\.\d+\.\d+\.\d+)/);
                        if (match && match[1]) {
                            peerIP = match[1];
                        }
                        break;
                    }
                }
            }
            catch (error) {
                logger_1.logger.warn('Could not determine peer IP for cleanup:', error);
            }
            const currentStatus = (0, wireguard_1.getWireGuardStatus)();
            if (!currentStatus.includes(public_key)) {
                logger_1.logger.warn('Peer not found in WireGuard status:', { publicKey: public_key });
            }
            try {
                (0, wireguard_1.removePeerFromServer)(public_key);
                logger_1.logger.info('Successfully removed peer from WireGuard server');
            }
            catch (wgError) {
                logger_1.logger.error('Failed to remove peer from WireGuard server:', wgError);
                throw new Error(`WireGuard remove peer failed: ${wgError}`);
            }
            if (peerIP) {
                try {
                    (0, wireguard_1.removeBandwidthLimit)(peerIP);
                    logger_1.logger.info('Removed bandwidth limit for peer:', { peerIP });
                }
                catch (bandwidthError) {
                    logger_1.logger.warn('Failed to remove bandwidth limit (peer still deleted):', bandwidthError);
                }
                try {
                    (0, wireguard_1.removeMonthlyDataTracking)(peerIP);
                    logger_1.logger.info('Removed monthly data tracking for peer:', { peerIP });
                }
                catch (dataError) {
                    logger_1.logger.warn('Failed to remove monthly data tracking (peer still deleted):', dataError);
                }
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
    async updateBandwidth(req, res) {
        try {
            const { public_key, client_ip, limit_mbps } = req.body;
            if (!public_key && !client_ip) {
                const response = {
                    success: false,
                    client_ip: '',
                    old_limit_mbps: 0,
                    new_limit_mbps: 0,
                    message: 'Either public_key or client_ip is required',
                    timestamp: new Date().toISOString(),
                };
                res.status(400).json(response);
                return;
            }
            if (!limit_mbps || limit_mbps <= 0 || limit_mbps > 1000) {
                const response = {
                    success: false,
                    client_ip: client_ip || '',
                    old_limit_mbps: 0,
                    new_limit_mbps: 0,
                    message: 'limit_mbps must be between 1 and 1000',
                    timestamp: new Date().toISOString(),
                };
                res.status(400).json(response);
                return;
            }
            let peerIP = client_ip;
            if (!peerIP && public_key) {
                try {
                    const currentStatus = (0, wireguard_1.getWireGuardStatus)();
                    const lines = currentStatus.split('\n');
                    let foundPeer = false;
                    for (const line of lines) {
                        if (line.includes(public_key)) {
                            foundPeer = true;
                            continue;
                        }
                        if (foundPeer && line.trim().startsWith('allowed ips:')) {
                            const match = line.match(/(\d+\.\d+\.\d+\.\d+)/);
                            if (match && match[1]) {
                                peerIP = match[1];
                            }
                            break;
                        }
                    }
                }
                catch (error) {
                    logger_1.logger.error('Error finding peer IP:', error);
                }
            }
            if (!peerIP) {
                const response = {
                    success: false,
                    client_ip: '',
                    old_limit_mbps: 0,
                    new_limit_mbps: 0,
                    message: 'Could not find peer IP address',
                    timestamp: new Date().toISOString(),
                };
                res.status(404).json(response);
                return;
            }
            const oldLimitMbps = (0, wireguard_1.getBandwidthLimit)(peerIP);
            logger_1.logger.info('Updating bandwidth limit:', {
                publicKey: public_key,
                clientIP: peerIP,
                oldLimitMbps,
                newLimitMbps: limit_mbps
            });
            try {
                (0, wireguard_1.updateBandwidthLimit)(peerIP, limit_mbps);
                logger_1.logger.info('Successfully updated bandwidth limit');
            }
            catch (updateError) {
                logger_1.logger.error('Failed to update bandwidth limit:', updateError);
                throw new Error(`Bandwidth update failed: ${updateError}`);
            }
            logger_1.logger.info('Bandwidth limit updated successfully:', {
                clientIP: peerIP,
                oldLimitMbps,
                newLimitMbps: limit_mbps
            });
            const response = {
                success: true,
                client_ip: peerIP,
                old_limit_mbps: oldLimitMbps,
                new_limit_mbps: limit_mbps,
                message: 'Bandwidth limit updated successfully',
                timestamp: new Date().toISOString(),
            };
            res.json(response);
        }
        catch (error) {
            logger_1.logger.error('Error updating bandwidth limit:', error);
            const response = {
                success: false,
                client_ip: '',
                old_limit_mbps: 0,
                new_limit_mbps: 0,
                message: error instanceof Error ? error.message : 'Failed to update bandwidth limit',
                timestamp: new Date().toISOString(),
            };
            res.status(500).json(response);
        }
    }
    async listBandwidthLimits(req, res) {
        try {
            logger_1.logger.info('Fetching bandwidth limits for all peers');
            const peerLimits = (0, wireguard_1.listPeerBandwidthLimits)();
            const enhancedLimits = peerLimits.map(peer => {
                let publicKey;
                try {
                    const currentStatus = (0, wireguard_1.getWireGuardStatus)();
                    const lines = currentStatus.split('\n');
                    for (let i = 0; i < lines.length; i++) {
                        const line = lines[i];
                        if (line.trim().startsWith('peer:')) {
                            const keyMatch = line.match(/peer:\s*(\S+)/);
                            if (keyMatch && keyMatch[1]) {
                                for (let j = i + 1; j < Math.min(i + 5, lines.length); j++) {
                                    const nextLine = lines[j];
                                    if (nextLine.trim().startsWith('allowed ips:') && nextLine.includes(peer.ip)) {
                                        publicKey = keyMatch[1];
                                        break;
                                    }
                                }
                            }
                        }
                    }
                }
                catch (error) {
                }
                return {
                    ip: peer.ip,
                    limit_mbps: peer.limitMB,
                    public_key: publicKey
                };
            });
            logger_1.logger.info('Successfully fetched bandwidth limits:', { count: enhancedLimits.length });
            const response = {
                success: true,
                peer_limits: enhancedLimits,
                message: `Found ${enhancedLimits.length} peers with bandwidth limits`,
                timestamp: new Date().toISOString(),
            };
            res.json(response);
        }
        catch (error) {
            logger_1.logger.error('Error listing bandwidth limits:', error);
            const response = {
                success: false,
                peer_limits: [],
                message: error instanceof Error ? error.message : 'Failed to list bandwidth limits',
                timestamp: new Date().toISOString(),
            };
            res.status(500).json(response);
        }
    }
    async updateMonthlyDataLimit(req, res) {
        try {
            const { public_key, client_ip, monthly_limit_gb } = req.body;
            if (!public_key && !client_ip) {
                const response = {
                    success: false,
                    client_ip: '',
                    old_limit_gb: 0,
                    new_limit_gb: 0,
                    current_usage_gb: 0,
                    usage_percentage: 0,
                    message: 'Either public_key or client_ip is required',
                    timestamp: new Date().toISOString(),
                };
                res.status(400).json(response);
                return;
            }
            if (!monthly_limit_gb || monthly_limit_gb <= 0 || monthly_limit_gb > 100) {
                const response = {
                    success: false,
                    client_ip: client_ip || '',
                    old_limit_gb: 0,
                    new_limit_gb: 0,
                    current_usage_gb: 0,
                    usage_percentage: 0,
                    message: 'monthly_limit_gb must be between 1 and 100',
                    timestamp: new Date().toISOString(),
                };
                res.status(400).json(response);
                return;
            }
            let peerIP = client_ip;
            if (!peerIP && public_key) {
                try {
                    const currentStatus = (0, wireguard_1.getWireGuardStatus)();
                    const lines = currentStatus.split('\n');
                    let foundPeer = false;
                    for (const line of lines) {
                        if (line.includes(public_key)) {
                            foundPeer = true;
                            continue;
                        }
                        if (foundPeer && line.trim().startsWith('allowed ips:')) {
                            const match = line.match(/(\d+\.\d+\.\d+\.\d+)/);
                            if (match && match[1]) {
                                peerIP = match[1];
                            }
                            break;
                        }
                    }
                }
                catch (error) {
                    logger_1.logger.error('Error finding peer IP:', error);
                }
            }
            if (!peerIP) {
                const response = {
                    success: false,
                    client_ip: '',
                    old_limit_gb: 0,
                    new_limit_gb: 0,
                    current_usage_gb: 0,
                    usage_percentage: 0,
                    message: 'Could not find peer IP address',
                    timestamp: new Date().toISOString(),
                };
                res.status(404).json(response);
                return;
            }
            let oldLimitGB = app_1.config.wireguard.defaultMonthlyDataLimitGB;
            let currentUsageGB = 0;
            try {
                const currentUsage = (0, wireguard_1.getPeerMonthlyDataUsage)(peerIP);
                oldLimitGB = currentUsage.monthlyLimitGB;
                currentUsageGB = currentUsage.currentUsageGB;
            }
            catch (error) {
                logger_1.logger.warn('Could not get current usage, using defaults:', error);
            }
            logger_1.logger.info('Updating monthly data limit:', {
                publicKey: public_key,
                clientIP: peerIP,
                oldLimitGB,
                newLimitGB: monthly_limit_gb
            });
            try {
                (0, wireguard_1.updateMonthlyDataLimit)(peerIP, monthly_limit_gb);
                logger_1.logger.info('Successfully updated monthly data limit');
            }
            catch (updateError) {
                logger_1.logger.error('Failed to update monthly data limit:', updateError);
                throw new Error(`Monthly data limit update failed: ${updateError}`);
            }
            const updatedUsage = (0, wireguard_1.getPeerMonthlyDataUsage)(peerIP);
            logger_1.logger.info('Monthly data limit updated successfully:', {
                clientIP: peerIP,
                oldLimitGB,
                newLimitGB: monthly_limit_gb,
                currentUsageGB: updatedUsage.currentUsageGB,
                usagePercentage: updatedUsage.usagePercentage
            });
            const response = {
                success: true,
                client_ip: peerIP,
                old_limit_gb: oldLimitGB,
                new_limit_gb: monthly_limit_gb,
                current_usage_gb: updatedUsage.currentUsageGB,
                usage_percentage: updatedUsage.usagePercentage,
                message: 'Monthly data limit updated successfully',
                timestamp: new Date().toISOString(),
            };
            res.json(response);
        }
        catch (error) {
            logger_1.logger.error('Error updating monthly data limit:', error);
            const response = {
                success: false,
                client_ip: '',
                old_limit_gb: 0,
                new_limit_gb: 0,
                current_usage_gb: 0,
                usage_percentage: 0,
                message: error instanceof Error ? error.message : 'Failed to update monthly data limit',
                timestamp: new Date().toISOString(),
            };
            res.status(500).json(response);
        }
    }
    async getPeerDataUsage(req, res) {
        try {
            const { peerIP } = req.params;
            if (!peerIP) {
                const response = {
                    success: false,
                    data_usage: {},
                    message: 'Peer IP is required',
                    timestamp: new Date().toISOString(),
                };
                res.status(400).json(response);
                return;
            }
            logger_1.logger.info('Fetching data usage for peer:', { peerIP });
            const dataUsage = (0, wireguard_1.getPeerMonthlyDataUsage)(peerIP);
            let publicKey;
            try {
                const currentStatus = (0, wireguard_1.getWireGuardStatus)();
                const lines = currentStatus.split('\n');
                for (let i = 0; i < lines.length; i++) {
                    const line = lines[i];
                    if (line.trim().startsWith('peer:')) {
                        const keyMatch = line.match(/peer:\s*(\S+)/);
                        if (keyMatch && keyMatch[1]) {
                            for (let j = i + 1; j < Math.min(i + 5, lines.length); j++) {
                                const nextLine = lines[j];
                                if (nextLine.trim().startsWith('allowed ips:') && nextLine.includes(peerIP)) {
                                    publicKey = keyMatch[1];
                                    break;
                                }
                            }
                        }
                    }
                }
            }
            catch (error) {
            }
            logger_1.logger.info('Successfully fetched peer data usage:', { peerIP, dataUsage });
            const response = {
                success: true,
                data_usage: {
                    peer_ip: peerIP,
                    public_key: publicKey,
                    monthly_limit_gb: dataUsage.monthlyLimitGB,
                    current_usage_gb: dataUsage.currentUsageGB,
                    usage_percentage: dataUsage.usagePercentage,
                    bytes_rx: 0,
                    bytes_tx: 0,
                    total_bytes: dataUsage.currentUsageGB * 1024 * 1024 * 1024,
                    reset_date: dataUsage.resetDate,
                    is_limit_exceeded: dataUsage.isLimitExceeded
                },
                message: 'Data usage retrieved successfully',
                timestamp: new Date().toISOString(),
            };
            res.json(response);
        }
        catch (error) {
            logger_1.logger.error('Error fetching peer data usage:', error);
            const response = {
                success: false,
                data_usage: {},
                message: error instanceof Error ? error.message : 'Failed to fetch data usage',
                timestamp: new Date().toISOString(),
            };
            res.status(500).json(response);
        }
    }
    async listAllDataUsage(req, res) {
        try {
            logger_1.logger.info('Fetching data usage for all peers');
            const allUsage = (0, wireguard_1.getAllPeersMonthlyDataUsage)();
            logger_1.logger.info('Successfully fetched all data usage:', { count: allUsage.length });
            const response = {
                success: true,
                data_usage: allUsage.map(usage => ({
                    peer_ip: usage.peerIP,
                    public_key: usage.publicKey,
                    monthly_limit_gb: usage.monthlyLimitGB,
                    current_usage_gb: usage.currentUsageGB,
                    usage_percentage: usage.usagePercentage,
                    bytes_rx: 0,
                    bytes_tx: 0,
                    total_bytes: usage.currentUsageGB * 1024 * 1024 * 1024,
                    reset_date: usage.resetDate,
                    is_limit_exceeded: usage.isLimitExceeded
                })),
                message: `Found ${allUsage.length} peers with data usage tracking`,
                timestamp: new Date().toISOString(),
            };
            res.json(response);
        }
        catch (error) {
            logger_1.logger.error('Error listing all data usage:', error);
            const response = {
                success: false,
                data_usage: [],
                message: error instanceof Error ? error.message : 'Failed to list data usage',
                timestamp: new Date().toISOString(),
            };
            res.status(500).json(response);
        }
    }
}
exports.SimpleController = SimpleController;
exports.simpleController = new SimpleController();
//# sourceMappingURL=simple.js.map