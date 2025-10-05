import { execSync } from 'child_process';
import { randomBytes } from 'crypto';
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'fs';
import { join } from 'path';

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
 * Validate IP address format (10.0.0.x range)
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
 * Add peer to WireGuard server configuration
 */
export function addPeerToServer(publicKey: string, allowedIP: string): void {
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
    
    // Save configuration to persist after restart
    execSync('sudo wg-quick save wg0', { encoding: 'utf8' });
    
  } catch (error) {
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
    // Sanitize input to prevent command injection
    const sanitizedPublicKey = sanitizeShellInput(publicKey);
    
    // Remove peer from running WireGuard interface
    execSync(`sudo wg set wg0 peer ${sanitizedPublicKey} remove`, { encoding: 'utf8' });
    
    // Save configuration to persist after restart
    execSync('sudo wg-quick save wg0', { encoding: 'utf8' });
    
  } catch (error) {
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
    throw new Error(`Failed to get WireGuard status: ${error}`);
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
DNS = 1.1.1.1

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
 * Validate CIDR format (IPv4 only)
 */
export function isValidCIDR(cidr: string): boolean {
  // Allow single IP (will be converted to /32) or CIDR notation
  const singleIPRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
  const cidrRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\/(?:[0-9]|[1-2][0-9]|3[0-2])$/;
  
  // Check for domains/hostnames (not allowed)
  if (/[a-zA-Z]/.test(cidr)) {
    return false;
  }
  
  return singleIPRegex.test(cidr) || cidrRegex.test(cidr);
}

/**
 * Normalize IP to CIDR format (add /32 if needed)
 */
function normalizeToCIDR(ip: string): string {
  if (ip.includes('/')) {
    return ip;
  }
  return `${ip}/32`;
}

/**
 * Calculate AllowedIPs based on include/exclude logic
 * Default: 0.0.0.0/0 (full tunnel)
 * Logic: (["0.0.0.0/0"] + includeIPs) - excludeIPs
 */
export function calculateAllowedIPs(includeIPs: string[] = [], excludeIPs: string[] = []): string[] {
  // Start with full tunnel
  let allowedIPs = new Set(['0.0.0.0/0']);
  
  // Add include IPs
  includeIPs.forEach(ip => {
    if (isValidCIDR(ip)) {
      allowedIPs.add(normalizeToCIDR(ip));
    }
  });
  
  // Remove exclude IPs (exclude takes priority)
  excludeIPs.forEach(ip => {
    if (isValidCIDR(ip)) {
      const normalizedIP = normalizeToCIDR(ip);
      allowedIPs.delete(normalizedIP);
      
      // If excluding 0.0.0.0/0, remove it and we'll need split routing
      if (normalizedIP === '0.0.0.0/0') {
        allowedIPs.delete('0.0.0.0/0');
        // For now, if they exclude everything, return empty (they need to specify includes)
      }
    }
  });
  
  return Array.from(allowedIPs);
}

/**
 * Backup WireGuard configuration file
 */
export function backupWireGuardConfig(): string {
  const configPath = '/etc/wireguard/wg0.conf';
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = `/etc/wireguard/wg0.conf.backup-${timestamp}`;
  
  try {
    if (!existsSync(configPath)) {
      throw new Error('WireGuard config file not found');
    }
    
    copyFileSync(configPath, backupPath);
    return backupPath;
  } catch (error) {
    throw new Error(`Failed to backup WireGuard config: ${error}`);
  }
}

/**
 * Restore WireGuard configuration from backup
 */
export function restoreWireGuardConfig(backupPath: string): void {
  const configPath = '/etc/wireguard/wg0.conf';
  
  try {
    if (!existsSync(backupPath)) {
      throw new Error('Backup file not found');
    }
    
    copyFileSync(backupPath, configPath);
  } catch (error) {
    throw new Error(`Failed to restore WireGuard config: ${error}`);
  }
}

/**
 * Update AllowedIPs for a specific peer in WireGuard config file
 */
export function updatePeerAllowedIPs(publicKey: string, allowedIPs: string[]): void {
  const configPath = '/etc/wireguard/wg0.conf';
  
  // Validate public key
  if (!isValidWireGuardKey(publicKey)) {
    throw new Error('Invalid WireGuard public key format');
  }
  
  // Validate all AllowedIPs
  const invalidIPs = allowedIPs.filter(ip => !isValidCIDR(ip));
  if (invalidIPs.length > 0) {
    throw new Error(`Invalid CIDR format(s): ${invalidIPs.join(', ')}`);
  }
  
  try {
    // Read current config
    const configContent = readFileSync(configPath, 'utf8');
    const lines = configContent.split('\n');
    
    let updatedLines: string[] = [];
    let inTargetPeer = false;
    let peerFound = false;
    let allowedIPsUpdated = false;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      // Check if this is a [Peer] section
      if (line === '[Peer]') {
        inTargetPeer = false;
        updatedLines.push(lines[i]);
        continue;
      }
      
      // Check if this peer matches our public key
      if (inTargetPeer === false && line.startsWith('PublicKey =')) {
        const peerPublicKey = line.split('=')[1].trim();
        if (peerPublicKey === publicKey) {
          inTargetPeer = true;
          peerFound = true;
        }
        updatedLines.push(lines[i]);
        continue;
      }
      
      // If we're in the target peer and this is AllowedIPs line
      if (inTargetPeer && line.startsWith('AllowedIPs =')) {
        // Replace with new AllowedIPs
        const allowedIPsLine = `AllowedIPs = ${allowedIPs.join(', ')}`;
        updatedLines.push(allowedIPsLine);
        allowedIPsUpdated = true;
        continue;
      }
      
      // Reset peer tracking when we hit next [Peer] or [Interface]
      if (line.startsWith('[') && line !== '[Peer]') {
        inTargetPeer = false;
      }
      
      // Keep all other lines as-is
      updatedLines.push(lines[i]);
    }
    
    if (!peerFound) {
      throw new Error(`Peer with public key ${publicKey} not found in config`);
    }
    
    if (!allowedIPsUpdated) {
      throw new Error(`AllowedIPs line not found for peer ${publicKey}`);
    }
    
    // Write updated config
    const updatedConfig = updatedLines.join('\n');
    writeFileSync(configPath, updatedConfig, 'utf8');
    
  } catch (error) {
    throw new Error(`Failed to update peer AllowedIPs: ${error}`);
  }
}

/**
 * Safely reload WireGuard configuration with rollback on failure
 */
export function reloadWireGuardConfig(backupPath?: string): void {
  try {
    // Test configuration syntax first (dry run)
    execSync('sudo wg-quick strip wg0 > /tmp/wg0.stripped.conf 2>/dev/null', { encoding: 'utf8' });
    
    // Apply the new configuration
    execSync('sudo wg syncconf wg0 /tmp/wg0.stripped.conf', { encoding: 'utf8' });
    
    // Clean up temp file
    execSync('rm -f /tmp/wg0.stripped.conf', { encoding: 'utf8' });
    
  } catch (error) {
    // Rollback on failure
    if (backupPath) {
      try {
        restoreWireGuardConfig(backupPath);
        // Try to reload the backup
        execSync('sudo wg-quick strip wg0 > /tmp/wg0.stripped.conf 2>/dev/null', { encoding: 'utf8' });
        execSync('sudo wg syncconf wg0 /tmp/wg0.stripped.conf', { encoding: 'utf8' });
        execSync('rm -f /tmp/wg0.stripped.conf', { encoding: 'utf8' });
      } catch (rollbackError) {
        throw new Error(`Failed to reload config AND rollback failed: ${error}. Rollback error: ${rollbackError}`);
      }
      throw new Error(`Failed to reload WireGuard config, rolled back to backup: ${error}`);
    }
    throw new Error(`Failed to reload WireGuard config: ${error}`);
  }
}

/**
 * Convert bandwidth from Mbps to bits per second for tc commands
 */
function convertMbpsToTcRate(mbps: number): string {
  // Convert Mbps directly to mbit for TC
  return `${mbps}mbit`;
}

/**
 * Get TC class ID for peer IP
 * Format: 1:XXX where XXX is last octet of IP + 100
 * Example: 10.0.0.2 -> 1:102, 10.0.0.10 -> 1:110
 */
function getTcClassId(peerIP: string): string {
  const lastOctet = parseInt(peerIP.split('.')[3]);
  const classId = lastOctet + 100;
  return `1:${classId}`;
}

/**
 * Apply bandwidth limit to a peer using Linux Traffic Control (tc)
 * Creates ingress and egress traffic shaping rules
 */
export function applyBandwidthLimit(peerIP: string, limitMbps: number): void {
  if (!isValidIP(peerIP)) {
    throw new Error('Invalid peer IP address');
  }
  
  if (limitMbps <= 0 || limitMbps > 1000) {
    throw new Error('Bandwidth limit must be between 1Mbps and 1000Mbps');
  }

  try {
    const tcRate = convertMbpsToTcRate(limitMbps);
    const classId = getTcClassId(peerIP);
    
    // Setup root qdisc on wg0 if not exists (ignore errors if already exists)
    try {
      execSync('sudo tc qdisc add dev wg0 root handle 1: htb default 999', { encoding: 'utf8' });
    } catch (error) {
      // Ignore error if qdisc already exists
    }
    
    // Add class for this peer with bandwidth limit
    execSync(`sudo tc class add dev wg0 parent 1: classid ${classId} htb rate ${tcRate} ceil ${tcRate}`, { encoding: 'utf8' });
    
    // Add filter to match traffic to/from this peer IP
    execSync(`sudo tc filter add dev wg0 protocol ip parent 1:0 prio 1 u32 match ip dst ${peerIP}/32 flowid ${classId}`, { encoding: 'utf8' });
    execSync(`sudo tc filter add dev wg0 protocol ip parent 1:0 prio 1 u32 match ip src ${peerIP}/32 flowid ${classId}`, { encoding: 'utf8' });
    
    // Setup ingress limiting for download speed (this is key for VPN service)
    try {
      // Add ingress qdisc
      execSync('sudo tc qdisc add dev wg0 handle ffff: ingress', { encoding: 'utf8' });
    } catch (error) {
      // Ignore if already exists
    }
    
    // Add ingress filter for download limiting
    execSync(`sudo tc filter add dev wg0 parent ffff: protocol ip prio 1 u32 match ip src 0.0.0.0/0 match ip dst ${peerIP}/32 police rate ${tcRate} burst 10k drop flowid :1`, { encoding: 'utf8' });
    
  } catch (error) {
    throw new Error(`Failed to apply bandwidth limit: ${error}`);
  }
}

/**
 * Remove bandwidth limit for a peer
 */
export function removeBandwidthLimit(peerIP: string): void {
  if (!isValidIP(peerIP)) {
    throw new Error('Invalid peer IP address');
  }

  try {
    const classId = getTcClassId(peerIP);
    
    // Remove ingress filters for this peer
    try {
      const ingressFilters = execSync(`sudo tc filter show dev wg0 parent ffff: | grep -B2 -A2 "${peerIP}"`, { encoding: 'utf8' });
      if (ingressFilters) {
        // Parse and remove specific filter handles
        const filterHandles = ingressFilters.match(/filter.*fh ([a-f0-9:]+)/g);
        if (filterHandles) {
          filterHandles.forEach(handle => {
            const fh = handle.match(/fh ([a-f0-9:]+)/)?.[1];
            if (fh) {
              try {
                execSync(`sudo tc filter del dev wg0 parent ffff: handle ${fh} prio 1 protocol ip u32`, { encoding: 'utf8' });
              } catch (e) {
                // Ignore individual filter deletion errors
              }
            }
          });
        }
      }
    } catch (error) {
      // Ignore if no ingress filters exist
    }
    
    // Remove egress filters for this peer (ignore errors if not exists)
    try {
      execSync(`sudo tc filter del dev wg0 protocol ip parent 1:0 prio 1 u32 match ip dst ${peerIP}/32`, { encoding: 'utf8' });
    } catch (error) {
      // Ignore if filter doesn't exist
    }
    
    try {
      execSync(`sudo tc filter del dev wg0 protocol ip parent 1:0 prio 1 u32 match ip src ${peerIP}/32`, { encoding: 'utf8' });
    } catch (error) {
      // Ignore if filter doesn't exist
    }
    
    // Remove class for this peer (ignore errors if not exists)
    try {
      execSync(`sudo tc class del dev wg0 classid ${classId}`, { encoding: 'utf8' });
    } catch (error) {
      // Ignore if class doesn't exist
    }
    
  } catch (error) {
    throw new Error(`Failed to remove bandwidth limit: ${error}`);
  }
}

/**
 * Update bandwidth limit for an existing peer
 */
export function updateBandwidthLimit(peerIP: string, newLimitMbps: number): void {
  try {
    // Remove existing limit
    removeBandwidthLimit(peerIP);
    
    // Apply new limit
    applyBandwidthLimit(peerIP, newLimitMbps);
    
  } catch (error) {
    throw new Error(`Failed to update bandwidth limit: ${error}`);
  }
}

/**
 * Get current bandwidth limit for a peer (in Mbps)
 * Returns 0 if no limit is set
 */
export function getBandwidthLimit(peerIP: string): number {
  if (!isValidIP(peerIP)) {
    throw new Error('Invalid peer IP address');
  }

  try {
    const classId = getTcClassId(peerIP);
    
    // Get class info
    const output = execSync(`sudo tc class show dev wg0 classid ${classId}`, { encoding: 'utf8' });
    
    if (output.trim() === '') {
      return 0; // No limit set
    }
    
    // Parse rate from output like: "class htb 1:102 root rate 10Mbit ceil 10Mbit"
    const match = output.match(/rate (\d+)([MK]?)bit/);
    if (match) {
      const rate = parseInt(match[1]);
      const unit = match[2];
      
      if (unit === 'M') {
        return rate; // Already in Mbps
      } else if (unit === 'K') {
        return Math.round(rate / 1000); // Convert Kbps to Mbps
      } else {
        return Math.round(rate / 1000000); // Convert bits to Mbps
      }
    }
    
    return 0;
  } catch (error) {
    // Return 0 if class doesn't exist or other error
    return 0;
  }
}

/**
 * Get assigned IPs from current WireGuard status
 */
export function getAssignedIPs(): string[] {
  try {
    const wgStatus = getWireGuardStatus();
    const assignedIPs: string[] = [];
    
    // Extract allowed IPs from status
    const lines = wgStatus.split('\n');
    for (const line of lines) {
      const trimmedLine = line.trim();
      if (trimmedLine.startsWith('allowed ips:')) {
        const allowedIPs = trimmedLine.replace('allowed ips:', '').trim();
        
        if (allowedIPs !== '(none)' && allowedIPs) {
          // Extract IP from format like "10.0.0.2/32"
          const match = allowedIPs.match(/(\d+\.\d+\.\d+\.\d+)/);
          if (match && match[1]) {
            assignedIPs.push(match[1]);
          }
        }
      }
    }
    
    return assignedIPs;
  } catch (error) {
    return [];
  }
}

/**
 * List all peers with their bandwidth limits
 */
export function listPeerBandwidthLimits(): Array<{ ip: string; limitMB: number }> {
  try {
    const assignedIPs = getAssignedIPs();
    const peerLimits = assignedIPs.map((ip: string) => ({
      ip,
      limitMB: getBandwidthLimit(ip) // This is actually Mbps now, but keeping field name for API compatibility
    }));
    
    return peerLimits;
  } catch (error) {
    throw new Error(`Failed to list peer bandwidth limits: ${error}`);
  }
}

/**
 * Apply default bandwidth limit to new peer (10Mbps for free tier)
 */
export function applyDefaultBandwidthLimit(peerIP: string): void {
  const defaultBandwidthMbps = 10; // 10Mbps for free tier
  applyBandwidthLimit(peerIP, defaultBandwidthMbps);
}

// Monthly Data Usage Tracking Functions

/**
 * Data storage for monthly usage tracking
 * In production, this should be stored in a persistent database
 */
interface PeerDataUsage {
  peerIP: string;
  publicKey?: string;
  monthlyLimitGB: number;
  currentUsageBytes: number;
  resetDate: string;
  lastUpdated: string;
}

// In-memory storage (replace with database in production)
const monthlyDataUsage = new Map<string, PeerDataUsage>();

/**
 * Get the next data reset date (1st day of next month)
 */
function getNextResetDate(): string {
  const now = new Date();
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return nextMonth.toISOString();
}

/**
 * Initialize monthly data tracking for a new peer
 */
export function initializeMonthlyDataTracking(peerIP: string, publicKey?: string, monthlyLimitGB: number = 2): void {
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

/**
 * Update monthly data usage for a peer based on WireGuard transfer data
 */
export function updateMonthlyDataUsage(peerIP: string): void {
  if (!isValidIP(peerIP)) {
    throw new Error('Invalid peer IP address');
  }

  const peerData = monthlyDataUsage.get(peerIP);
  if (!peerData) {
    // Initialize with default 2GB limit if not exists
    initializeMonthlyDataTracking(peerIP);
    return;
  }

  // Check if we need to reset monthly usage
  const now = new Date();
  const resetDate = new Date(peerData.resetDate);
  
  if (now >= resetDate) {
    // Reset monthly usage
    peerData.currentUsageBytes = 0;
    peerData.resetDate = getNextResetDate();
  }

  // Get current transfer data from WireGuard
  try {
    const status = getWireGuardStatus();
    const lines = status.split('\n');
    let foundPeer = false;
    let transferRx = 0;
    let transferTx = 0;

    for (const line of lines) {
      if (line.includes('allowed ips:') && line.includes(peerIP)) {
        foundPeer = true;
      } else if (foundPeer && line.trim().startsWith('transfer:')) {
        // Parse transfer data: "transfer: 1.2 GiB received, 3.4 MiB sent"
        const match = line.match(/transfer:\s*([\d.]+)\s*([KMGT]?)iB\s*received,\s*([\d.]+)\s*([KMGT]?)iB\s*sent/);
        if (match) {
          const [, rxValue, rxUnit, txValue, txUnit] = match;
          transferRx = parseTransferValue(parseFloat(rxValue), rxUnit);
          transferTx = parseTransferValue(parseFloat(txValue), txUnit);
        }
        break;
      }
    }

    // Update current usage
    peerData.currentUsageBytes = transferRx + transferTx;
    peerData.lastUpdated = new Date().toISOString();
    
    // Check if limit exceeded and apply bandwidth restrictions
    const usageGB = peerData.currentUsageBytes / (1024 * 1024 * 1024);
    if (usageGB >= peerData.monthlyLimitGB) {
      // Limit bandwidth to 1Mbps when monthly limit exceeded
      try {
        updateBandwidthLimit(peerIP, 1);
      } catch (error) {
        console.warn(`Failed to apply bandwidth restriction for ${peerIP}:`, error);
      }
    }

  } catch (error) {
    throw new Error(`Failed to update monthly data usage: ${error}`);
  }
}

/**
 * Parse transfer value with unit (KiB, MiB, GiB, TiB) to bytes
 */
function parseTransferValue(value: number, unit: string): number {
  switch (unit.toUpperCase()) {
    case 'K': return value * 1024;
    case 'M': return value * 1024 * 1024;
    case 'G': return value * 1024 * 1024 * 1024;
    case 'T': return value * 1024 * 1024 * 1024 * 1024;
    default: return value; // bytes
  }
}

/**
 * Get monthly data usage for a specific peer
 */
export function getPeerMonthlyDataUsage(peerIP: string): {
  monthlyLimitGB: number;
  currentUsageGB: number;
  usagePercentage: number;
  resetDate: string;
  isLimitExceeded: boolean;
} {
  if (!isValidIP(peerIP)) {
    throw new Error('Invalid peer IP address');
  }

  // Update usage before returning data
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
    currentUsageGB: Math.round(currentUsageGB * 100) / 100, // Round to 2 decimal places
    usagePercentage: Math.round(usagePercentage * 100) / 100,
    resetDate: peerData.resetDate,
    isLimitExceeded
  };
}

/**
 * Update monthly data limit for a peer
 */
export function updateMonthlyDataLimit(peerIP: string, newLimitGB: number): void {
  if (!isValidIP(peerIP)) {
    throw new Error('Invalid peer IP address');
  }

  if (newLimitGB <= 0 || newLimitGB > 100) {
    throw new Error('Monthly limit must be between 1GB and 100GB');
  }

  const peerData = monthlyDataUsage.get(peerIP);
  if (!peerData) {
    // Initialize with new limit
    initializeMonthlyDataTracking(peerIP, undefined, newLimitGB);
    return;
  }

  peerData.monthlyLimitGB = newLimitGB;
  peerData.lastUpdated = new Date().toISOString();

  // Check if peer was previously limited and can now be unrestricted
  const currentUsageGB = peerData.currentUsageBytes / (1024 * 1024 * 1024);
  if (currentUsageGB < newLimitGB) {
    try {
      // Restore default bandwidth limit
      applyDefaultBandwidthLimit(peerIP);
    } catch (error) {
      console.warn(`Failed to restore bandwidth for ${peerIP}:`, error);
    }
  }
}

/**
 * Get all peers' monthly data usage
 */
export function getAllPeersMonthlyDataUsage(): Array<{
  peerIP: string;
  publicKey?: string;
  monthlyLimitGB: number;
  currentUsageGB: number;
  usagePercentage: number;
  resetDate: string;
  isLimitExceeded: boolean;
}> {
  const results: Array<{
    peerIP: string;
    publicKey?: string;
    monthlyLimitGB: number;
    currentUsageGB: number;
    usagePercentage: number;
    resetDate: string;
    isLimitExceeded: boolean;
  }> = [];

  // Update all peer usage first
  for (const [peerIP] of monthlyDataUsage) {
    try {
      updateMonthlyDataUsage(peerIP);
    } catch (error) {
      console.warn(`Failed to update usage for ${peerIP}:`, error);
    }
  }

  // Collect usage data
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

/**
 * Remove monthly data tracking for a peer (when peer is deleted)
 */
export function removeMonthlyDataTracking(peerIP: string): void {
  if (!isValidIP(peerIP)) {
    throw new Error('Invalid peer IP address');
  }

  monthlyDataUsage.delete(peerIP);
} 