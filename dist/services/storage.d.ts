import { Device, User } from '../types/api';
export declare class StorageService {
    private data;
    constructor();
    private initStorage;
    private loadData;
    private saveData;
    getAllDevices(): Promise<Device[]>;
    getDevicesByUserId(userId: string): Promise<Device[]>;
    getDevice(deviceId: string): Promise<Device | null>;
    createDevice(deviceData: Omit<Device, 'id' | 'created_at' | 'updated_at'>): Promise<Device>;
    updateDevice(deviceId: string, updates: Partial<Device>): Promise<void>;
    deleteDevice(deviceId: string): Promise<void>;
    deleteDevicesByUserId(userId: string): Promise<number>;
    getAssignedIPs(): Promise<string[]>;
    getUser(userId: string): Promise<User | null>;
    createUser(userData: Omit<User, 'created_at' | 'updated_at'>): Promise<User>;
    updateUser(userId: string, updates: Partial<User>): Promise<void>;
    deleteUser(userId: string): Promise<void>;
    private generateId;
}
export declare const storageService: StorageService;
//# sourceMappingURL=storage.d.ts.map