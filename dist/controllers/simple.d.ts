import { Request, Response } from 'express';
export declare class SimpleController {
    createPeer(req: Request, res: Response): Promise<void>;
    deletePeer(req: Request, res: Response): Promise<void>;
    debug(req: Request, res: Response): Promise<void>;
}
export declare const simpleController: SimpleController;
//# sourceMappingURL=simple.d.ts.map