"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const webhook_1 = require("../controllers/webhook");
const auth_1 = require("../middleware/auth");
const validation_1 = require("../middleware/validation");
const router = (0, express_1.Router)();
router.post('/', auth_1.authenticateWebhook, (0, validation_1.validateRequest)({ body: validation_1.schemas.webhook }), webhook_1.webhookController.handleWebhook.bind(webhook_1.webhookController));
router.get('/stats', auth_1.authenticateApiKey, webhook_1.webhookController.getStats.bind(webhook_1.webhookController));
exports.default = router;
//# sourceMappingURL=webhook.js.map