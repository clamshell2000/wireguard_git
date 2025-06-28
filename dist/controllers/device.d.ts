import { Request, Response } from 'express';
export declare class DeviceController {
    getDevices(req: Request, res: Response): Promise<void>;
    createDevice(req: Request, res: Response): Promise<void>;
    generateDevice(req: Request, res: Response): Promise<void>;
    updateDevice(req: Request, res: Response): Promise<void>;
    deleteDevice(req: Request, res: Response): Promise<void>;
    generateConfig(req: Request, res: Response): Promise<void>;
}
export declare const deviceController: DeviceController;
//# sourceMappingURL=device.d.ts.map