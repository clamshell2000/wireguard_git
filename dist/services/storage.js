"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.storageService = exports.StorageService = void 0;
const promises_1 = __importDefault(require("fs/promises"));
const path_1 = __importDefault(require("path"));
const logger_1 = require("./logger");
const DATA_DIR = path_1.default.join(process.cwd(), 'data');
const DEVICES_FILE = path_1.default.join(DATA_DIR, 'devices.json');
const USERS_FILE = path_1.default.join(DATA_DIR, 'users.json');
class StorageService {
    constructor() {
        this.data = {
            devices: [],
            users: [],
        };
        this.initStorage();
    }
    async initStorage() {
        try {
            await promises_1.default.mkdir(DATA_DIR, { recursive: true });
            await this.loadData();
            logger_1.logger.info('Storage service initialized', {
                devices: this.data.devices.length,
                users: this.data.users.length,
            });
        }
        catch (error) {
            logger_1.logger.error('Failed to initialize storage:', error);
        }
    }
    async loadData() {
        try {
            try {
                const devicesData = await promises_1.default.readFile(DEVICES_FILE, 'utf-8');
                this.data.devices = JSON.parse(devicesData);
            }
            catch (error) {
                this.data.devices = [];
                logger_1.logger.info('Devices file not found, starting with empty array');
            }
            try {
                const usersData = await promises_1.default.readFile(USERS_FILE, 'utf-8');
                this.data.users = JSON.parse(usersData);
            }
            catch (error) {
                this.data.users = [];
                logger_1.logger.info('Users file not found, starting with empty array');
            }
        }
        catch (error) {
            logger_1.logger.error('Failed to load data:', error);
        }
    }
    async saveData() {
        try {
            await Promise.all([
                promises_1.default.writeFile(DEVICES_FILE, JSON.stringify(this.data.devices, null, 2)),
                promises_1.default.writeFile(USERS_FILE, JSON.stringify(this.data.users, null, 2)),
            ]);
        }
        catch (error) {
            logger_1.logger.error('Failed to save data:', error);
            throw error;
        }
    }
    async getAllDevices() {
        return this.data.devices;
    }
    async getDevicesByUserId(userId) {
        return this.data.devices.filter(device => device.user_id === userId);
    }
    async getDevice(deviceId) {
        return this.data.devices.find(device => device.id === deviceId) || null;
    }
    async createDevice(deviceData) {
        const now = new Date().toISOString();
        const device = {
            id: this.generateId(),
            ...deviceData,
            created_at: now,
            updated_at: now,
        };
        this.data.devices.push(device);
        await this.saveData();
        logger_1.logger.info('Device created:', { deviceId: device.id, userId: device.user_id });
        return device;
    }
    async updateDevice(deviceId, updates) {
        const deviceIndex = this.data.devices.findIndex(device => device.id === deviceId);
        if (deviceIndex === -1) {
            throw new Error('Device not found');
        }
        this.data.devices[deviceIndex] = {
            ...this.data.devices[deviceIndex],
            ...updates,
            updated_at: new Date().toISOString(),
        };
        await this.saveData();
        logger_1.logger.info('Device updated:', { deviceId });
    }
    async deleteDevice(deviceId) {
        const deviceIndex = this.data.devices.findIndex(device => device.id === deviceId);
        if (deviceIndex === -1) {
            throw new Error('Device not found');
        }
        const device = this.data.devices[deviceIndex];
        this.data.devices.splice(deviceIndex, 1);
        await this.saveData();
        logger_1.logger.info('Device deleted:', { deviceId, userId: device.user_id });
    }
    async deleteDevicesByUserId(userId) {
        const beforeCount = this.data.devices.length;
        this.data.devices = this.data.devices.filter(device => device.user_id !== userId);
        const deletedCount = beforeCount - this.data.devices.length;
        if (deletedCount > 0) {
            await this.saveData();
            logger_1.logger.info('Devices deleted for user:', { userId, deletedCount });
        }
        return deletedCount;
    }
    async getAssignedIPs() {
        return this.data.devices
            .filter(device => device.is_active)
            .map(device => device.wireguard_ip);
    }
    async getUser(userId) {
        return this.data.users.find(user => user.id === userId) || null;
    }
    async createUser(userData) {
        const now = new Date().toISOString();
        const user = {
            ...userData,
            created_at: now,
            updated_at: now,
        };
        this.data.users.push(user);
        await this.saveData();
        logger_1.logger.info('User created:', { userId: user.id });
        return user;
    }
    async updateUser(userId, updates) {
        const userIndex = this.data.users.findIndex(user => user.id === userId);
        if (userIndex === -1) {
            throw new Error('User not found');
        }
        this.data.users[userIndex] = {
            ...this.data.users[userIndex],
            ...updates,
            updated_at: new Date().toISOString(),
        };
        await this.saveData();
        logger_1.logger.info('User updated:', { userId });
    }
    async deleteUser(userId) {
        const userIndex = this.data.users.findIndex(user => user.id === userId);
        if (userIndex !== -1) {
            this.data.users.splice(userIndex, 1);
            await this.saveData();
            logger_1.logger.info('User deleted:', { userId });
        }
        await this.deleteDevicesByUserId(userId);
    }
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }
}
exports.StorageService = StorageService;
exports.storageService = new StorageService();
//# sourceMappingURL=storage.js.map