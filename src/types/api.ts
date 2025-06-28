/**
 * Simplified API types for WireGuard server
 */

export interface Device {
  id: string;
  user_id: string;  // Simple string ID from anh Hà's system
  name: string;
  public_key: string;
  wireguard_ip: string;
  created_at: string;
  updated_at: string;
  last_connected?: string;
  is_active: boolean;
  config?: string;
}

export interface User {
  id: string;
  email?: string;
  display_name?: string;
  is_active: boolean;
  subscription_active: boolean;
  created_at: string;
  updated_at: string;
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

export interface CreateDeviceRequest {
  user_id: string;
  name: string;
  public_key?: string; // Optional, will generate if not provided
}

export interface UpdateDeviceRequest {
  name?: string;
  is_active?: boolean;
}

export interface WebhookRequest {
  action: 'delete_user' | 'suspend_user' | 'activate_user';
  user_id: string;
  reason?: string;
}

export interface ConfigResponse {
  config: string;
  qr_code: string;
  device: Device;
} 