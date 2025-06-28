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
export declare function addPeerToServer(publicKey: string, allowedIP: string, bandwidth?: string): void;
export declare function removePeerFromServer(publicKey: string): void;
export declare function getWireGuardStatus(): string;
export declare function getTrafficControlStatus(): string;
export declare function syncDatabaseWithWireGuard(devices: Array<{
    publicKey: string;
    wireguardIp: string;
}>, logger?: any): void;
export declare function generateClientConfig(clientPrivateKey: string, clientIP: string, serverPublicKey: string, serverEndpoint: string, serverPort: number): string;
export declare function getNextAvailableIP(assignedIPs: string[]): string;
export declare function readPeersFromConfig(): WireGuardPeer[];
export declare function createPeer(publicKey: string, allowedIP: string): {
    success: boolean;
    peer: WireGuardPeer;
};
export declare function updatePeer(publicKey: string, newAllowedIP: string): {
    success: boolean;
    peer: WireGuardPeer;
};
export declare function deletePeer(publicKey: string): {
    success: boolean;
    message: string;
};
export declare function getAllPeersWithStatus(): Array<WireGuardPeer & {
    isActive: boolean;
    lastHandshake?: string | undefined;
}>;
//# sourceMappingURL=wireguard.d.ts.map