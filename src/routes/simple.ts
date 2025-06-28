import { Router } from 'express';
import { simpleController } from '../controllers/simple';

const router = Router();

/**
 * POST /api/create
 * Create WireGuard peer and return config + QR code
 */
router.post('/create', simpleController.createPeer.bind(simpleController));

/**
 * POST /api/delete
 * Delete WireGuard peer by public key
 */
router.post('/delete', simpleController.deletePeer.bind(simpleController));

/**
 * GET /api/debug
 * Debug WireGuard status and cleanup invalid peers
 */
router.get('/debug', simpleController.debug.bind(simpleController));

export default router; 