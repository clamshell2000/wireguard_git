"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isValidIP = isValidIP;
exports.generateWireGuardKeyPair = generateWireGuardKeyPair;
exports.isValidWireGuardKey = isValidWireGuardKey;
exports.generateInviteToken = generateInviteToken;
exports.addPeerToServer = addPeerToServer;
exports.removePeerFromServer = removePeerFromServer;
exports.getWireGuardStatus = getWireGuardStatus;
exports.getTrafficControlStatus = getTrafficControlStatus;
exports.syncDatabaseWithWireGuard = syncDatabaseWithWireGuard;
exports.generateClientConfig = generateClientConfig;
exports.getNextAvailableIP = getNextAvailableIP;
exports.readPeersFromConfig = readPeersFromConfig;
exports.createPeer = createPeer;
exports.updatePeer = updatePeer;
exports.deletePeer = deletePeer;
exports.getAllPeersWithStatus = getAllPeersWithStatus;
const child_process_1 = require("child_process");
const crypto_1 = require("crypto");
const fs_1 = require("fs");
function isValidIP(ip) {
    const ipRegex = /^10\.0\.0\.([2-9]|[1-9][0-9]|1[0-9][0-9]|2[0-4][0-9]|25[0-4])$/;
    return ipRegex.test(ip);
}
function sanitizeShellInput(input) {
    return input.replace(/[^A-Za-z0-9+/=.]/g, '');
}
function generateWireGuardKeyPair() {
    try {
        const privateKey = (0, child_process_1.execSync)('wg genkey', { encoding: 'utf8' }).trim();
        const publicKey = (0, child_process_1.execSync)(`echo "${privateKey}" | wg pubkey`, { encoding: 'utf8' }).trim();
        return {
            privateKey,
            publicKey
        };
    }
    catch (error) {
        throw new Error(`Failed to generate WireGuard keys: ${error}`);
    }
}
function isValidWireGuardKey(key) {
    const wireguardKeyRegex = /^[A-Za-z0-9+/]{42}[A-Za-z0-9+/=]{2}$/;
    return wireguardKeyRegex.test(key);
}
function generateInviteToken() {
    return (0, crypto_1.randomBytes)(32).toString('hex');
}
function parseBandwidth(bandwidth) {
    if (!bandwidth || bandwidth === 'unlimited') {
        return '';
    }
    const bw = bandwidth.toLowerCase();
    if (bw.endsWith('m')) {
        return bw + 'bit';
    }
    else if (bw.endsWith('g')) {
        return bw + 'bit';
    }
    else if (bw.endsWith('k')) {
        return bw + 'bit';
    }
    return bw + 'mbit';
}
function applyBandwidthLimit(clientIP, bandwidth) {
    if (!bandwidth || bandwidth === 'unlimited') {
        return;
    }
    try {
        const tcBandwidth = parseBandwidth(bandwidth);
        const classId = clientIP.split('.')[3];
        try {
            (0, child_process_1.execSync)('sudo tc qdisc show dev wg0 | grep htb', { encoding: 'utf8' });
        }
        catch {
            (0, child_process_1.execSync)('sudo tc qdisc add dev wg0 root handle 1: htb default 999', { encoding: 'utf8' });
        }
        (0, child_process_1.execSync)(`sudo tc class add dev wg0 parent 1: classid 1:${classId} htb rate ${tcBandwidth}`, { encoding: 'utf8' });
        (0, child_process_1.execSync)(`sudo tc filter add dev wg0 protocol ip parent 1:0 prio 1 u32 match ip dst ${clientIP}/32 flowid 1:${classId}`, { encoding: 'utf8' });
    }
    catch (error) {
    }
}
function removeBandwidthLimit(clientIP) {
    try {
        const classId = clientIP.split('.')[3];
        try {
            (0, child_process_1.execSync)(`sudo tc filter del dev wg0 protocol ip parent 1:0 prio 1 u32 match ip dst ${clientIP}/32`, { encoding: 'utf8' });
        }
        catch (error) {
        }
        try {
            (0, child_process_1.execSync)(`sudo tc class del dev wg0 classid 1:${classId}`, { encoding: 'utf8' });
        }
        catch (error) {
        }
    }
    catch (error) {
    }
}
function getClientIPFromPublicKey(publicKey) {
    try {
        const wgStatus = getWireGuardStatus();
        const lines = wgStatus.split('\n');
        let currentPeer = '';
        for (const line of lines) {
            const trimmedLine = line.trim();
            if (trimmedLine.startsWith('peer:')) {
                currentPeer = trimmedLine.replace('peer:', '').trim();
            }
            else if (trimmedLine.startsWith('allowed ips:') && currentPeer === publicKey) {
                const allowedIPs = trimmedLine.replace('allowed ips:', '').trim();
                const match = allowedIPs.match(/(\d+\.\d+\.\d+\.\d+)/);
                if (match && match[1]) {
                    return match[1];
                }
            }
        }
        return null;
    }
    catch (error) {
        return null;
    }
}
function addPeerToServer(publicKey, allowedIP, bandwidth) {
    if (!isValidWireGuardKey(publicKey)) {
        throw new Error('Invalid WireGuard public key format');
    }
    if (!isValidIP(allowedIP)) {
        throw new Error('Invalid IP address format');
    }
    try {
        const sanitizedPublicKey = sanitizeShellInput(publicKey);
        const sanitizedIP = sanitizeShellInput(allowedIP);
        (0, child_process_1.execSync)(`sudo wg set wg0 peer ${sanitizedPublicKey} allowed-ips ${sanitizedIP}/32`, { encoding: 'utf8' });
        if (bandwidth && bandwidth !== 'unlimited') {
            applyBandwidthLimit(allowedIP, bandwidth);
        }
        (0, child_process_1.execSync)('sudo wg-quick save wg0', { encoding: 'utf8' });
    }
    catch (error) {
        throw new Error(`Failed to add peer to WireGuard server: ${error}`);
    }
}
function removePeerFromServer(publicKey) {
    if (!isValidWireGuardKey(publicKey)) {
        throw new Error('Invalid WireGuard public key format');
    }
    try {
        const clientIP = getClientIPFromPublicKey(publicKey);
        const sanitizedPublicKey = sanitizeShellInput(publicKey);
        (0, child_process_1.execSync)(`sudo wg set wg0 peer ${sanitizedPublicKey} remove`, { encoding: 'utf8' });
        if (clientIP) {
            removeBandwidthLimit(clientIP);
        }
        (0, child_process_1.execSync)('sudo wg-quick save wg0', { encoding: 'utf8' });
    }
    catch (error) {
        throw new Error(`Failed to remove peer from WireGuard server: ${error}`);
    }
}
function getWireGuardStatus() {
    try {
        const status = (0, child_process_1.execSync)('sudo wg show wg0', { encoding: 'utf8' });
        return status;
    }
    catch (error) {
        throw new Error(`Failed to get WireGuard status: ${error}`);
    }
}
function getTrafficControlStatus() {
    try {
        const tcStatus = (0, child_process_1.execSync)('sudo tc -s class show dev wg0', { encoding: 'utf8' });
        return tcStatus;
    }
    catch (error) {
        return 'No traffic control configured';
    }
}
function syncDatabaseWithWireGuard(devices, logger) {
    try {
        const wgStatus = getWireGuardStatus();
        const wgPeers = wgStatus.match(/peer: ([A-Za-z0-9+/=]+)/g)?.map(match => match.replace('peer: ', '')) || [];
        devices.forEach(device => {
            if (!wgPeers.includes(device.publicKey)) {
                logger?.info(`Adding missing peer to WireGuard: ${device.publicKey}`);
                addPeerToServer(device.publicKey, device.wireguardIp);
            }
        });
        wgPeers.forEach(peerKey => {
            const deviceExists = devices.some(device => device.publicKey === peerKey);
            if (!deviceExists) {
                logger?.info(`Removing orphaned peer from WireGuard: ${peerKey}`);
                removePeerFromServer(peerKey);
            }
        });
        logger?.info('WireGuard synchronization completed');
    }
    catch (error) {
        throw new Error(`Failed to synchronize WireGuard: ${error}`);
    }
}
function generateClientConfig(clientPrivateKey, clientIP, serverPublicKey, serverEndpoint, serverPort) {
    return `[Interface]
PrivateKey = ${clientPrivateKey}
Address = ${clientIP}/24
DNS = 8.8.8.8

[Peer]
PublicKey = ${serverPublicKey}
Endpoint = ${serverEndpoint}:${serverPort}
AllowedIPs = 0.0.0.0/0
PersistentKeepalive = 25`;
}
function getNextAvailableIP(assignedIPs) {
    for (let i = 2; i <= 254; i++) {
        const ip = `10.0.0.${i}`;
        if (!assignedIPs.includes(ip)) {
            return ip;
        }
    }
    throw new Error('No available IP addresses in pool');
}
function readPeersFromConfig() {
    try {
        const configPath = '/etc/wireguard/wg0.conf';
        const configContent = (0, fs_1.readFileSync)(configPath, 'utf8');
        const peers = [];
        const peerSections = configContent.split('\n[Peer]').slice(1);
        peerSections.forEach((section) => {
            const lines = section.split('\n');
            const peer = {};
            lines.forEach((line) => {
                const trimmedLine = line.trim();
                if (trimmedLine.startsWith('PublicKey = ')) {
                    peer.publicKey = trimmedLine.replace('PublicKey = ', '');
                }
                else if (trimmedLine.startsWith('AllowedIPs = ')) {
                    peer.allowedIPs = trimmedLine.replace('AllowedIPs = ', '');
                }
                else if (trimmedLine.startsWith('Endpoint = ')) {
                    peer.endpoint = trimmedLine.replace('Endpoint = ', '');
                }
                else if (trimmedLine.startsWith('PersistentKeepalive = ')) {
                    peer.persistentKeepalive = parseInt(trimmedLine.replace('PersistentKeepalive = ', ''));
                }
            });
            if (peer.publicKey && peer.allowedIPs) {
                peers.push(peer);
            }
        });
        return peers;
    }
    catch (error) {
        throw new Error(`Failed to read peers from config: ${error}`);
    }
}
function createPeer(publicKey, allowedIP) {
    if (!isValidWireGuardKey(publicKey)) {
        throw new Error('Invalid WireGuard public key format');
    }
    if (!isValidIP(allowedIP)) {
        throw new Error('Invalid IP address format');
    }
    try {
        const existingPeers = readPeersFromConfig();
        const existingPeer = existingPeers.find(p => p.publicKey === publicKey);
        if (existingPeer) {
            throw new Error('Peer with this public key already exists');
        }
        addPeerToServer(publicKey, allowedIP);
        const newPeer = {
            publicKey,
            allowedIPs: `${allowedIP}/32`
        };
        return { success: true, peer: newPeer };
    }
    catch (error) {
        throw new Error(`Failed to create peer: ${error}`);
    }
}
function updatePeer(publicKey, newAllowedIP) {
    if (!isValidWireGuardKey(publicKey)) {
        throw new Error('Invalid WireGuard public key format');
    }
    if (!isValidIP(newAllowedIP)) {
        throw new Error('Invalid IP address format');
    }
    try {
        const existingPeers = readPeersFromConfig();
        const existingPeer = existingPeers.find(p => p.publicKey === publicKey);
        if (!existingPeer) {
            throw new Error('Peer not found');
        }
        removePeerFromServer(publicKey);
        addPeerToServer(publicKey, newAllowedIP);
        const updatedPeer = {
            publicKey,
            allowedIPs: `${newAllowedIP}/32`
        };
        return { success: true, peer: updatedPeer };
    }
    catch (error) {
        throw new Error(`Failed to update peer: ${error}`);
    }
}
function deletePeer(publicKey) {
    if (!isValidWireGuardKey(publicKey)) {
        throw new Error('Invalid WireGuard public key format');
    }
    try {
        const existingPeers = readPeersFromConfig();
        const existingPeer = existingPeers.find(p => p.publicKey === publicKey);
        if (!existingPeer) {
            throw new Error('Peer not found');
        }
        removePeerFromServer(publicKey);
        return { success: true, message: 'Peer deleted successfully' };
    }
    catch (error) {
        throw new Error(`Failed to delete peer: ${error}`);
    }
}
function getAllPeersWithStatus() {
    try {
        const configPeers = readPeersFromConfig();
        const wgStatus = getWireGuardStatus();
        return configPeers.map(peer => {
            const peerStatusMatch = wgStatus.match(new RegExp(`peer: ${peer.publicKey}([\\s\\S]*?)(?=peer:|$)`));
            const isActive = !!peerStatusMatch;
            let lastHandshake = undefined;
            if (peerStatusMatch && peerStatusMatch[1]) {
                const handshakeMatch = peerStatusMatch[1].match(/latest handshake: (.+)/);
                if (handshakeMatch && handshakeMatch[1]) {
                    lastHandshake = handshakeMatch[1].trim();
                }
            }
            return {
                ...peer,
                isActive,
                lastHandshake
            };
        });
    }
    catch (error) {
        throw new Error(`Failed to get peers with status: ${error}`);
    }
}
//# sourceMappingURL=wireguard.js.map