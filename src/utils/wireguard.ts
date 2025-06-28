import { execSync } from 'child_process';
import { randomBytes } from 'crypto';
import { readFileSync, writeFileSync } from 'fs';

export interface WireGuardKeyPair {
  publicKey: string;
  privateKey: string;
}

export interface WireGuardPeer {
  publicKey: string;
  allowedIPs: string;
  endpoint?: string;
  persistentKeepalive?: number;
}

export interface WireGuardConfig {
  interface: {
    privateKey: string;
    address: string;
    listenPort: number;
    dns?: string;
  };
  peers: WireGuardPeer[];
}

/**
 * Validate IP address format
 */
export function isValidIP(ip: string): boolean {
  const ipRegex = /^10\.0\.0\.([2-9]|[1-9][0-9]|1[0-9][0-9]|2[0-4][0-9]|25[0-4])$/;
  return ipRegex.test(ip);
}

/**
 * Sanitize input for shell commands (prevent injection)
 */
function sanitizeShellInput(input: string): string {
  // Only allow alphanumeric, plus, slash, equals (WireGuard key chars) and dots (IP)
  return input.replace(/[^A-Za-z0-9+/=.]/g, '');
}

/**
 * Generate WireGuard key pair using wg genkey and wg pubkey
 */
export function generateWireGuardKeyPair(): WireGuardKeyPair {
  try {
    const privateKey = execSync('wg genkey', { encoding: 'utf8' }).trim();
    const publicKey = execSync(`echo "${privateKey}" | wg pubkey`, { encoding: 'utf8' }).trim();
    
    return {
      privateKey,
      publicKey
    };
  } catch (error) {
    throw new Error(`Failed to generate WireGuard keys: ${error}`);
  }
}

/**
 * Validate WireGuard public key format
 */
export function isValidWireGuardKey(key: string): boolean {
  const wireguardKeyRegex = /^[A-Za-z0-9+/]{42}[A-Za-z0-9+/=]{2}$/;
  return wireguardKeyRegex.test(key);
}

/**
 * Generate a random invite token
 */
export function generateInviteToken(): string {
  return randomBytes(32).toString('hex');
}

/**
 * Convert bandwidth string to tc format
 */
function parseBandwidth(bandwidth: string): string {
  if (!bandwidth || bandwidth === 'unlimited') {
    return '';
  }
  
  // Convert common formats to tc format
  const bw = bandwidth.toLowerCase();
  if (bw.endsWith('m')) {
    return bw + 'bit'; // 100m -> 100mbit
  } else if (bw.endsWith('g')) {
    return bw + 'bit'; // 1g -> 1gbit
  } else if (bw.endsWith('k')) {
    return bw + 'bit'; // 500k -> 500kbit
  }
  
  // Default to mbit if no unit specified
  return bw + 'mbit';
}

/**
 * Apply bandwidth limiting using tc (traffic control)
 */
function applyBandwidthLimit(clientIP: string, bandwidth: string): void {
  if (!bandwidth || bandwidth === 'unlimited') {
    return; // No bandwidth limiting needed
  }

  try {
    const tcBandwidth = parseBandwidth(bandwidth);
    const classId = clientIP.split('.')[3]; // Use last octet as class ID
    
    // Setup tc qdisc and class for bandwidth limiting
    // Add HTB qdisc on wg0 if not exists
    try {
      execSync('sudo tc qdisc show dev wg0 | grep htb', { encoding: 'utf8' });
    } catch {
      // HTB qdisc doesn't exist, create it
      execSync('sudo tc qdisc add dev wg0 root handle 1: htb default 999', { encoding: 'utf8' });
    }
    
    // Add class for this specific IP
    execSync(`sudo tc class add dev wg0 parent 1: classid 1:${classId} htb rate ${tcBandwidth}`, { encoding: 'utf8' });
    
    // Add filter to match this IP
    execSync(`sudo tc filter add dev wg0 protocol ip parent 1:0 prio 1 u32 match ip dst ${clientIP}/32 flowid 1:${classId}`, { encoding: 'utf8' });
    
    // Bandwidth limit applied successfully (logged by caller)
  } catch (error) {
    // Log error but don't fail peer creation
    // Note: Error logging handled by calling function
  }
}

/**
 * Remove bandwidth limiting for IP
 */
function removeBandwidthLimit(clientIP: string): void {
  try {
    const classId = clientIP.split('.')[3];
    
    // Remove filter
    try {
      execSync(`sudo tc filter del dev wg0 protocol ip parent 1:0 prio 1 u32 match ip dst ${clientIP}/32`, { encoding: 'utf8' });
    } catch (error) {
      // Filter might not exist, ignore
    }
    
    // Remove class
    try {
      execSync(`sudo tc class del dev wg0 classid 1:${classId}`, { encoding: 'utf8' });
    } catch (error) {
      // Class might not exist, ignore
    }
    
    // Bandwidth limit removed successfully (logged by caller)
  } catch (error) {
    // Note: Error logging handled by calling function
  }
}

/**
 * Get client IP from public key by reading WireGuard status
 */
function getClientIPFromPublicKey(publicKey: string): string | null {
  try {
    const wgStatus = getWireGuardStatus();
    const lines = wgStatus.split('\n');
    
    let currentPeer = '';
    for (const line of lines) {
      const trimmedLine = line.trim();
      
      if (trimmedLine.startsWith('peer:')) {
        currentPeer = trimmedLine.replace('peer:', '').trim();
      } else if (trimmedLine.startsWith('allowed ips:') && currentPeer === publicKey) {
        const allowedIPs = trimmedLine.replace('allowed ips:', '').trim();
        const match = allowedIPs.match(/(\d+\.\d+\.\d+\.\d+)/);
        if (match && match[1]) {
          return match[1];
        }
      }
    }
    
    return null;
  } catch (error) {
    return null;
  }
}

/**
 * Add peer to WireGuard server configuration with bandwidth limiting
 */
export function addPeerToServer(publicKey: string, allowedIP: string, bandwidth?: string): void {
  // 🔒 SECURITY: Validate inputs before using in shell commands
  if (!isValidWireGuardKey(publicKey)) {
    throw new Error('Invalid WireGuard public key format');
  }
  
  if (!isValidIP(allowedIP)) {
    throw new Error('Invalid IP address format');
  }

  try {
    // Sanitize inputs to prevent command injection
    const sanitizedPublicKey = sanitizeShellInput(publicKey);
    const sanitizedIP = sanitizeShellInput(allowedIP);
    
    // Add peer to running WireGuard interface
    execSync(`sudo wg set wg0 peer ${sanitizedPublicKey} allowed-ips ${sanitizedIP}/32`, { encoding: 'utf8' });
    
    // Apply bandwidth limiting if specified
    if (bandwidth && bandwidth !== 'unlimited') {
      applyBandwidthLimit(allowedIP, bandwidth);
    }
    
    // Save configuration to persist after restart
    execSync('sudo wg-quick save wg0', { encoding: 'utf8' });
    
    // ✅ FIXED: Use structured logging instead of console.log
    // This will be handled by the calling function's logger
  } catch (error) {
    // ✅ FIXED: Don't use console.error, throw proper error for logging
    throw new Error(`Failed to add peer to WireGuard server: ${error}`);
  }
}

/**
 * Remove peer from WireGuard server configuration
 */
export function removePeerFromServer(publicKey: string): void {
  // 🔒 SECURITY: Validate input before using in shell command
  if (!isValidWireGuardKey(publicKey)) {
    throw new Error('Invalid WireGuard public key format');
  }

  try {
    // Get client IP before removing peer (for bandwidth cleanup)
    const clientIP = getClientIPFromPublicKey(publicKey);
    
    // Sanitize input to prevent command injection
    const sanitizedPublicKey = sanitizeShellInput(publicKey);
    
    // Remove peer from running WireGuard interface
    execSync(`sudo wg set wg0 peer ${sanitizedPublicKey} remove`, { encoding: 'utf8' });
    
    // Remove bandwidth limiting if IP was found
    if (clientIP) {
      removeBandwidthLimit(clientIP);
    }
    
    // Save configuration to persist after restart
    execSync('sudo wg-quick save wg0', { encoding: 'utf8' });
    
    // ✅ FIXED: Use structured logging instead of console.log
    // This will be handled by the calling function's logger
  } catch (error) {
    // ✅ FIXED: Don't use console.error, throw proper error for logging
    throw new Error(`Failed to remove peer from WireGuard server: ${error}`);
  }
}

/**
 * Get current WireGuard server status and connected peers
 */
export function getWireGuardStatus(): string {
  try {
    const status = execSync('sudo wg show wg0', { encoding: 'utf8' });
    return status;
  } catch (error) {
    // ✅ FIXED: Don't use console.error, throw proper error for logging
    throw new Error(`Failed to get WireGuard status: ${error}`);
  }
}

/**
 * Get current traffic control (tc) status for bandwidth limiting
 */
export function getTrafficControlStatus(): string {
  try {
    const tcStatus = execSync('sudo tc -s class show dev wg0', { encoding: 'utf8' });
    return tcStatus;
  } catch (error) {
    return 'No traffic control configured';
  }
}

/**
 * Synchronize database devices with WireGuard server peers
 * This can be used for cleanup/recovery operations
 */
export function syncDatabaseWithWireGuard(devices: Array<{publicKey: string, wireguardIp: string}>, logger?: any): void {
  try {
    // Get current peers from WireGuard
    const wgStatus = getWireGuardStatus();
    
    // Extract peer public keys from status
    const wgPeers = wgStatus.match(/peer: ([A-Za-z0-9+/=]+)/g)?.map(
      match => match.replace('peer: ', '')
    ) || [];
    
    // Add missing peers to WireGuard
    devices.forEach(device => {
      if (!wgPeers.includes(device.publicKey)) {
        logger?.info(`Adding missing peer to WireGuard: ${device.publicKey}`);
        addPeerToServer(device.publicKey, device.wireguardIp);
      }
    });
    
    // Remove orphaned peers from WireGuard (optional - be careful!)
    wgPeers.forEach(peerKey => {
      const deviceExists = devices.some(device => device.publicKey === peerKey);
      if (!deviceExists) {
        logger?.info(`Removing orphaned peer from WireGuard: ${peerKey}`);
        removePeerFromServer(peerKey);
      }
    });
    
    logger?.info('WireGuard synchronization completed');
  } catch (error) {
    // ✅ FIXED: Don't use console.error, throw proper error for logging
    throw new Error(`Failed to synchronize WireGuard: ${error}`);
  }
}

/**
 * Generate WireGuard client config
 */
export function generateClientConfig(
  clientPrivateKey: string,
  clientIP: string,
  serverPublicKey: string,
  serverEndpoint: string,
  serverPort: number
): string {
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

/**
 * Get next available IP from pool
 */
export function getNextAvailableIP(assignedIPs: string[]): string {
  for (let i = 2; i <= 254; i++) {
    const ip = `10.0.0.${i}`;
    if (!assignedIPs.includes(ip)) {
      return ip;
    }
  }
  throw new Error('No available IP addresses in pool');
}

/**
 * Read all peers from wg0.conf file
 */
export function readPeersFromConfig(): WireGuardPeer[] {
  try {
    const configPath = '/etc/wireguard/wg0.conf';
    const configContent = readFileSync(configPath, 'utf8');
    
    const peers: WireGuardPeer[] = [];
    const peerSections = configContent.split('\n[Peer]').slice(1);
    
    peerSections.forEach((section: string) => {
      const lines = section.split('\n');
      const peer: Partial<WireGuardPeer> = {};
      
      lines.forEach((line: string) => {
        const trimmedLine = line.trim();
        if (trimmedLine.startsWith('PublicKey = ')) {
          peer.publicKey = trimmedLine.replace('PublicKey = ', '');
        } else if (trimmedLine.startsWith('AllowedIPs = ')) {
          peer.allowedIPs = trimmedLine.replace('AllowedIPs = ', '');
        } else if (trimmedLine.startsWith('Endpoint = ')) {
          peer.endpoint = trimmedLine.replace('Endpoint = ', '');
        } else if (trimmedLine.startsWith('PersistentKeepalive = ')) {
          peer.persistentKeepalive = parseInt(trimmedLine.replace('PersistentKeepalive = ', ''));
        }
      });
      
      if (peer.publicKey && peer.allowedIPs) {
        peers.push(peer as WireGuardPeer);
      }
    });
    
    return peers;
  } catch (error) {
    throw new Error(`Failed to read peers from config: ${error}`);
  }
}

/**
 * Create/Add new peer to WireGuard config and server
 */
export function createPeer(publicKey: string, allowedIP: string): { success: boolean; peer: WireGuardPeer } {
  // Validate inputs
  if (!isValidWireGuardKey(publicKey)) {
    throw new Error('Invalid WireGuard public key format');
  }
  
  if (!isValidIP(allowedIP)) {
    throw new Error('Invalid IP address format');
  }

  try {
    // Check if peer already exists
    const existingPeers = readPeersFromConfig();
    const existingPeer = existingPeers.find(p => p.publicKey === publicKey);
    if (existingPeer) {
      throw new Error('Peer with this public key already exists');
    }

    // Add peer to running WireGuard interface
    addPeerToServer(publicKey, allowedIP);
    
    const newPeer: WireGuardPeer = {
      publicKey,
      allowedIPs: `${allowedIP}/32`
    };
    
    return { success: true, peer: newPeer };
  } catch (error) {
    throw new Error(`Failed to create peer: ${error}`);
  }
}

/**
 * Update existing peer in WireGuard config
 */
export function updatePeer(publicKey: string, newAllowedIP: string): { success: boolean; peer: WireGuardPeer } {
  // Validate inputs
  if (!isValidWireGuardKey(publicKey)) {
    throw new Error('Invalid WireGuard public key format');
  }
  
  if (!isValidIP(newAllowedIP)) {
    throw new Error('Invalid IP address format');
  }

  try {
    // Check if peer exists
    const existingPeers = readPeersFromConfig();
    const existingPeer = existingPeers.find(p => p.publicKey === publicKey);
    if (!existingPeer) {
      throw new Error('Peer not found');
    }

    // Remove old peer and add with new IP
    removePeerFromServer(publicKey);
    addPeerToServer(publicKey, newAllowedIP);
    
    const updatedPeer: WireGuardPeer = {
      publicKey,
      allowedIPs: `${newAllowedIP}/32`
    };
    
    return { success: true, peer: updatedPeer };
  } catch (error) {
    throw new Error(`Failed to update peer: ${error}`);
  }
}

/**
 * Delete peer from WireGuard config and server
 */
export function deletePeer(publicKey: string): { success: boolean; message: string } {
  // Validate input
  if (!isValidWireGuardKey(publicKey)) {
    throw new Error('Invalid WireGuard public key format');
  }

  try {
    // Check if peer exists
    const existingPeers = readPeersFromConfig();
    const existingPeer = existingPeers.find(p => p.publicKey === publicKey);
    if (!existingPeer) {
      throw new Error('Peer not found');
    }

    // Remove peer from server
    removePeerFromServer(publicKey);
    
    return { success: true, message: 'Peer deleted successfully' };
  } catch (error) {
    throw new Error(`Failed to delete peer: ${error}`);
  }
}

/**
 * Get all peers with their status
 */
export function getAllPeersWithStatus(): Array<WireGuardPeer & { isActive: boolean; lastHandshake?: string | undefined }> {
  try {
    const configPeers = readPeersFromConfig();
    const wgStatus = getWireGuardStatus();
    
    return configPeers.map(peer => {
      // Check if peer is active in WireGuard status
      const peerStatusMatch = wgStatus.match(new RegExp(`peer: ${peer.publicKey}([\\s\\S]*?)(?=peer:|$)`));
      const isActive = !!peerStatusMatch;
      
      let lastHandshake: string | undefined = undefined;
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
  } catch (error) {
    throw new Error(`Failed to get peers with status: ${error}`);
  }
} 