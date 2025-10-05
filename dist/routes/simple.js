"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const simple_1 = require("../controllers/simple");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
router.use(auth_1.validateApiKey);
router.post('/create', simple_1.simpleController.createPeer.bind(simple_1.simpleController));
router.post('/delete', simple_1.simpleController.deletePeer.bind(simple_1.simpleController));
router.post('/update-bandwidth', simple_1.simpleController.updateBandwidth.bind(simple_1.simpleController));
router.get('/bandwidth-limits', simple_1.simpleController.listBandwidthLimits.bind(simple_1.simpleController));
router.post('/update-monthly-limit', simple_1.simpleController.updateMonthlyDataLimit.bind(simple_1.simpleController));
router.get('/data-usage', simple_1.simpleController.listAllDataUsage.bind(simple_1.simpleController));
router.get('/data-usage/:peerIP', simple_1.simpleController.getPeerDataUsage.bind(simple_1.simpleController));
exports.default = router;
//# sourceMappingURL=simple.js.map