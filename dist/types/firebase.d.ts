import { Timestamp } from 'firebase-admin/firestore';
export interface FirebaseUser {
    uid: string;
    email: string;
    displayName: string;
    emailVerified: boolean;
    disabled: boolean;
    createdAt: Timestamp;
    updatedAt: Timestamp;
    lastSignInAt?: Timestamp;
    phoneNumber?: string;
    photoURL?: string;
    providerData: {
        subscription_id?: string;
        temp_user?: boolean;
        expires_at?: Timestamp;
    };
}
export interface Subscription {
    id: string;
    owner_uid: string;
    package_id: string;
    package_name: string;
    platform: 'ios' | 'android' | 'mock';
    status: 'active' | 'expired' | 'cancelled' | 'pending';
    expires_date: Timestamp;
    created_at: Timestamp;
    updated_at: Timestamp;
    auto_renew_status: boolean;
    shared_with: string[];
    max_shared_users: number;
    raw_data?: {
        transaction_id?: string;
        original_transaction_id?: string;
        duration_months?: number;
        price?: string;
        currency?: string;
        created_by?: string;
        mock?: boolean;
        package_id?: string;
        package_name?: string;
        platform?: string;
    };
}
export interface SubscriptionPackage {
    id: string;
    name: string;
    display_name: string;
    description: string;
    duration_months: number;
    price: string;
    currency: string;
    max_shared_users: number;
    features: string[];
    platform?: string;
    active: boolean;
}
export interface Device {
    id: string;
    user_uid: string;
    name: string;
    public_key: string;
    wireguard_ip: string;
    created_at: Timestamp;
    updated_at: Timestamp;
    last_connected?: Timestamp;
    is_active: boolean;
    config?: string;
}
export interface InviteToken {
    token: string;
    creator_uid: string;
    expires_at: Timestamp;
    created_at: Timestamp;
    used_by?: string;
    used_at?: Timestamp;
    max_uses: number;
    current_uses: number;
}
export interface ApiResponse<T = any> {
    success: boolean;
    data?: T;
    error?: string | null;
    message: string;
    timestamp: string;
}
export interface PaginatedResponse<T = any> extends ApiResponse<T> {
    pagination?: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}
export interface WireGuardStatus {
    interface: string;
    public_key: string;
    listen_port: number;
    peers: WireGuardPeerStatus[];
}
export interface WireGuardPeerStatus {
    public_key: string;
    allowed_ips: string[];
    latest_handshake?: string;
    transfer_rx: number;
    transfer_tx: number;
    persistent_keepalive?: number;
}
//# sourceMappingURL=firebase.d.ts.map