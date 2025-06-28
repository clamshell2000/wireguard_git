import { Request, Response } from 'express';
export declare class WebhookController {
    handleWebhook(req: Request, res: Response): Promise<void>;
    private deleteUser;
    private suspendUser;
    private activateUser;
    getStats(req: Request, res: Response): Promise<void>;
}
export declare const webhookController: WebhookController;
//# sourceMappingURL=webhook.d.ts.map