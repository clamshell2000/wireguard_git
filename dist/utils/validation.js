"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateEmail = validateEmail;
exports.validatePassword = validatePassword;
exports.validateDeviceName = validateDeviceName;
exports.validatePublicKey = validatePublicKey;
exports.validateInviteToken = validateInviteToken;
exports.validateId = validateId;
exports.sanitizeString = sanitizeString;
exports.validatePagination = validatePagination;
exports.validateAllowedIPs = validateAllowedIPs;
const wireguard_1 = require("./wireguard");
function validateEmail(email) {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!email || typeof email !== 'string') {
        return { isValid: false, error: 'Email is required' };
    }
    if (email.length > 254) {
        return { isValid: false, error: 'Email too long' };
    }
    if (!emailRegex.test(email)) {
        return { isValid: false, error: 'Invalid email format' };
    }
    return { isValid: true };
}
function validatePassword(password) {
    if (!password || typeof password !== 'string') {
        return { isValid: false, error: 'Password is required' };
    }
    if (password.length < 8) {
        return { isValid: false, error: 'Password must be at least 8 characters' };
    }
    if (password.length > 128) {
        return { isValid: false, error: 'Password too long' };
    }
    const hasNumber = /\d/.test(password);
    const hasLower = /[a-z]/.test(password);
    const hasUpper = /[A-Z]/.test(password);
    if (!hasNumber || !hasLower || !hasUpper) {
        return {
            isValid: false,
            error: 'Password must contain at least one number, one lowercase and one uppercase letter'
        };
    }
    return { isValid: true };
}
function validateDeviceName(name) {
    if (!name || typeof name !== 'string') {
        return { isValid: false, error: 'Device name is required' };
    }
    const trimmedName = name.trim();
    if (trimmedName.length < 1) {
        return { isValid: false, error: 'Device name cannot be empty' };
    }
    if (trimmedName.length > 100) {
        return { isValid: false, error: 'Device name too long (max 100 characters)' };
    }
    const validNameRegex = /^[a-zA-Z0-9\s\-_]+$/;
    if (!validNameRegex.test(trimmedName)) {
        return {
            isValid: false,
            error: 'Device name can only contain letters, numbers, spaces, hyphens and underscores'
        };
    }
    return { isValid: true };
}
function validatePublicKey(publicKey) {
    if (!publicKey || typeof publicKey !== 'string') {
        return { isValid: false, error: 'Public key is required' };
    }
    if (!(0, wireguard_1.isValidWireGuardKey)(publicKey)) {
        return { isValid: false, error: 'Invalid WireGuard public key format' };
    }
    return { isValid: true };
}
function validateInviteToken(token) {
    if (!token || typeof token !== 'string') {
        return { isValid: false, error: 'Invite token is required' };
    }
    const tokenRegex = /^[a-f0-9]{64}$/;
    if (!tokenRegex.test(token)) {
        return { isValid: false, error: 'Invalid invite token format' };
    }
    return { isValid: true };
}
function validateId(id) {
    const numId = parseInt(id, 10);
    if (isNaN(numId) || numId <= 0) {
        return { isValid: false, error: 'Invalid ID' };
    }
    if (numId > 2147483647) {
        return { isValid: false, error: 'ID too large' };
    }
    return { isValid: true };
}
function sanitizeString(input) {
    if (!input || typeof input !== 'string') {
        return '';
    }
    return input
        .trim()
        .replace(/[<>'"&]/g, '')
        .substring(0, 1000);
}
function validatePagination(page, limit) {
    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 10;
    return {
        page: Math.max(1, Math.min(pageNum, 1000)),
        limit: Math.max(1, Math.min(limitNum, 100))
    };
}
function validateAllowedIPs(allowedIPs) {
    if (!Array.isArray(allowedIPs)) {
        return { isValid: false, error: 'Allowed IPs must be an array' };
    }
    if (allowedIPs.length === 0) {
        return { isValid: false, error: 'At least one allowed IP is required' };
    }
    for (const cidr of allowedIPs) {
        if (!cidr || typeof cidr !== 'string') {
            return { isValid: false, error: 'Each allowed IP must be a non-empty string' };
        }
        if (!(0, wireguard_1.isValidCIDR)(cidr)) {
            return { isValid: false, error: `Invalid IPv4 CIDR format: ${cidr}` };
        }
    }
    return { isValid: true };
}
//# sourceMappingURL=validation.js.map