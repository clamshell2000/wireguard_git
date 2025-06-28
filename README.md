# WireGuard Proxy Server

**Siêu đơn giản WireGuard management server** cho Firebase integration.

## 🎯 Mục đích

Server này là **proxy layer** giữa Firebase và WireGuard server, chỉ cung cấp 2 endpoints:

1. **Tạo peer** → Trả về WireGuard config với bandwidth settings  
2. **Xóa peer** → Xóa peer khỏi WireGuard server

Firebase (anh Hà) sẽ quản lý toàn bộ user logic, authentication, payments. Server này chỉ là **WireGuard helper**.

## 🏗️ Architecture

```
Mobile App ↔ Firebase (anh Hà) ↔ WireGuard Proxy Server ↔ WireGuard
```

- **Firebase**: User management, auth, payments, data storage
- **WireGuard Server**: Chỉ tạo/xóa peers, không lưu gì

## 🚀 Quick Start

### 1. Installation

```bash
npm install
```

### 2. Configuration

```bash
# Copy environment file
cp .env.example .env

# Edit configuration
nano .env
```

Required environment variables:
```bash
PORT=3000
API_KEY=your-super-secure-api-key-here
WIREGUARD_SERVER_PUBLIC_KEY=your_actual_server_public_key
WIREGUARD_SERVER_ENDPOINT=your-server.com
WIREGUARD_SERVER_PORT=51820
```

### 3. Run Server

```bash
# Development
npm run dev

# Production
npm run build
npm start
```

## 📡 API Endpoints

### Create Peer
```bash
POST /api/create
Content-Type: application/json
X-API-Key: your-api-key-here

{
  "name": "Device Name (optional)",
  "bandwidth": "100M" // Optional: "100M", "1G", "unlimited"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "public_key": "aWA2QT5CATI7R7RYXbFDL2ya2+WL49QVN4zRoatxbUY=",
    "private_key": "mN5YHIOiflnLggNL55hGHzv8/MeNPQD3C9qQbUszPmU=",
    "client_ip": "10.0.0.2",
    "bandwidth": "100M",
    "config": "[Interface]\n...\n# Bandwidth limit: 100M\n[Peer]\n..."
  }
}
```

### Delete Peer
```bash
POST /api/delete
Content-Type: application/json
X-API-Key: your-api-key-here

{
  "public_key": "aWA2QT5CATI7R7RYXbFDL2ya2+WL49QVN4zRoatxbUY="
}
```

### Health Check
```bash
GET /health
```

### Debug (Optional)
```bash
GET /api/debug
X-API-Key: your-api-key-here
```
Shows WireGuard status, assigned IPs, and cleans up invalid peers.

## 📖 Detailed Documentation

- **[SIMPLIFIED_API.md](./SIMPLIFIED_API.md)** - Complete API documentation với Firebase examples
- **[SUMMARY.md](./SUMMARY.md)** - Project overview và development history

## 🛠️ Tech Stack

- **TypeScript** + **Express.js** - Server framework
- **Winston** - Logging
- **WireGuard CLI** - Direct WireGuard management
- **Bandwidth Control** - Configurable bandwidth limits per peer

## 🔒 Security Features

- **API Key Authentication** - `X-API-Key` header required for all `/api/*` endpoints
- **Security Headers** - XSS protection, content type sniffing prevention, frame options
- **Request Logging** - Comprehensive logging with IP tracking and security events
- **Input Validation** - Public key format validation and IP address validation
- **Error Handling** - Secure error responses without sensitive information exposure

## 📁 Project Structure

```
src/
├── controllers/simple.ts    # 2 main endpoints
├── routes/simple.ts         # Routing
├── services/logger.ts       # Logging service
├── utils/
│   ├── wireguard.ts        # WireGuard operations
│   ├── qrcode.ts           # QR code generation
│   └── validation.ts       # Input validation
├── config/app.ts           # Configuration
└── server.ts               # Express server
```

## 🔧 Development

```bash
# Watch mode
npm run dev

# Build
npm run build

# Test endpoints
curl -X POST http://localhost:3000/api/create \
  -H "Content-Type: application/json" \
  -H "X-API-Key: your-api-key-here" \
  -d '{"name": "Test Device", "bandwidth": "100M"}'

curl -X POST http://localhost:3000/api/delete \
  -H "Content-Type: application/json" \
  -H "X-API-Key: your-api-key-here" \
  -d '{"public_key": "YOUR_PUBLIC_KEY"}'
```

## 📋 Requirements

- **Node.js** 18+
- **WireGuard** installed on server
- **sudo** access for `wg` commands

## 🤝 Integration với Firebase

Xem [SIMPLIFIED_API.md](./SIMPLIFIED_API.md) để có complete Firebase Functions examples.

**Workflow:**
1. User thanh toán → Firebase call `/api/create` với bandwidth settings
2. Firebase lưu config vào Firestore
3. Mobile app lấy config từ Firestore → Import vào VPN app
4. User hết hạn → Firebase call `/api/delete`

## 📝 License

MIT License - Simple và clean như server này! 🎉 