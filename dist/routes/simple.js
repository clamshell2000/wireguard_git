"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const simple_1 = require("../controllers/simple");
const router = (0, express_1.Router)();
router.post('/create', simple_1.simpleController.createPeer.bind(simple_1.simpleController));
router.post('/delete', simple_1.simpleController.deletePeer.bind(simple_1.simpleController));
router.get('/debug', simple_1.simpleController.debug.bind(simple_1.simpleController));
exports.default = router;
//# sourceMappingURL=simple.js.map