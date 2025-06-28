"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateConfigQRCode = generateConfigQRCode;
exports.generateInviteQRCode = generateInviteQRCode;
exports.generateQRCodeSVG = generateQRCodeSVG;
const qrcode_1 = __importDefault(require("qrcode"));
async function generateConfigQRCode(config) {
    try {
        const qrCodeDataURL = await qrcode_1.default.toDataURL(config, {
            errorCorrectionLevel: 'M',
            margin: 1,
            color: {
                dark: '#000000',
                light: '#FFFFFF'
            },
            width: 512
        });
        return qrCodeDataURL;
    }
    catch (error) {
        throw new Error(`Failed to generate QR code: ${error}`);
    }
}
async function generateInviteQRCode(inviteToken, baseUrl) {
    try {
        const inviteUrl = `${baseUrl}/invite/claim?token=${inviteToken}`;
        const qrCodeDataURL = await qrcode_1.default.toDataURL(inviteUrl, {
            errorCorrectionLevel: 'M',
            margin: 1,
            color: {
                dark: '#000000',
                light: '#FFFFFF'
            },
            width: 256
        });
        return qrCodeDataURL;
    }
    catch (error) {
        throw new Error(`Failed to generate invite QR code: ${error}`);
    }
}
async function generateQRCodeSVG(data) {
    try {
        const svgString = await qrcode_1.default.toString(data, {
            type: 'svg',
            errorCorrectionLevel: 'M',
            margin: 1,
            color: {
                dark: '#000000',
                light: '#FFFFFF'
            },
            width: 256
        });
        return svgString;
    }
    catch (error) {
        throw new Error(`Failed to generate QR code SVG: ${error}`);
    }
}
//# sourceMappingURL=qrcode.js.map