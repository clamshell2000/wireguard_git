import { Request, Response } from 'express';
import { logger } from '../services/logger';
import { 
  generateWireGuardKeyPair, 
  generateClientConfig, 
  getNextAvailableIP,
  addPeerToServer,
  removePeerFromServer,
  getWireGuardStatus,
  getAssignedIPs,
  applyDefaultBandwidthLimit,
  removeBandwidthLimit,
  updateBandwidthLimit,
  getBandwidthLimit,
  listPeerBandwidthLimits,
  initializeMonthlyDataTracking,
  removeMonthlyDataTracking,
  getPeerMonthlyDataUsage,
  updateMonthlyDataLimit,
  getAllPeersMonthlyDataUsage
} from '../utils/wireguard';
import { config } from '../config/app';
import { 
  UpdateBandwidthRequest,
  UpdateBandwidthResponse,
  ListBandwidthResponse,
  UpdateMonthlyDataLimitRequest,
  UpdateMonthlyDataLimitResponse,
  MonthlyDataUsageResponse,
  PeerDataUsageResponse
} from '../types/api';

interface CreatePeerRequest {
  name?: string; // Optional device name for logging
  // Note: monthly_data_limit_gb removed - central server will manage data limits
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

export class SimpleController {
  /**
   * CREATE PEER - Generate WireGuard peer and return config (no automatic limits)
   * POST /api/create
   * Note: Bandwidth and data limits are managed by central server
   */
  async createPeer(req: Request, res: Response): Promise<void> {
    try {
      const { 
        name = 'WireGuard Device'
      }: CreatePeerRequest = req.body;

      // Note: monthly_data_limit_gb parameter is ignored
      // Central server will manage data limits separately

      // Generate WireGuard key pair
      const keyPair = generateWireGuardKeyPair();
      logger.info('Generated key pair:', { publicKey: keyPair.publicKey });

      // Get next available IP
      const assignedIPs = getAssignedIPs();
      const clientIP = getNextAvailableIP(assignedIPs);
      logger.info('Selected IP for new peer:', { clientIP, assignedIPs });

      // Add peer to WireGuard server
      try {
        addPeerToServer(keyPair.publicKey, clientIP);
        logger.info('Successfully added peer to WireGuard server:', { 
          publicKey: keyPair.publicKey,
          clientIP 
        });
      } catch (wgError) {
        logger.error('Failed to add peer to WireGuard server:', wgError);
        throw new Error(`WireGuard add peer failed: ${wgError}`);
      }

      // Note: Bandwidth and data limits are managed by central server
      // This server only creates peers without automatic limits
      logger.info('Peer created without automatic limits - central server will manage:', { 
        clientIP,
        note: 'Bandwidth and data limits will be applied by central server when needed'
      });

      // Verify peer was added successfully
      const updatedStatus = getWireGuardStatus();
      if (!updatedStatus.includes(keyPair.publicKey)) {
        throw new Error('Peer was not found in WireGuard status after adding');
      }

      // Generate client configuration
      const clientConfig = generateClientConfig(
        keyPair.privateKey,
        clientIP,
        config.wireguard.serverPublicKey,
        config.wireguard.serverEndpoint,
        config.wireguard.serverPort
      );

      logger.info('Peer created successfully:', { 
        name,
        publicKey: keyPair.publicKey,
        clientIP,
        note: 'No automatic limits applied - central server will manage'
      });

      const response: ApiResponse = {
        success: true,
        data: {
          public_key: keyPair.publicKey,
          private_key: keyPair.privateKey,
          client_ip: clientIP,
          config: clientConfig,
          bandwidth_limit_mbps: 0, // No limit applied by default
          monthly_data_limit_gb: 0, // No limit applied by default
          current_month_usage_gb: 0,
        },
        message: `Peer created successfully without automatic limits - central server will manage bandwidth and data limits`,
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

      // Get peer IP before deletion to remove bandwidth limit and data tracking
      let peerIP: string | undefined;
      try {
        const currentStatus = getWireGuardStatus();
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
      } catch (error) {
        logger.warn('Could not determine peer IP for cleanup:', error);
      }

      // Verify peer exists before deleting
      const currentStatus = getWireGuardStatus();
      if (!currentStatus.includes(public_key)) {
        logger.warn('Peer not found in WireGuard status:', { publicKey: public_key });
        // Still return success - idempotent operation
      }

      // Remove peer from WireGuard server
      try {
        removePeerFromServer(public_key);
        logger.info('Successfully removed peer from WireGuard server');
      } catch (wgError) {
        logger.error('Failed to remove peer from WireGuard server:', wgError);
        throw new Error(`WireGuard remove peer failed: ${wgError}`);
      }

      // Remove bandwidth limit and monthly data tracking if we found the peer IP
      if (peerIP) {
        try {
          removeBandwidthLimit(peerIP);
          logger.info('Removed bandwidth limit for peer:', { peerIP });
        } catch (bandwidthError) {
          logger.warn('Failed to remove bandwidth limit (peer still deleted):', bandwidthError);
        }

        try {
          removeMonthlyDataTracking(peerIP);
          logger.info('Removed monthly data tracking for peer:', { peerIP });
        } catch (dataError) {
          logger.warn('Failed to remove monthly data tracking (peer still deleted):', dataError);
        }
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
   * UPDATE BANDWIDTH - Update bandwidth limit for a peer
   * POST /api/update-bandwidth
   */
  async updateBandwidth(req: Request, res: Response): Promise<void> {
    try {
      const { public_key, client_ip, limit_mbps }: UpdateBandwidthRequest = req.body;

      // Validate required fields
      if (!public_key && !client_ip) {
        const response: UpdateBandwidthResponse = {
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
        const response: UpdateBandwidthResponse = {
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

      // Find client IP if only public_key provided
      let peerIP = client_ip;
      if (!peerIP && public_key) {
        try {
          const currentStatus = getWireGuardStatus();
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
        } catch (error) {
          logger.error('Error finding peer IP:', error);
        }
      }

      if (!peerIP) {
        const response: UpdateBandwidthResponse = {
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

      // Get current bandwidth limit
      const oldLimitMbps = getBandwidthLimit(peerIP);

      logger.info('Updating bandwidth limit:', { 
        publicKey: public_key,
        clientIP: peerIP,
        oldLimitMbps,
        newLimitMbps: limit_mbps
      });

      // Update bandwidth limit
      try {
        updateBandwidthLimit(peerIP, limit_mbps);
        logger.info('Successfully updated bandwidth limit');
      } catch (updateError) {
        logger.error('Failed to update bandwidth limit:', updateError);
        throw new Error(`Bandwidth update failed: ${updateError}`);
      }

      logger.info('Bandwidth limit updated successfully:', { 
        clientIP: peerIP,
        oldLimitMbps,
        newLimitMbps: limit_mbps
      });

      const response: UpdateBandwidthResponse = {
        success: true,
        client_ip: peerIP,
        old_limit_mbps: oldLimitMbps,
        new_limit_mbps: limit_mbps,
        message: 'Bandwidth limit updated successfully',
        timestamp: new Date().toISOString(),
      };

      res.json(response);

    } catch (error) {
      logger.error('Error updating bandwidth limit:', error);
      
      const response: UpdateBandwidthResponse = {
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

  /**
   * LIST BANDWIDTH LIMITS - Get bandwidth limits for all peers
   * GET /api/bandwidth-limits
   */
  async listBandwidthLimits(req: Request, res: Response): Promise<void> {
    try {
      logger.info('Fetching bandwidth limits for all peers');

      // Get all peer bandwidth limits
      const peerLimits = listPeerBandwidthLimits();

      // Enhance with public keys if possible
      const enhancedLimits = peerLimits.map(peer => {
        // Try to find public key for this IP
        let publicKey: string | undefined;
        try {
          const currentStatus = getWireGuardStatus();
          const lines = currentStatus.split('\n');
          
          for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (line.trim().startsWith('peer:')) {
              const keyMatch = line.match(/peer:\s*(\S+)/);
              if (keyMatch && keyMatch[1]) {
                // Check next few lines for allowed ips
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
        } catch (error) {
          // Ignore errors finding public key
        }

        return {
          ip: peer.ip,
          limit_mbps: peer.limitMB, // This is actually Mbps now
          public_key: publicKey
        };
      });

      logger.info('Successfully fetched bandwidth limits:', { count: enhancedLimits.length });

      const response: ListBandwidthResponse = {
        success: true,
        peer_limits: enhancedLimits,
        message: `Found ${enhancedLimits.length} peers with bandwidth limits`,
        timestamp: new Date().toISOString(),
      };

      res.json(response);

    } catch (error) {
      logger.error('Error listing bandwidth limits:', error);
      
      const response: ListBandwidthResponse = {
        success: false,
        peer_limits: [],
        message: error instanceof Error ? error.message : 'Failed to list bandwidth limits',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  }

  /**
   * UPDATE MONTHLY DATA LIMIT - Update monthly data limit for a peer
   * POST /api/update-monthly-limit
   */
  async updateMonthlyDataLimit(req: Request, res: Response): Promise<void> {
    try {
      const { public_key, client_ip, monthly_limit_gb }: UpdateMonthlyDataLimitRequest = req.body;

      // Validate required fields
      if (!public_key && !client_ip) {
        const response: UpdateMonthlyDataLimitResponse = {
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
        const response: UpdateMonthlyDataLimitResponse = {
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

      // Find client IP if only public_key provided
      let peerIP = client_ip;
      if (!peerIP && public_key) {
        try {
          const currentStatus = getWireGuardStatus();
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
        } catch (error) {
          logger.error('Error finding peer IP:', error);
        }
      }

      if (!peerIP) {
        const response: UpdateMonthlyDataLimitResponse = {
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

      // Get current data usage info
      let oldLimitGB = config.wireguard.defaultMonthlyDataLimitGB;
      let currentUsageGB = 0;
      try {
        const currentUsage = getPeerMonthlyDataUsage(peerIP);
        oldLimitGB = currentUsage.monthlyLimitGB;
        currentUsageGB = currentUsage.currentUsageGB;
      } catch (error) {
        logger.warn('Could not get current usage, using defaults:', error);
      }

      logger.info('Updating monthly data limit:', { 
        publicKey: public_key,
        clientIP: peerIP,
        oldLimitGB,
        newLimitGB: monthly_limit_gb
      });

      // Update monthly data limit
      try {
        updateMonthlyDataLimit(peerIP, monthly_limit_gb);
        logger.info('Successfully updated monthly data limit');
      } catch (updateError) {
        logger.error('Failed to update monthly data limit:', updateError);
        throw new Error(`Monthly data limit update failed: ${updateError}`);
      }

      // Get updated usage info
      const updatedUsage = getPeerMonthlyDataUsage(peerIP);

      logger.info('Monthly data limit updated successfully:', { 
        clientIP: peerIP,
        oldLimitGB,
        newLimitGB: monthly_limit_gb,
        currentUsageGB: updatedUsage.currentUsageGB,
        usagePercentage: updatedUsage.usagePercentage
      });

      const response: UpdateMonthlyDataLimitResponse = {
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

    } catch (error) {
      logger.error('Error updating monthly data limit:', error);
      
      const response: UpdateMonthlyDataLimitResponse = {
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

  /**
   * GET PEER DATA USAGE - Get monthly data usage for a specific peer
   * GET /api/data-usage/:peerIP
   */
  async getPeerDataUsage(req: Request, res: Response): Promise<void> {
    try {
      const { peerIP } = req.params;

      if (!peerIP) {
        const response: PeerDataUsageResponse = {
          success: false,
          data_usage: {} as any,
          message: 'Peer IP is required',
          timestamp: new Date().toISOString(),
        };
        res.status(400).json(response);
        return;
      }

      logger.info('Fetching data usage for peer:', { peerIP });

      // Get data usage
      const dataUsage = getPeerMonthlyDataUsage(peerIP);

      // Try to find public key for this IP
      let publicKey: string | undefined;
      try {
        const currentStatus = getWireGuardStatus();
        const lines = currentStatus.split('\n');
        
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (line.trim().startsWith('peer:')) {
            const keyMatch = line.match(/peer:\s*(\S+)/);
            if (keyMatch && keyMatch[1]) {
              // Check next few lines for allowed ips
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
      } catch (error) {
        // Ignore errors finding public key
      }

      logger.info('Successfully fetched peer data usage:', { peerIP, dataUsage });

      const response: PeerDataUsageResponse = {
        success: true,
        data_usage: {
          peer_ip: peerIP,
          public_key: publicKey,
          monthly_limit_gb: dataUsage.monthlyLimitGB,
          current_usage_gb: dataUsage.currentUsageGB,
          usage_percentage: dataUsage.usagePercentage,
          bytes_rx: 0, // Will be calculated from WireGuard status
          bytes_tx: 0, // Will be calculated from WireGuard status
          total_bytes: dataUsage.currentUsageGB * 1024 * 1024 * 1024,
          reset_date: dataUsage.resetDate,
          is_limit_exceeded: dataUsage.isLimitExceeded
        },
        message: 'Data usage retrieved successfully',
        timestamp: new Date().toISOString(),
      };

      res.json(response);

    } catch (error) {
      logger.error('Error fetching peer data usage:', error);
      
      const response: PeerDataUsageResponse = {
        success: false,
        data_usage: {} as any,
        message: error instanceof Error ? error.message : 'Failed to fetch data usage',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  }

  /**
   * LIST ALL DATA USAGE - Get monthly data usage for all peers
   * GET /api/data-usage
   */
  async listAllDataUsage(req: Request, res: Response): Promise<void> {
    try {
      logger.info('Fetching data usage for all peers');

      // Get all peers data usage
      const allUsage = getAllPeersMonthlyDataUsage();

      logger.info('Successfully fetched all data usage:', { count: allUsage.length });

      const response: MonthlyDataUsageResponse = {
        success: true,
        data_usage: allUsage.map(usage => ({
          peer_ip: usage.peerIP,
          public_key: usage.publicKey,
          monthly_limit_gb: usage.monthlyLimitGB,
          current_usage_gb: usage.currentUsageGB,
          usage_percentage: usage.usagePercentage,
          bytes_rx: 0, // Will be calculated from WireGuard status
          bytes_tx: 0, // Will be calculated from WireGuard status
          total_bytes: usage.currentUsageGB * 1024 * 1024 * 1024,
          reset_date: usage.resetDate,
          is_limit_exceeded: usage.isLimitExceeded
        })),
        message: `Found ${allUsage.length} peers with data usage tracking`,
        timestamp: new Date().toISOString(),
      };

      res.json(response);

    } catch (error) {
      logger.error('Error listing all data usage:', error);
      
      const response: MonthlyDataUsageResponse = {
        success: false,
        data_usage: [],
        message: error instanceof Error ? error.message : 'Failed to list data usage',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  }
}

export const simpleController = new SimpleController(); 