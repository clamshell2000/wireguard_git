"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const user_1 = require("../controllers/user");
const auth_1 = require("../middleware/auth");
const validation_1 = require("../middleware/validation");
const router = (0, express_1.Router)();
router.post('/init', auth_1.authenticateToken, (0, validation_1.validateRequest)({ body: validation_1.schemas.userInit }), user_1.userController.initUser.bind(user_1.userController));
router.get('/profile', auth_1.authenticateToken, user_1.userController.getProfile.bind(user_1.userController));
router.get('/subscription', auth_1.authenticateToken, user_1.userController.getSubscription.bind(user_1.userController));
exports.default = router;
//# sourceMappingURL=user.js.map