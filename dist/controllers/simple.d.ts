import { Request, Response } from 'express';
export declare class SimpleController {
    createPeer(req: Request, res: Response): Promise<void>;
    deletePeer(req: Request, res: Response): Promise<void>;
    updateBandwidth(req: Request, res: Response): Promise<void>;
    listBandwidthLimits(req: Request, res: Response): Promise<void>;
    updateMonthlyDataLimit(req: Request, res: Response): Promise<void>;
    getPeerDataUsage(req: Request, res: Response): Promise<void>;
    listAllDataUsage(req: Request, res: Response): Promise<void>;
}
export declare const simpleController: SimpleController;
//# sourceMappingURL=simple.d.ts.map