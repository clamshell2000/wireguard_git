import { Request, Response } from 'express';
import { logger } from '../services/logger';
import { 
  generateWireGuardKeyPair, 
  generateClientConfig, 
  getNextAvailableIP,
  addPeerToServer,
  removePeerFromServer,
  getWireGuardStatus,
  getTrafficControlStatus
} from '../utils/wireguard';
import { config } from '../config/app';
import { execSync } from 'child_process';

interface CreatePeerRequest {
  name?: string; // Optional device name for logging
  bandwidth?: string; // Bandwidth limit (e.g., "100M", "1G", "unlimited")
}

interface DeletePeerRequest {
  public_key: string;
}

interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message: string;
  timestamp: string;
}

/**
 * Get assigned IPs from current WireGuard status (not config file)
 */
function getAssignedIPs(): string[] {
  try {
    const wgStatus = getWireGuardStatus();
    logger.info('WireGuard Status:', { status: wgStatus });
    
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
    
    logger.info('Found assigned IPs:', { assignedIPs });
    return assignedIPs;
  } catch (error) {
    logger.error('Error getting assigned IPs:', error);
    return [];
  }
}

/**
 * Clean up peers with (none) allowed IPs
 */
function cleanupInvalidPeers(): string[] {
  try {
    const wgStatus = getWireGuardStatus();
    const lines = wgStatus.split('\n');
    const peersToClean: string[] = [];
    
    let currentPeer = '';
    for (const line of lines) {
      const trimmedLine = line.trim();
      
      if (trimmedLine.startsWith('peer:')) {
        currentPeer = trimmedLine.replace('peer:', '').trim();
      } else if (trimmedLine.startsWith('allowed ips:') && currentPeer) {
        const allowedIPs = trimmedLine.replace('allowed ips:', '').trim();
        
        if (allowedIPs === '(none)') {
          peersToClean.push(currentPeer);
        }
        currentPeer = '';
      }
    }
    
    // Remove invalid peers
    for (const peerKey of peersToClean) {
      try {
        logger.info('Cleaning up peer with no allowed IPs:', { publicKey: peerKey });
        removePeerFromServer(peerKey);
      } catch (error) {
        logger.error('Failed to clean up peer:', { publicKey: peerKey, error });
      }
    }
    
    return peersToClean;
  } catch (error) {
    logger.error('Error cleaning up invalid peers:', error);
    return [];
  }
}

/**
 * Generate WireGuard client config with optional bandwidth settings
 */
function generateClientConfigWithBandwidth(
  clientPrivateKey: string,
  clientIP: string,
  serverPublicKey: string,
  serverEndpoint: string,
  serverPort: number,
  bandwidth?: string
): string {
  let config = `[Interface]
PrivateKey = ${clientPrivateKey}
Address = ${clientIP}/24
DNS = 8.8.8.8`;

  // Add bandwidth limiting if specified
  if (bandwidth && bandwidth !== 'unlimited') {
    config += `\n# Bandwidth limit: ${bandwidth}`;
    // Note: WireGuard doesn't have native bandwidth limiting
    // This would typically be handled by external tools like tc (traffic control)
    // We're adding it as a comment for documentation purposes
  }

  config += `\n\n[Peer]
PublicKey = ${serverPublicKey}
Endpoint = ${serverEndpoint}:${serverPort}
AllowedIPs = 0.0.0.0/0
PersistentKeepalive = 25`;

  return config;
}

export class SimpleController {
  /**
   * CREATE PEER - Generate WireGuard peer and return config
   * POST /api/create
   */
  async createPeer(req: Request, res: Response): Promise<void> {
    try {
      const { name = 'WireGuard Device', bandwidth = 'unlimited' }: CreatePeerRequest = req.body;

      // Generate WireGuard key pair
      const keyPair = generateWireGuardKeyPair();
      logger.info('Generated key pair:', { publicKey: keyPair.publicKey });

      // Get next available IP
      const assignedIPs = getAssignedIPs();
      const clientIP = getNextAvailableIP(assignedIPs);
      logger.info('Selected IP for new peer:', { clientIP, assignedIPs });

      // Add peer to WireGuard server with bandwidth limiting
      try {
        addPeerToServer(keyPair.publicKey, clientIP, bandwidth);
        logger.info('Successfully added peer to WireGuard server with bandwidth control:', { 
          publicKey: keyPair.publicKey,
          clientIP,
          bandwidth 
        });
      } catch (wgError) {
        logger.error('Failed to add peer to WireGuard server:', wgError);
        throw new Error(`WireGuard add peer failed: ${wgError}`);
      }

      // Verify peer was added successfully
      const updatedStatus = getWireGuardStatus();
      if (!updatedStatus.includes(keyPair.publicKey)) {
        throw new Error('Peer was not found in WireGuard status after adding');
      }

      // Generate client configuration with bandwidth settings
      const clientConfig = generateClientConfigWithBandwidth(
        keyPair.privateKey,
        clientIP,
        config.wireguard.serverPublicKey,
        config.wireguard.serverEndpoint,
        config.wireguard.serverPort,
        bandwidth
      );

      logger.info('Peer created successfully:', { 
        name,
        publicKey: keyPair.publicKey,
        clientIP,
        bandwidth
      });

      const response: ApiResponse = {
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
    } catch (error) {
      logger.error('Error creating peer:', error);
      
      const response: ApiResponse = {
        success: false,
        error: 'Failed to create peer',
        message: error instanceof Error ? error.message : 'Unable to create peer',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  }

  /**
   * DELETE PEER - Remove peer from WireGuard by public key
   * POST /api/delete
   */
  async deletePeer(req: Request, res: Response): Promise<void> {
    try {
      const { public_key }: DeletePeerRequest = req.body;

      if (!public_key) {
        const response: ApiResponse = {
          success: false,
          error: 'Missing public_key',
          message: 'public_key is required',
          timestamp: new Date().toISOString(),
        };
        res.status(400).json(response);
        return;
      }

      // Verify peer exists before deleting
      const currentStatus = getWireGuardStatus();
      if (!currentStatus.includes(public_key)) {
        logger.warn('Peer not found in WireGuard status:', { publicKey: public_key });
        // Still return success - idempotent operation
      }

      // Remove peer from WireGuard server (includes bandwidth cleanup)
      try {
        removePeerFromServer(public_key);
        logger.info('Successfully removed peer from WireGuard server with bandwidth cleanup');
      } catch (wgError) {
        logger.error('Failed to remove peer from WireGuard server:', wgError);
        throw new Error(`WireGuard remove peer failed: ${wgError}`);
      }

      // Verify peer was removed
      const updatedStatus = getWireGuardStatus();
      if (updatedStatus.includes(public_key)) {
        throw new Error('Peer still found in WireGuard status after removal');
      }

      logger.info('Peer deleted successfully:', { publicKey: public_key });

      const response: ApiResponse = {
        success: true,
        message: 'Peer deleted successfully',
        timestamp: new Date().toISOString(),
      };

      res.json(response);
    } catch (error) {
      logger.error('Error deleting peer:', error);
      
      const response: ApiResponse = {
        success: false,
        error: 'Failed to delete peer',
        message: error instanceof Error ? error.message : 'Unable to delete peer',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  }

  /**
   * DEBUG - View WireGuard status and cleanup invalid peers
   * GET /api/debug
   */
  async debug(req: Request, res: Response): Promise<void> {
    try {
      const wgStatus = getWireGuardStatus();
      const tcStatus = getTrafficControlStatus();
      const assignedIPs = getAssignedIPs();
      const cleanedPeers = cleanupInvalidPeers();
      
      const response: ApiResponse = {
        success: true,
        data: {
          wireguard_status: wgStatus,
          traffic_control_status: tcStatus,
          assigned_ips: assignedIPs,
          cleaned_peers: cleanedPeers,
          next_available_ip: getNextAvailableIP(assignedIPs)
        },
        message: 'Debug information retrieved',
        timestamp: new Date().toISOString(),
      };

      res.json(response);
    } catch (error) {
      logger.error('Error getting debug info:', error);
      
      const response: ApiResponse = {
        success: false,
        error: 'Failed to get debug info',
        message: error instanceof Error ? error.message : 'Unable to get debug info',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  }
}

export const simpleController = new SimpleController(); 