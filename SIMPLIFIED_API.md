# WireGuard Simplified API Server

A simple HTTP proxy server for WireGuard VPN management with **real bandwidth limiting** using Linux traffic control (tc).

## Overview

This server provides 2 simple endpoints for Firebase to manage WireGuard peers with actual bandwidth enforcement:

- **Create Peer**: Generate WireGuard configuration with optional bandwidth limiting
- **Delete Peer**: Remove peer and cleanup bandwidth controls

## Features

- ✅ **Real Bandwidth Limiting**: Uses Linux `tc` (traffic control) with HTB qdisc
- ✅ **Automatic IP Management**: Sequential IP allocation (10.0.0.2, 10.0.0.3, etc.)
- ✅ **Self-Healing**: Cleanup invalid peers automatically  
- ✅ **API Key Security**: Secure authentication with headers
- ✅ **Comprehensive Logging**: Request tracking and security events
- ✅ **Debug Monitoring**: Real-time status and traffic control inspection

## API Endpoints

### Authentication
All API endpoints require authentication via header:
```bash
X-API-Key: 01TiDGxyUzzad2uTEDButD7QYYY4EstL
```

### 1. Create Peer
**POST** `/api/create`

Generate a new WireGuard peer with optional bandwidth limiting.

**Request Body:**
```json
{
  "name": "Device Name",           // Optional, default: "WireGuard Device"
  "bandwidth": "100M"              // Optional, default: "unlimited"
}
```

**Bandwidth Options:**
- `"100M"` - 100 Megabits per second
- `"1G"` - 1 Gigabit per second  
- `"50M"` - 50 Megabits per second
- `"unlimited"` - No bandwidth limiting (default)

**Response:**
```json
{
  "success": true,
  "data": {
    "public_key": "abc123...",
    "private_key": "def456...",
    "client_ip": "10.0.0.3",
    "bandwidth": "100M",
    "config": "[Interface]\nPrivateKey = ...\n..."
  },
  "message": "Peer created successfully",
  "timestamp": "2025-06-28T10:52:30.695Z"
}
```

**Example:**
```bash
curl -X POST http://localhost:3000/api/create \
  -H "Content-Type: application/json" \
  -H "X-API-Key: 01TiDGxyUzzad2uTEDButD7QYYY4EstL" \
  -d '{"name": "iPhone", "bandwidth": "100M"}'
```

### 2. Delete Peer  
**POST** `/api/delete`

Remove a peer and cleanup its bandwidth controls.

**Request Body:**
```json
{
  "public_key": "peer_public_key_here"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Peer deleted successfully",
  "timestamp": "2025-06-28T10:52:19.109Z"
}
```

**Example:**
```bash
curl -X POST http://localhost:3000/api/delete \
  -H "Content-Type: application/json" \
  -H "X-API-Key: 01TiDGxyUzzad2uTEDButD7QYYY4EstL" \
  -d '{"public_key": "abc123..."}'
```

## Monitoring Endpoints

### Health Check
**GET** `/health` (No auth required)
```bash
curl http://localhost:3000/health
```

### Debug Status  
**GET** `/api/debug` (Requires API key)

View WireGuard status, traffic control rules, and system information:

```bash
curl -H "X-API-Key: 01TiDGxyUzzad2uTEDButD7QYYY4EstL" \
  http://localhost:3000/api/debug
```

**Debug Response:**
```json
{
  "success": true,
  "data": {
    "wireguard_status": "interface: wg0\n  public key: ...",
    "traffic_control_status": "class htb 1:4 root prio 0 rate 100Mbit...",
    "assigned_ips": ["10.0.0.2", "10.0.0.4"],
    "cleaned_peers": [],
    "next_available_ip": "10.0.0.5"
  }
}
```

## Bandwidth Limiting Technical Details

### How It Works
The server implements **real bandwidth limiting** using Linux traffic control:

1. **HTB Qdisc**: Hierarchical Token Bucket queue discipline on `wg0` interface
2. **Per-IP Classes**: Each bandwidth-limited peer gets its own tc class
3. **IP Filtering**: U32 filters direct traffic from specific IPs to their bandwidth class
4. **Automatic Cleanup**: Bandwidth rules are removed when peers are deleted

### Traffic Control Commands
When you create a peer with `"bandwidth": "100M"`, the server runs:

```bash
# Setup HTB queue discipline (once)
sudo tc qdisc add dev wg0 root handle 1: htb default 999

# Create bandwidth class for IP 10.0.0.4
sudo tc class add dev wg0 parent 1: classid 1:4 htb rate 100mbit

# Filter traffic from this IP to the bandwidth class  
sudo tc filter add dev wg0 protocol ip parent 1:0 prio 1 \
  u32 match ip dst 10.0.0.4/32 flowid 1:4
```

### View Bandwidth Rules
```bash
# View active bandwidth classes
sudo tc -s class show dev wg0

# View IP filtering rules  
sudo tc filter show dev wg0
```

## Error Handling

### Common Error Responses
```json
{
  "success": false,
  "error": "Failed to create peer",
  "message": "No available IP addresses in pool",
  "timestamp": "2025-06-28T10:52:30.695Z"
}
```

### Status Codes
- `200` - Success
- `201` - Created successfully  
- `400` - Bad request (missing required fields)
- `401` - Unauthorized (invalid API key)
- `500` - Server error (WireGuard/system issue)

## Configuration

### Environment Variables
```bash
# Server configuration
PORT=3000
NODE_ENV=production

# API Authentication  
API_KEY=01TiDGxyUzzad2uTEDButD7QYYY4EstL

# WireGuard Server Settings
WG_SERVER_PUBLIC_KEY=Qd2mXBN+tzezclC5BeJRViCpb77vpS0ckfViFrRmIA8=
WG_SERVER_ENDPOINT=54.151.168.34
WG_SERVER_PORT=51820
```

### Server Requirements
- Ubuntu/Debian Linux with `sudo` access
- WireGuard installed (`wg` and `wg-quick` commands)
- Traffic control tools (`tc` command)  
- Node.js 18+ with TypeScript

## Firebase Integration

### Example Firebase Cloud Function
```javascript
const functions = require('firebase-functions');

exports.createVPNPeer = functions.https.onCall(async (data, context) => {
  // Verify user authentication
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User not authenticated');
  }

  try {
    const response = await fetch('http://your-wireguard-server:3000/api/create', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': '01TiDGxyUzzad2uTEDButD7QYYY4EstL'
      },
      body: JSON.stringify({
        name: data.deviceName || 'Firebase Device',
        bandwidth: data.plan === 'premium' ? '1G' : '100M'
      })
    });

    const result = await response.json();
    
    if (result.success) {
      // Save peer info to Firestore
      await admin.firestore().collection('vpn_peers').add({
        userId: context.auth.uid,
        publicKey: result.data.public_key,
        clientIP: result.data.client_ip,
        bandwidth: result.data.bandwidth,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      return {
        config: result.data.config,
        bandwidth: result.data.bandwidth
      };
    } else {
      throw new functions.https.HttpsError('internal', result.message);
    }
  } catch (error) {
    throw new functions.https.HttpsError('internal', 'Failed to create VPN peer');
  }
});
```

## Security Features

- **API Key Authentication**: All endpoints require valid API key
- **Input Validation**: Sanitize all inputs to prevent injection attacks  
- **Sudo Command Safety**: Validate WireGuard keys and IPs before shell execution
- **Request Logging**: Track all API calls with IP addresses and timestamps
- **Error Handling**: Detailed logging without exposing sensitive information

## Deployment

### 1. Start Server
```bash
npm install
npm run build  
npm start
```

### 2. Verify WireGuard
```bash
# Check WireGuard interface
sudo wg show wg0

# Check traffic control
sudo tc -s class show dev wg0
```

### 3. Test API
```bash
# Health check
curl http://localhost:3000/health

# Create test peer
curl -X POST http://localhost:3000/api/create \
  -H "Content-Type: application/json" \
  -H "X-API-Key: 01TiDGxyUzzad2uTEDButD7QYYY4EstL" \
  -d '{"name": "Test", "bandwidth": "50M"}'
```

## Production Notes

- **Firewall**: Only allow necessary ports (3000 for API, 51820 for WireGuard)
- **SSL/TLS**: Use reverse proxy (nginx) for HTTPS in production
- **Monitoring**: Monitor traffic control rules and WireGuard peer status
- **Backup**: Regularly backup `/etc/wireguard/wg0.conf`
- **Log Rotation**: Configure log rotation for application logs

The server is now ready for production deployment with real bandwidth limiting capabilities! 🚀 