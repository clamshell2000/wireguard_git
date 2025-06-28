import { Request, Response, NextFunction } from 'express';
interface AuthRequest extends Request {
    isAuthenticated?: boolean;
}
export declare function validateApiKey(req: AuthRequest, res: Response, next: NextFunction): void;
export declare function securityHeaders(req: Request, res: Response, next: NextFunction): void;
export {};
//# sourceMappingURL=auth.d.ts.map