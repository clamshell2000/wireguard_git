"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.userController = exports.UserController = void 0;
const firebase_1 = require("../services/firebase");
const logger_1 = require("../services/logger");
const firestore_1 = require("firebase-admin/firestore");
class UserController {
    async initUser(req, res) {
        try {
            const userId = req.user.uid;
            const { displayName, email } = req.body;
            const userData = {
                uid: userId,
                email: email || req.user.email,
                displayName: displayName || req.user.displayName || 'User',
                emailVerified: req.user.email_verified || false,
                disabled: false,
                providerData: {
                    temp_user: req.user.temp_user || false,
                    expires_at: req.user.expires_at ? firestore_1.Timestamp.fromDate(new Date(req.user.expires_at * 1000)) : undefined,
                },
            };
            await firebase_1.firebaseService.createOrUpdateUser(userId, userData);
            const existingUser = await firebase_1.firebaseService.getUser(userId);
            const isNewUser = !existingUser;
            const subscription = await firebase_1.firebaseService.getUserSubscription(userId);
            const response = {
                success: true,
                data: {
                    uid: userId,
                    exists: !isNewUser,
                    subscription_id: subscription?.id || null,
                },
                message: isNewUser ? 'User profile created successfully' : 'User already exists, updated login time',
                timestamp: new Date().toISOString(),
            };
            logger_1.logger.info(`User ${isNewUser ? 'created' : 'updated'}:`, { userId, email: userData.email });
            res.json(response);
        }
        catch (error) {
            logger_1.logger.error('Error initializing user:', error);
            const response = {
                success: false,
                error: 'Failed to initialize user',
                message: 'Unable to create or update user profile',
                timestamp: new Date().toISOString(),
            };
            res.status(500).json(response);
        }
    }
    async getProfile(req, res) {
        try {
            const userId = req.user.uid;
            const user = await firebase_1.firebaseService.getUser(userId);
            if (!user) {
                const response = {
                    success: false,
                    error: 'User not found',
                    message: 'User profile does not exist',
                    timestamp: new Date().toISOString(),
                };
                res.status(404).json(response);
                return;
            }
            const devices = await firebase_1.firebaseService.getUserDevices(userId);
            const subscription = await firebase_1.firebaseService.getUserSubscription(userId);
            const response = {
                success: true,
                data: {
                    profile: {
                        uid: user.uid,
                        email: user.email,
                        displayName: user.displayName,
                        emailVerified: user.emailVerified,
                        createdAt: user.createdAt,
                        lastSignInAt: user.lastSignInAt,
                    },
                    devices: devices.map(device => ({
                        id: device.id,
                        name: device.name,
                        created_at: device.created_at,
                        is_active: device.is_active,
                    })),
                    subscription: subscription ? {
                        id: subscription.id,
                        package_name: subscription.package_name,
                        status: subscription.status,
                        expires_date: subscription.expires_date,
                        is_owner: subscription.owner_uid === userId,
                    } : null,
                },
                message: 'User profile retrieved successfully',
                timestamp: new Date().toISOString(),
            };
            res.json(response);
        }
        catch (error) {
            logger_1.logger.error('Error getting user profile:', error);
            const response = {
                success: false,
                error: 'Failed to get user profile',
                message: 'Unable to retrieve user profile',
                timestamp: new Date().toISOString(),
            };
            res.status(500).json(response);
        }
    }
    async getSubscription(req, res) {
        try {
            const userId = req.user.uid;
            const subscription = await firebase_1.firebaseService.getUserSubscription(userId);
            const hasSubscription = await firebase_1.firebaseService.hasActiveSubscription(userId);
            if (!subscription) {
                const response = {
                    success: true,
                    data: {
                        subscription: null,
                        has_subscription: false,
                    },
                    message: 'No active subscription found',
                    timestamp: new Date().toISOString(),
                };
                res.json(response);
                return;
            }
            const response = {
                success: true,
                data: {
                    subscription: {
                        id: subscription.id,
                        package_id: subscription.package_id,
                        status: subscription.status,
                        platform: subscription.platform,
                        expires_date: subscription.expires_date,
                        auto_renew_status: subscription.auto_renew_status,
                        is_owner: subscription.owner_uid === userId,
                        is_shared: subscription.shared_with.includes(userId),
                    },
                    has_subscription: hasSubscription,
                },
                message: 'Subscription info retrieved successfully',
                timestamp: new Date().toISOString(),
            };
            res.json(response);
        }
        catch (error) {
            logger_1.logger.error('Error getting subscription:', error);
            const response = {
                success: false,
                error: 'Failed to get subscription',
                message: 'Unable to retrieve subscription information',
                timestamp: new Date().toISOString(),
            };
            res.status(500).json(response);
        }
    }
}
exports.UserController = UserController;
exports.userController = new UserController();
//# sourceMappingURL=user.js.map