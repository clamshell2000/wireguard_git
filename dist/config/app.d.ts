export declare const config: {
    readonly port: number;
    readonly nodeEnv: string;
    readonly apiKey: string;
    readonly wireguard: {
        readonly interface: string;
        readonly serverPort: number;
        readonly serverIP: string;
        readonly subnet: string;
        readonly dns: string;
        readonly serverPublicKey: string;
        readonly serverEndpoint: string;
        readonly defaultMonthlyDataLimitGB: number;
        readonly dataResetDay: number;
    };
    readonly isDevelopment: boolean;
};
export declare function validateConfig(): void;
//# sourceMappingURL=app.d.ts.map