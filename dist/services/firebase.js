"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.firebaseService = exports.FirebaseService = void 0;
const firebase_1 = require("../config/firebase");
const logger_1 = require("./logger");
const firestore_1 = require("firebase-admin/firestore");
class FirebaseService {
    async verifyToken(idToken) {
        try {
            const decodedToken = await firebase_1.auth.verifyIdToken(idToken);
            return decodedToken;
        }
        catch (error) {
            logger_1.logger.error('Error verifying Firebase token:', error);
            throw new Error('Invalid or expired token');
        }
    }
    async getUser(uid) {
        try {
            const userDoc = await firebase_1.firestore.collection(firebase_1.collections.users).doc(uid).get();
            if (!userDoc.exists) {
                return null;
            }
            return userDoc.data();
        }
        catch (error) {
            logger_1.logger.error('Error getting user:', error);
            throw new Error('Failed to get user');
        }
    }
    async createOrUpdateUser(uid, userData) {
        try {
            const userRef = firebase_1.firestore.collection(firebase_1.collections.users).doc(uid);
            const userDoc = await userRef.get();
            const now = firestore_1.Timestamp.now();
            if (userDoc.exists) {
                await userRef.update({
                    ...userData,
                    updatedAt: now,
                    lastSignInAt: now,
                });
                logger_1.logger.info(`Updated user: ${uid}`);
            }
            else {
                await userRef.set({
                    uid,
                    ...userData,
                    createdAt: now,
                    updatedAt: now,
                    lastSignInAt: now,
                });
                logger_1.logger.info(`Created new user: ${uid}`);
            }
        }
        catch (error) {
            logger_1.logger.error('Error creating/updating user:', error);
            throw new Error('Failed to create/update user');
        }
    }
    async getUserSubscription(uid) {
        try {
            const ownedSubsQuery = await firebase_1.firestore
                .collection(firebase_1.collections.subscriptions)
                .where('owner_uid', '==', uid)
                .where('status', '==', 'active')
                .limit(1)
                .get();
            if (!ownedSubsQuery.empty) {
                return ownedSubsQuery.docs[0].data();
            }
            const sharedSubsQuery = await firebase_1.firestore
                .collection(firebase_1.collections.subscriptions)
                .where('shared_with', 'array-contains', uid)
                .where('status', '==', 'active')
                .limit(1)
                .get();
            if (!sharedSubsQuery.empty) {
                return sharedSubsQuery.docs[0].data();
            }
            return null;
        }
        catch (error) {
            logger_1.logger.error('Error getting user subscription:', error);
            throw new Error('Failed to get subscription');
        }
    }
    async hasActiveSubscription(uid) {
        const subscription = await this.getUserSubscription(uid);
        if (!subscription) {
            return false;
        }
        const now = new Date();
        const expiresAt = subscription.expires_date.toDate();
        return expiresAt > now;
    }
    async getUserDevices(uid) {
        try {
            const devicesQuery = await firebase_1.firestore
                .collection(firebase_1.collections.devices)
                .where('user_uid', '==', uid)
                .orderBy('created_at', 'desc')
                .get();
            return devicesQuery.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
        }
        catch (error) {
            logger_1.logger.error('Error getting user devices:', error);
            throw new Error('Failed to get devices');
        }
    }
    async createDevice(uid, deviceData) {
        try {
            const now = firestore_1.Timestamp.now();
            const deviceRef = firebase_1.firestore.collection(firebase_1.collections.devices).doc();
            const device = {
                id: deviceRef.id,
                user_uid: uid,
                ...deviceData,
                created_at: now,
                updated_at: now,
            };
            await deviceRef.set(device);
            logger_1.logger.info(`Created device for user ${uid}:`, { deviceId: device.id, deviceName: device.name });
            return device;
        }
        catch (error) {
            logger_1.logger.error('Error creating device:', error);
            throw new Error('Failed to create device');
        }
    }
    async updateDevice(deviceId, updates) {
        try {
            const deviceRef = firebase_1.firestore.collection(firebase_1.collections.devices).doc(deviceId);
            await deviceRef.update({
                ...updates,
                updated_at: firestore_1.Timestamp.now(),
            });
            logger_1.logger.info(`Updated device: ${deviceId}`);
        }
        catch (error) {
            logger_1.logger.error('Error updating device:', error);
            throw new Error('Failed to update device');
        }
    }
    async deleteDevice(deviceId) {
        try {
            await firebase_1.firestore.collection(firebase_1.collections.devices).doc(deviceId).delete();
            logger_1.logger.info(`Deleted device: ${deviceId}`);
        }
        catch (error) {
            logger_1.logger.error('Error deleting device:', error);
            throw new Error('Failed to delete device');
        }
    }
    async getDevice(deviceId) {
        try {
            const deviceDoc = await firebase_1.firestore.collection(firebase_1.collections.devices).doc(deviceId).get();
            if (!deviceDoc.exists) {
                return null;
            }
            return {
                id: deviceDoc.id,
                ...deviceDoc.data()
            };
        }
        catch (error) {
            logger_1.logger.error('Error getting device:', error);
            throw new Error('Failed to get device');
        }
    }
    async getAssignedIPs() {
        try {
            const devicesQuery = await firebase_1.firestore
                .collection(firebase_1.collections.devices)
                .where('is_active', '==', true)
                .get();
            return devicesQuery.docs.map(doc => doc.data().wireguard_ip);
        }
        catch (error) {
            logger_1.logger.error('Error getting assigned IPs:', error);
            throw new Error('Failed to get assigned IPs');
        }
    }
}
exports.FirebaseService = FirebaseService;
exports.firebaseService = new FirebaseService();
//# sourceMappingURL=firebase.js.map