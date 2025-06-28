"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const device_1 = require("../controllers/device");
const auth_1 = require("../middleware/auth");
const validation_1 = require("../middleware/validation");
const router = (0, express_1.Router)();
router.use(auth_1.authenticateApiKey);
router.get('/', (0, validation_1.validateRequest)({ query: validation_1.schemas.pagination }), device_1.deviceController.getDevices.bind(device_1.deviceController));
router.post('/', (0, validation_1.validateRequest)({ body: validation_1.schemas.createDevice }), device_1.deviceController.createDevice.bind(device_1.deviceController));
router.post('/generate', (0, validation_1.validateRequest)({ body: validation_1.schemas.generateDevice }), device_1.deviceController.generateDevice.bind(device_1.deviceController));
router.put('/:deviceId', (0, validation_1.validateRequest)({
    params: validation_1.schemas.deviceId,
    body: validation_1.schemas.updateDevice
}), device_1.deviceController.updateDevice.bind(device_1.deviceController));
router.delete('/:deviceId', (0, validation_1.validateRequest)({ params: validation_1.schemas.deviceId }), device_1.deviceController.deleteDevice.bind(device_1.deviceController));
router.post('/:deviceId/config', (0, validation_1.validateRequest)({
    params: validation_1.schemas.deviceId,
    body: validation_1.schemas.generateConfig
}), device_1.deviceController.generateConfig.bind(device_1.deviceController));
exports.default = router;
//# sourceMappingURL=device.js.map