import { Request, Response } from 'express';
export declare class UserController {
    initUser(req: Request, res: Response): Promise<void>;
    getProfile(req: Request, res: Response): Promise<void>;
    getSubscription(req: Request, res: Response): Promise<void>;
}
export declare const userController: UserController;
//# sourceMappingURL=user.d.ts.map