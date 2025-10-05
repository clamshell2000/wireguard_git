export interface WireGuardKeyPair {
    publicKey: string;
    privateKey: string;
}
export interface WireGuardPeer {
    publicKey: string;
    allowedIPs: string;
    endpoint?: string;
    persistentKeepalive?: number;
}
export interface WireGuardConfig {
    interface: {
        privateKey: string;
        address: string;
        listenPort: number;
        dns?: string;
    };
    peers: WireGuardPeer[];
}
export declare function isValidIP(ip: string): boolean;
export declare function generateWireGuardKeyPair(): WireGuardKeyPair;
export declare function isValidWireGuardKey(key: string): boolean;
export declare function generateInviteToken(): string;
export declare function addPeerToServer(publicKey: string, allowedIP: string): void;
export declare function removePeerFromServer(publicKey: string): void;
export declare function getWireGuardStatus(): string;
export declare function generateClientConfig(clientPrivateKey: string, clientIP: string, serverPublicKey: string, serverEndpoint: string, serverPort: number): string;
export declare function getNextAvailableIP(assignedIPs: string[]): string;
export declare function isValidCIDR(cidr: string): boolean;
export declare function calculateAllowedIPs(includeIPs?: string[], excludeIPs?: string[]): string[];
export declare function backupWireGuardConfig(): string;
export declare function restoreWireGuardConfig(backupPath: string): void;
export declare function updatePeerAllowedIPs(publicKey: string, allowedIPs: string[]): void;
export declare function reloadWireGuardConfig(backupPath?: string): void;
export declare function applyBandwidthLimit(peerIP: string, limitMbps: number): void;
export declare function removeBandwidthLimit(peerIP: string): void;
export declare function updateBandwidthLimit(peerIP: string, newLimitMbps: number): void;
export declare function getBandwidthLimit(peerIP: string): number;
export declare function getAssignedIPs(): string[];
export declare function listPeerBandwidthLimits(): Array<{
    ip: string;
    limitMB: number;
}>;
export declare function applyDefaultBandwidthLimit(peerIP: string): void;
export declare function initializeMonthlyDataTracking(peerIP: string, publicKey?: string, monthlyLimitGB?: number): void;
export declare function updateMonthlyDataUsage(peerIP: string): void;
export declare function getPeerMonthlyDataUsage(peerIP: string): {
    monthlyLimitGB: number;
    currentUsageGB: number;
    usagePercentage: number;
    resetDate: string;
    isLimitExceeded: boolean;
};
export declare function updateMonthlyDataLimit(peerIP: string, newLimitGB: number): void;
export declare function getAllPeersMonthlyDataUsage(): Array<{
    peerIP: string;
    publicKey?: string;
    monthlyLimitGB: number;
    currentUsageGB: number;
    usagePercentage: number;
    resetDate: string;
    isLimitExceeded: boolean;
}>;
export declare function removeMonthlyDataTracking(peerIP: string): void;
//# sourceMappingURL=wireguard.d.ts.map