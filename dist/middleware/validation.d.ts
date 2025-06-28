import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
export declare function validateRequest(schema: {
    body?: Joi.ObjectSchema;
    query?: Joi.ObjectSchema;
    params?: Joi.ObjectSchema;
}): (req: Request, res: Response, next: NextFunction) => void;
export declare const schemas: {
    createDevice: Joi.ObjectSchema<any>;
    generateDevice: Joi.ObjectSchema<any>;
    updateDevice: Joi.ObjectSchema<any>;
    pagination: Joi.ObjectSchema<any>;
    deviceId: Joi.ObjectSchema<any>;
    generateConfig: Joi.ObjectSchema<any>;
    webhook: Joi.ObjectSchema<any>;
};
export declare function sanitizeInput(req: Request, res: Response, next: NextFunction): void;
//# sourceMappingURL=validation.d.ts.map