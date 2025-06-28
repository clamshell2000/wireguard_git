import { FirebaseUser, Subscription, Device } from '../types/firebase';
export declare class FirebaseService {
    verifyToken(idToken: string): Promise<any>;
    getUser(uid: string): Promise<FirebaseUser | null>;
    createOrUpdateUser(uid: string, userData: Partial<FirebaseUser>): Promise<void>;
    getUserSubscription(uid: string): Promise<Subscription | null>;
    hasActiveSubscription(uid: string): Promise<boolean>;
    getUserDevices(uid: string): Promise<Device[]>;
    createDevice(uid: string, deviceData: Omit<Device, 'id' | 'user_uid' | 'created_at' | 'updated_at'>): Promise<Device>;
    updateDevice(deviceId: string, updates: Partial<Device>): Promise<void>;
    deleteDevice(deviceId: string): Promise<void>;
    getDevice(deviceId: string): Promise<Device | null>;
    getAssignedIPs(): Promise<string[]>;
}
export declare const firebaseService: FirebaseService;
//# sourceMappingURL=firebase.d.ts.map