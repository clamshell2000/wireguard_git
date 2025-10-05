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
  monthly_data_limit_gb?: number; // Monthly data limit in GB
  current_month_usage_gb?: number; // Current month usage in GB
  data_reset_date?: string; // Next reset date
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
  monthly_data_limit_gb?: number; // Optional, defaults to 2GB
}

export interface UpdateDeviceRequest {
  name?: string;
  is_active?: boolean;
  monthly_data_limit_gb?: number;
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

export interface UpdateAllowedIPsRequest {
  public_key: string;              // Required – identifies the peer
  include_ips?: string[];          // Optional – CIDR IPs to force through VPN
  exclude_ips?: string[];          // Optional – IPs to bypass VPN
  allowed_ips?: string;            // Optional – if present, completely overrides
}

export interface UpdateAllowedIPsResponse {
  success: boolean;
  new_allowed_ips: string[];
  excluded?: string[];
  included?: string[];
  message: string;
  timestamp: string;
}

export interface UpdateBandwidthRequest {
  public_key?: string;              // Optional if using client_ip instead
  client_ip?: string;               // Optional if using public_key instead  
  limit_mbps: number;               // Bandwidth limit in Mbps (1-1000)
}

export interface UpdateBandwidthResponse {
  success: boolean;
  client_ip: string;
  old_limit_mbps: number;
  new_limit_mbps: number;
  message: string;
  timestamp: string;
}

export interface ListBandwidthResponse {
  success: boolean;
  peer_limits: Array<{
    ip: string;
    limit_mbps: number;
    public_key?: string;
  }>;
  message: string;
  timestamp: string;
}

// New interfaces for monthly data usage tracking
export interface MonthlyDataUsage {
  peer_ip: string;
  public_key?: string;
  monthly_limit_gb: number;
  current_usage_gb: number;
  usage_percentage: number;
  bytes_rx: number;
  bytes_tx: number;
  total_bytes: number;
  reset_date: string;
  is_limit_exceeded: boolean;
}

export interface UpdateMonthlyDataLimitRequest {
  public_key?: string;
  client_ip?: string;
  monthly_limit_gb: number; // Monthly limit in GB (1-100)
}

export interface UpdateMonthlyDataLimitResponse {
  success: boolean;
  client_ip: string;
  old_limit_gb: number;
  new_limit_gb: number;
  current_usage_gb: number;
  usage_percentage: number;
  message: string;
  timestamp: string;
}

export interface MonthlyDataUsageResponse {
  success: boolean;
  data_usage: MonthlyDataUsage[];
  message: string;
  timestamp: string;
}

export interface PeerDataUsageResponse {
  success: boolean;
  data_usage: MonthlyDataUsage;
  message: string;
  timestamp: string;
} 