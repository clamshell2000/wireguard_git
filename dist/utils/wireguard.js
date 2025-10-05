"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isValidIP = isValidIP;
exports.generateWireGuardKeyPair = generateWireGuardKeyPair;
exports.isValidWireGuardKey = isValidWireGuardKey;
exports.generateInviteToken = generateInviteToken;
exports.addPeerToServer = addPeerToServer;
exports.removePeerFromServer = removePeerFromServer;
exports.getWireGuardStatus = getWireGuardStatus;
exports.generateClientConfig = generateClientConfig;
exports.getNextAvailableIP = getNextAvailableIP;
exports.isValidCIDR = isValidCIDR;
exports.calculateAllowedIPs = calculateAllowedIPs;
exports.backupWireGuardConfig = backupWireGuardConfig;
exports.restoreWireGuardConfig = restoreWireGuardConfig;
exports.updatePeerAllowedIPs = updatePeerAllowedIPs;
exports.reloadWireGuardConfig = reloadWireGuardConfig;
exports.applyBandwidthLimit = applyBandwidthLimit;
exports.removeBandwidthLimit = removeBandwidthLimit;
exports.updateBandwidthLimit = updateBandwidthLimit;
exports.getBandwidthLimit = getBandwidthLimit;
exports.getAssignedIPs = getAssignedIPs;
exports.listPeerBandwidthLimits = listPeerBandwidthLimits;
exports.applyDefaultBandwidthLimit = applyDefaultBandwidthLimit;
exports.initializeMonthlyDataTracking = initializeMonthlyDataTracking;
exports.updateMonthlyDataUsage = updateMonthlyDataUsage;
exports.getPeerMonthlyDataUsage = getPeerMonthlyDataUsage;
exports.updateMonthlyDataLimit = updateMonthlyDataLimit;
exports.getAllPeersMonthlyDataUsage = getAllPeersMonthlyDataUsage;
exports.removeMonthlyDataTracking = removeMonthlyDataTracking;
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
function addPeerToServer(publicKey, allowedIP) {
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
        const sanitizedPublicKey = sanitizeShellInput(publicKey);
        (0, child_process_1.execSync)(`sudo wg set wg0 peer ${sanitizedPublicKey} remove`, { encoding: 'utf8' });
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
function generateClientConfig(clientPrivateKey, clientIP, serverPublicKey, serverEndpoint, serverPort) {
    return `[Interface]
PrivateKey = ${clientPrivateKey}
Address = ${clientIP}/24
DNS = 1.1.1.1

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
function isValidCIDR(cidr) {
    const singleIPRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    const cidrRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\/(?:[0-9]|[1-2][0-9]|3[0-2])$/;
    if (/[a-zA-Z]/.test(cidr)) {
        return false;
    }
    return singleIPRegex.test(cidr) || cidrRegex.test(cidr);
}
function normalizeToCIDR(ip) {
    if (ip.includes('/')) {
        return ip;
    }
    return `${ip}/32`;
}
function calculateAllowedIPs(includeIPs = [], excludeIPs = []) {
    let allowedIPs = new Set(['0.0.0.0/0']);
    includeIPs.forEach(ip => {
        if (isValidCIDR(ip)) {
            allowedIPs.add(normalizeToCIDR(ip));
        }
    });
    excludeIPs.forEach(ip => {
        if (isValidCIDR(ip)) {
            const normalizedIP = normalizeToCIDR(ip);
            allowedIPs.delete(normalizedIP);
            if (normalizedIP === '0.0.0.0/0') {
                allowedIPs.delete('0.0.0.0/0');
            }
        }
    });
    return Array.from(allowedIPs);
}
function backupWireGuardConfig() {
    const configPath = '/etc/wireguard/wg0.conf';
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = `/etc/wireguard/wg0.conf.backup-${timestamp}`;
    try {
        if (!(0, fs_1.existsSync)(configPath)) {
            throw new Error('WireGuard config file not found');
        }
        (0, fs_1.copyFileSync)(configPath, backupPath);
        return backupPath;
    }
    catch (error) {
        throw new Error(`Failed to backup WireGuard config: ${error}`);
    }
}
function restoreWireGuardConfig(backupPath) {
    const configPath = '/etc/wireguard/wg0.conf';
    try {
        if (!(0, fs_1.existsSync)(backupPath)) {
            throw new Error('Backup file not found');
        }
        (0, fs_1.copyFileSync)(backupPath, configPath);
    }
    catch (error) {
        throw new Error(`Failed to restore WireGuard config: ${error}`);
    }
}
function updatePeerAllowedIPs(publicKey, allowedIPs) {
    const configPath = '/etc/wireguard/wg0.conf';
    if (!isValidWireGuardKey(publicKey)) {
        throw new Error('Invalid WireGuard public key format');
    }
    const invalidIPs = allowedIPs.filter(ip => !isValidCIDR(ip));
    if (invalidIPs.length > 0) {
        throw new Error(`Invalid CIDR format(s): ${invalidIPs.join(', ')}`);
    }
    try {
        const configContent = (0, fs_1.readFileSync)(configPath, 'utf8');
        const lines = configContent.split('\n');
        let updatedLines = [];
        let inTargetPeer = false;
        let peerFound = false;
        let allowedIPsUpdated = false;
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            if (line === '[Peer]') {
                inTargetPeer = false;
                updatedLines.push(lines[i]);
                continue;
            }
            if (inTargetPeer === false && line.startsWith('PublicKey =')) {
                const peerPublicKey = line.split('=')[1].trim();
                if (peerPublicKey === publicKey) {
                    inTargetPeer = true;
                    peerFound = true;
                }
                updatedLines.push(lines[i]);
                continue;
            }
            if (inTargetPeer && line.startsWith('AllowedIPs =')) {
                const allowedIPsLine = `AllowedIPs = ${allowedIPs.join(', ')}`;
                updatedLines.push(allowedIPsLine);
                allowedIPsUpdated = true;
                continue;
            }
            if (line.startsWith('[') && line !== '[Peer]') {
                inTargetPeer = false;
            }
            updatedLines.push(lines[i]);
        }
        if (!peerFound) {
            throw new Error(`Peer with public key ${publicKey} not found in config`);
        }
        if (!allowedIPsUpdated) {
            throw new Error(`AllowedIPs line not found for peer ${publicKey}`);
        }
        const updatedConfig = updatedLines.join('\n');
        (0, fs_1.writeFileSync)(configPath, updatedConfig, 'utf8');
    }
    catch (error) {
        throw new Error(`Failed to update peer AllowedIPs: ${error}`);
    }
}
function reloadWireGuardConfig(backupPath) {
    try {
        (0, child_process_1.execSync)('sudo wg-quick strip wg0 > /tmp/wg0.stripped.conf 2>/dev/null', { encoding: 'utf8' });
        (0, child_process_1.execSync)('sudo wg syncconf wg0 /tmp/wg0.stripped.conf', { encoding: 'utf8' });
        (0, child_process_1.execSync)('rm -f /tmp/wg0.stripped.conf', { encoding: 'utf8' });
    }
    catch (error) {
        if (backupPath) {
            try {
                restoreWireGuardConfig(backupPath);
                (0, child_process_1.execSync)('sudo wg-quick strip wg0 > /tmp/wg0.stripped.conf 2>/dev/null', { encoding: 'utf8' });
                (0, child_process_1.execSync)('sudo wg syncconf wg0 /tmp/wg0.stripped.conf', { encoding: 'utf8' });
                (0, child_process_1.execSync)('rm -f /tmp/wg0.stripped.conf', { encoding: 'utf8' });
            }
            catch (rollbackError) {
                throw new Error(`Failed to reload config AND rollback failed: ${error}. Rollback error: ${rollbackError}`);
            }
            throw new Error(`Failed to reload WireGuard config, rolled back to backup: ${error}`);
        }
        throw new Error(`Failed to reload WireGuard config: ${error}`);
    }
}
function convertMbpsToTcRate(mbps) {
    return `${mbps}mbit`;
}
function getTcClassId(peerIP) {
    const lastOctet = parseInt(peerIP.split('.')[3]);
    const classId = lastOctet + 100;
    return `1:${classId}`;
}
function applyBandwidthLimit(peerIP, limitMbps) {
    if (!isValidIP(peerIP)) {
        throw new Error('Invalid peer IP address');
    }
    if (limitMbps <= 0 || limitMbps > 1000) {
        throw new Error('Bandwidth limit must be between 1Mbps and 1000Mbps');
    }
    try {
        const tcRate = convertMbpsToTcRate(limitMbps);
        const classId = getTcClassId(peerIP);
        try {
            (0, child_process_1.execSync)('sudo tc qdisc add dev wg0 root handle 1: htb default 999', { encoding: 'utf8' });
        }
        catch (error) {
        }
        (0, child_process_1.execSync)(`sudo tc class add dev wg0 parent 1: classid ${classId} htb rate ${tcRate} ceil ${tcRate}`, { encoding: 'utf8' });
        (0, child_process_1.execSync)(`sudo tc filter add dev wg0 protocol ip parent 1:0 prio 1 u32 match ip dst ${peerIP}/32 flowid ${classId}`, { encoding: 'utf8' });
        (0, child_process_1.execSync)(`sudo tc filter add dev wg0 protocol ip parent 1:0 prio 1 u32 match ip src ${peerIP}/32 flowid ${classId}`, { encoding: 'utf8' });
        try {
            (0, child_process_1.execSync)('sudo tc qdisc add dev wg0 handle ffff: ingress', { encoding: 'utf8' });
        }
        catch (error) {
        }
        (0, child_process_1.execSync)(`sudo tc filter add dev wg0 parent ffff: protocol ip prio 1 u32 match ip src 0.0.0.0/0 match ip dst ${peerIP}/32 police rate ${tcRate} burst 10k drop flowid :1`, { encoding: 'utf8' });
    }
    catch (error) {
        throw new Error(`Failed to apply bandwidth limit: ${error}`);
    }
}
function removeBandwidthLimit(peerIP) {
    if (!isValidIP(peerIP)) {
        throw new Error('Invalid peer IP address');
    }
    try {
        const classId = getTcClassId(peerIP);
        try {
            const ingressFilters = (0, child_process_1.execSync)(`sudo tc filter show dev wg0 parent ffff: | grep -B2 -A2 "${peerIP}"`, { encoding: 'utf8' });
            if (ingressFilters) {
                const filterHandles = ingressFilters.match(/filter.*fh ([a-f0-9:]+)/g);
                if (filterHandles) {
                    filterHandles.forEach(handle => {
                        const fh = handle.match(/fh ([a-f0-9:]+)/)?.[1];
                        if (fh) {
                            try {
                                (0, child_process_1.execSync)(`sudo tc filter del dev wg0 parent ffff: handle ${fh} prio 1 protocol ip u32`, { encoding: 'utf8' });
                            }
                            catch (e) {
                            }
                        }
                    });
                }
            }
        }
        catch (error) {
        }
        try {
            (0, child_process_1.execSync)(`sudo tc filter del dev wg0 protocol ip parent 1:0 prio 1 u32 match ip dst ${peerIP}/32`, { encoding: 'utf8' });
        }
        catch (error) {
        }
        try {
            (0, child_process_1.execSync)(`sudo tc filter del dev wg0 protocol ip parent 1:0 prio 1 u32 match ip src ${peerIP}/32`, { encoding: 'utf8' });
        }
        catch (error) {
        }
        try {
            (0, child_process_1.execSync)(`sudo tc class del dev wg0 classid ${classId}`, { encoding: 'utf8' });
        }
        catch (error) {
        }
    }
    catch (error) {
        throw new Error(`Failed to remove bandwidth limit: ${error}`);
    }
}
function updateBandwidthLimit(peerIP, newLimitMbps) {
    try {
        removeBandwidthLimit(peerIP);
        applyBandwidthLimit(peerIP, newLimitMbps);
    }
    catch (error) {
        throw new Error(`Failed to update bandwidth limit: ${error}`);
    }
}
function getBandwidthLimit(peerIP) {
    if (!isValidIP(peerIP)) {
        throw new Error('Invalid peer IP address');
    }
    try {
        const classId = getTcClassId(peerIP);
        const output = (0, child_process_1.execSync)(`sudo tc class show dev wg0 classid ${classId}`, { encoding: 'utf8' });
        if (output.trim() === '') {
            return 0;
        }
        const match = output.match(/rate (\d+)([MK]?)bit/);
        if (match) {
            const rate = parseInt(match[1]);
            const unit = match[2];
            if (unit === 'M') {
                return rate;
            }
            else if (unit === 'K') {
                return Math.round(rate / 1000);
            }
            else {
                return Math.round(rate / 1000000);
            }
        }
        return 0;
    }
    catch (error) {
        return 0;
    }
}
function getAssignedIPs() {
    try {
        const wgStatus = getWireGuardStatus();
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
        return assignedIPs;
    }
    catch (error) {
        return [];
    }
}
function listPeerBandwidthLimits() {
    try {
        const assignedIPs = getAssignedIPs();
        const peerLimits = assignedIPs.map((ip) => ({
            ip,
            limitMB: getBandwidthLimit(ip)
        }));
        return peerLimits;
    }
    catch (error) {
        throw new Error(`Failed to list peer bandwidth limits: ${error}`);
    }
}
function applyDefaultBandwidthLimit(peerIP) {
    const defaultBandwidthMbps = 10;
    applyBandwidthLimit(peerIP, defaultBandwidthMbps);
}
const monthlyDataUsage = new Map();
function getNextResetDate() {
    const now = new Date();
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    return nextMonth.toISOString();
}
function initializeMonthlyDataTracking(peerIP, publicKey, monthlyLimitGB = 2) {
    if (!isValidIP(peerIP)) {
        throw new Error('Invalid peer IP address');
    }
    if (monthlyLimitGB <= 0 || monthlyLimitGB > 100) {
        throw new Error('Monthly limit must be between 1GB and 100GB');
    }
    const resetDate = getNextResetDate();
    monthlyDataUsage.set(peerIP, {
        peerIP,
        publicKey,
        monthlyLimitGB,
        currentUsageBytes: 0,
        resetDate,
        lastUpdated: new Date().toISOString()
    });
}
function updateMonthlyDataUsage(peerIP) {
    if (!isValidIP(peerIP)) {
        throw new Error('Invalid peer IP address');
    }
    const peerData = monthlyDataUsage.get(peerIP);
    if (!peerData) {
        initializeMonthlyDataTracking(peerIP);
        return;
    }
    const now = new Date();
    const resetDate = new Date(peerData.resetDate);
    if (now >= resetDate) {
        peerData.currentUsageBytes = 0;
        peerData.resetDate = getNextResetDate();
    }
    try {
        const status = getWireGuardStatus();
        const lines = status.split('\n');
        let foundPeer = false;
        let transferRx = 0;
        let transferTx = 0;
        for (const line of lines) {
            if (line.includes('allowed ips:') && line.includes(peerIP)) {
                foundPeer = true;
            }
            else if (foundPeer && line.trim().startsWith('transfer:')) {
                const match = line.match(/transfer:\s*([\d.]+)\s*([KMGT]?)iB\s*received,\s*([\d.]+)\s*([KMGT]?)iB\s*sent/);
                if (match) {
                    const [, rxValue, rxUnit, txValue, txUnit] = match;
                    transferRx = parseTransferValue(parseFloat(rxValue), rxUnit);
                    transferTx = parseTransferValue(parseFloat(txValue), txUnit);
                }
                break;
            }
        }
        peerData.currentUsageBytes = transferRx + transferTx;
        peerData.lastUpdated = new Date().toISOString();
        const usageGB = peerData.currentUsageBytes / (1024 * 1024 * 1024);
        if (usageGB >= peerData.monthlyLimitGB) {
            try {
                updateBandwidthLimit(peerIP, 1);
            }
            catch (error) {
                console.warn(`Failed to apply bandwidth restriction for ${peerIP}:`, error);
            }
        }
    }
    catch (error) {
        throw new Error(`Failed to update monthly data usage: ${error}`);
    }
}
function parseTransferValue(value, unit) {
    switch (unit.toUpperCase()) {
        case 'K': return value * 1024;
        case 'M': return value * 1024 * 1024;
        case 'G': return value * 1024 * 1024 * 1024;
        case 'T': return value * 1024 * 1024 * 1024 * 1024;
        default: return value;
    }
}
function getPeerMonthlyDataUsage(peerIP) {
    if (!isValidIP(peerIP)) {
        throw new Error('Invalid peer IP address');
    }
    updateMonthlyDataUsage(peerIP);
    const peerData = monthlyDataUsage.get(peerIP);
    if (!peerData) {
        throw new Error(`No data usage tracking found for peer ${peerIP}`);
    }
    const currentUsageGB = peerData.currentUsageBytes / (1024 * 1024 * 1024);
    const usagePercentage = (currentUsageGB / peerData.monthlyLimitGB) * 100;
    const isLimitExceeded = currentUsageGB >= peerData.monthlyLimitGB;
    return {
        monthlyLimitGB: peerData.monthlyLimitGB,
        currentUsageGB: Math.round(currentUsageGB * 100) / 100,
        usagePercentage: Math.round(usagePercentage * 100) / 100,
        resetDate: peerData.resetDate,
        isLimitExceeded
    };
}
function updateMonthlyDataLimit(peerIP, newLimitGB) {
    if (!isValidIP(peerIP)) {
        throw new Error('Invalid peer IP address');
    }
    if (newLimitGB <= 0 || newLimitGB > 100) {
        throw new Error('Monthly limit must be between 1GB and 100GB');
    }
    const peerData = monthlyDataUsage.get(peerIP);
    if (!peerData) {
        initializeMonthlyDataTracking(peerIP, undefined, newLimitGB);
        return;
    }
    peerData.monthlyLimitGB = newLimitGB;
    peerData.lastUpdated = new Date().toISOString();
    const currentUsageGB = peerData.currentUsageBytes / (1024 * 1024 * 1024);
    if (currentUsageGB < newLimitGB) {
        try {
            applyDefaultBandwidthLimit(peerIP);
        }
        catch (error) {
            console.warn(`Failed to restore bandwidth for ${peerIP}:`, error);
        }
    }
}
function getAllPeersMonthlyDataUsage() {
    const results = [];
    for (const [peerIP] of monthlyDataUsage) {
        try {
            updateMonthlyDataUsage(peerIP);
        }
        catch (error) {
            console.warn(`Failed to update usage for ${peerIP}:`, error);
        }
    }
    for (const [peerIP, peerData] of monthlyDataUsage) {
        const currentUsageGB = peerData.currentUsageBytes / (1024 * 1024 * 1024);
        const usagePercentage = (currentUsageGB / peerData.monthlyLimitGB) * 100;
        const isLimitExceeded = currentUsageGB >= peerData.monthlyLimitGB;
        results.push({
            peerIP,
            publicKey: peerData.publicKey,
            monthlyLimitGB: peerData.monthlyLimitGB,
            currentUsageGB: Math.round(currentUsageGB * 100) / 100,
            usagePercentage: Math.round(usagePercentage * 100) / 100,
            resetDate: peerData.resetDate,
            isLimitExceeded
        });
    }
    return results;
}
function removeMonthlyDataTracking(peerIP) {
    if (!isValidIP(peerIP)) {
        throw new Error('Invalid peer IP address');
    }
    monthlyDataUsage.delete(peerIP);
}
//# sourceMappingURL=wireguard.js.map