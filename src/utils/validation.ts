import { isValidWireGuardKey, isValidCIDR } from './wireguard';

/**
 * Input validation utilities for security
 */

export interface ValidationResult {
  isValid: boolean;
  error?: string;
}

/**
 * Validate email format
 */
export function validateEmail(email: string): ValidationResult {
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

/**
 * Validate password strength
 */
export function validatePassword(password: string): ValidationResult {
  if (!password || typeof password !== 'string') {
    return { isValid: false, error: 'Password is required' };
  }
  
  if (password.length < 8) {
    return { isValid: false, error: 'Password must be at least 8 characters' };
  }
  
  if (password.length > 128) {
    return { isValid: false, error: 'Password too long' };
  }
  
  // Check for at least one number, one lowercase, one uppercase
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

/**
 * Validate device name
 */
export function validateDeviceName(name: string): ValidationResult {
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
  
  // Only allow alphanumeric, spaces, hyphens, underscores
  const validNameRegex = /^[a-zA-Z0-9\s\-_]+$/;
  if (!validNameRegex.test(trimmedName)) {
    return { 
      isValid: false, 
      error: 'Device name can only contain letters, numbers, spaces, hyphens and underscores' 
    };
  }
  
  return { isValid: true };
}

/**
 * Validate WireGuard public key
 */
export function validatePublicKey(publicKey: string): ValidationResult {
  if (!publicKey || typeof publicKey !== 'string') {
    return { isValid: false, error: 'Public key is required' };
  }
  
  if (!isValidWireGuardKey(publicKey)) {
    return { isValid: false, error: 'Invalid WireGuard public key format' };
  }
  
  return { isValid: true };
}

/**
 * Validate invite token
 */
export function validateInviteToken(token: string): ValidationResult {
  if (!token || typeof token !== 'string') {
    return { isValid: false, error: 'Invite token is required' };
  }
  
  // Invite tokens are 64-char hex strings
  const tokenRegex = /^[a-f0-9]{64}$/;
  if (!tokenRegex.test(token)) {
    return { isValid: false, error: 'Invalid invite token format' };
  }
  
  return { isValid: true };
}

/**
 * Validate numeric ID
 */
export function validateId(id: any): ValidationResult {
  const numId = parseInt(id, 10);
  
  if (isNaN(numId) || numId <= 0) {
    return { isValid: false, error: 'Invalid ID' };
  }
  
  if (numId > 2147483647) { // Max PostgreSQL integer
    return { isValid: false, error: 'ID too large' };
  }
  
  return { isValid: true };
}

/**
 * Sanitize string input (remove potential XSS)
 */
export function sanitizeString(input: string): string {
  if (!input || typeof input !== 'string') {
    return '';
  }
  
  return input
    .trim()
    .replace(/[<>'"&]/g, '') // Remove potential XSS characters
    .substring(0, 1000); // Limit length
}

/**
 * Validate pagination parameters
 */
export function validatePagination(page?: any, limit?: any): { page: number; limit: number } {
  const pageNum = parseInt(page, 10) || 1;
  const limitNum = parseInt(limit, 10) || 10;
  
  return {
    page: Math.max(1, Math.min(pageNum, 1000)), // Max 1000 pages
    limit: Math.max(1, Math.min(limitNum, 100)) // Max 100 items per page
  };
}

/**
 * Validate IPv4 CIDR format array
 */
export function validateAllowedIPs(allowedIPs: string[]): ValidationResult {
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
    
    if (!isValidCIDR(cidr)) {
      return { isValid: false, error: `Invalid IPv4 CIDR format: ${cidr}` };
    }
  }
  
  return { isValid: true };
} 