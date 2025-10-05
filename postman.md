# WireGuard API - Postman Collection

## Environment Variables
Set these variables in Postman environment:
- `base_url`: `http://localhost:3000` (or your server URL)
- `api_key`: Your API key from environment

## 1. Core Peer Management

### 1.1 Create Peer with Monthly Data Limit
```http
POST {{base_url}}/api/create
Content-Type: application/json
X-API-Key: {{api_key}}

{
  "name": "Test Device with 2GB Limit",
  "monthly_data_limit_gb": 2
}
```

Expected Response:
```json
{
  "success": true,
  "data": {
    "public_key": "...",
    "private_key": "...",
    "client_ip": "10.0.0.2",
    "config": "[Interface]\nPrivateKey = ...",
    "bandwidth_limit_mbps": 10,
    "monthly_data_limit_gb": 2,
    "current_month_usage_gb": 0
  },
  "message": "Peer created successfully with 10Mbps bandwidth limit and 2GB monthly data limit"
}
```

### 1.2 Delete Peer
```http
POST {{base_url}}/api/delete
Content-Type: application/json
X-API-Key: {{api_key}}

{
  "public_key": "PEER_PUBLIC_KEY_HERE"
}
```

## 2. Monthly Data Management

### 2.1 Update Monthly Data Limit
```http
POST {{base_url}}/api/update-monthly-limit
Content-Type: application/json
X-API-Key: {{api_key}}

{
  "public_key": "PEER_PUBLIC_KEY_HERE",
  "monthly_limit_gb": 5
}
```

Expected Response:
```json
{
  "success": true,
  "client_ip": "10.0.0.2",
  "old_limit_gb": 2,
  "new_limit_gb": 5,
  "current_usage_gb": 1.25,
  "usage_percentage": 25.0,
  "message": "Monthly data limit updated successfully"
}
```

### 2.2 Get Peer Data Usage by IP
```http
GET {{base_url}}/api/data-usage/10.0.0.2
X-API-Key: {{api_key}}
```

Expected Response:
```json
{
  "success": true,
  "data_usage": {
    "peer_ip": "10.0.0.2",
    "public_key": "...",
    "monthly_limit_gb": 2,
    "current_usage_gb": 1.25,
    "usage_percentage": 62.5,
    "bytes_rx": 0,
    "bytes_tx": 0,
    "total_bytes": 1342177280,
    "reset_date": "2024-02-01T00:00:00.000Z",
    "is_limit_exceeded": false
  },
  "message": "Data usage retrieved successfully"
}
```

### 2.3 List All Data Usage
```http
GET {{base_url}}/api/data-usage
X-API-Key: {{api_key}}
```

Expected Response:
```json
{
  "success": true,
  "data_usage": [
    {
      "peer_ip": "10.0.0.2",
      "public_key": "...",
      "monthly_limit_gb": 2,
      "current_usage_gb": 1.25,
      "usage_percentage": 62.5,
      "bytes_rx": 0,
      "bytes_tx": 0,
      "total_bytes": 1342177280,
      "reset_date": "2024-02-01T00:00:00.000Z",
      "is_limit_exceeded": false
    }
  ],
  "message": "Found 1 peers with data usage tracking"
}
```

## 3. Bandwidth Management

### 3.1 Update Bandwidth Limit
```http
POST {{base_url}}/api/update-bandwidth
Content-Type: application/json
X-API-Key: {{api_key}}

{
  "public_key": "PEER_PUBLIC_KEY_HERE",
  "limit_mbps": 50
}
```

Expected Response:
```json
{
  "success": true,
  "client_ip": "10.0.0.2",
  "old_limit_mbps": 10,
  "new_limit_mbps": 50,
  "message": "Bandwidth limit updated successfully"
}
```

### 3.2 List Bandwidth Limits
```http
GET {{base_url}}/api/bandwidth-limits
X-API-Key: {{api_key}}
```

Expected Response:
```json
{
  "success": true,
  "peer_limits": [
    {
      "ip": "10.0.0.2",
      "limit_mbps": 50,
      "public_key": "..."
    }
  ],
  "message": "Found 1 peers with bandwidth limits"
}
```

## 4. Testing Scenarios

### 4.1 Complete Peer Lifecycle with 2GB Monthly Limit
1. Create peer with 2GB monthly limit
2. Check initial data usage (should be 0)
3. Update monthly limit to 5GB
4. Check updated data usage
5. Delete peer

### 4.2 Data Limit Enforcement Testing
1. Create peer with small limit (1GB)
2. Monitor usage growth
3. Check if bandwidth gets throttled when limit exceeded
4. Increase limit and verify bandwidth restoration

### 4.3 Multiple Peers Management
1. Create multiple peers with different limits
2. List all data usage
3. Update individual limits
4. Monitor collective usage

## 5. Error Scenarios

### 5.1 Invalid Monthly Limit
```http
POST {{base_url}}/api/create
Content-Type: application/json
X-API-Key: {{api_key}}

{
  "name": "Invalid Limit Test",
  "monthly_data_limit_gb": 150
}
```

Expected Error:
```json
{
  "success": false,
  "error": "Invalid monthly data limit",
  "message": "Monthly data limit must be between 1GB and 100GB"
}
```

### 5.2 Missing API Key
```http
GET {{base_url}}/api/data-usage
```

Expected Error:
```json
{
  "success": false,
  "error": "Unauthorized",
  "message": "API key is required"
}
```

### 5.3 Non-existent Peer
```http
GET {{base_url}}/api/data-usage/10.0.0.999
X-API-Key: {{api_key}}
```

Expected Error:
```json
{
  "success": false,
  "message": "No data usage tracking found for peer 10.0.0.999"
}
```

## 6. Notes

- Default monthly data limit: 2GB
- Default bandwidth limit: 10 Mbps
- Data resets on 1st day of each month
- Bandwidth throttled to 1 Mbps when monthly limit exceeded
- All timestamps in ISO 8601 format
- IP addresses assigned from 10.0.0.2 onwards 