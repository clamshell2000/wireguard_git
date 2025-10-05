export interface ValidationResult {
    isValid: boolean;
    error?: string;
}
export declare function validateEmail(email: string): ValidationResult;
export declare function validatePassword(password: string): ValidationResult;
export declare function validateDeviceName(name: string): ValidationResult;
export declare function validatePublicKey(publicKey: string): ValidationResult;
export declare function validateInviteToken(token: string): ValidationResult;
export declare function validateId(id: any): ValidationResult;
export declare function sanitizeString(input: string): string;
export declare function validatePagination(page?: any, limit?: any): {
    page: number;
    limit: number;
};
export declare function validateAllowedIPs(allowedIPs: string[]): ValidationResult;
//# sourceMappingURL=validation.d.ts.map