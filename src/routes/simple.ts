import { Router } from 'express';
import { simpleController } from '../controllers/simple';
import { validateApiKey } from '../middleware/auth';

const router = Router();

// Apply API key authentication to all routes
router.use(validateApiKey);

/**
 * POST /api/create
 * Create WireGuard peer and return config with bandwidth and monthly data limits
 */
router.post('/create', simpleController.createPeer.bind(simpleController));

/**
 * POST /api/delete
 * Delete WireGuard peer by public key
 */
router.post('/delete', simpleController.deletePeer.bind(simpleController));

/**
 * POST /api/update-bandwidth
 * Update bandwidth limit for a specific peer
 */
router.post('/update-bandwidth', simpleController.updateBandwidth.bind(simpleController));

/**
 * GET /api/bandwidth-limits
 * List bandwidth limits for all peers
 */
router.get('/bandwidth-limits', simpleController.listBandwidthLimits.bind(simpleController));

/**
 * POST /api/update-monthly-limit
 * Update monthly data limit for a specific peer
 */
router.post('/update-monthly-limit', simpleController.updateMonthlyDataLimit.bind(simpleController));

/**
 * GET /api/data-usage
 * List monthly data usage for all peers
 */
router.get('/data-usage', simpleController.listAllDataUsage.bind(simpleController));

/**
 * GET /api/data-usage/:peerIP
 * Get monthly data usage for a specific peer
 */
router.get('/data-usage/:peerIP', simpleController.getPeerDataUsage.bind(simpleController));

export default router; 