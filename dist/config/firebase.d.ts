import admin from 'firebase-admin';
export declare const auth: import("firebase-admin/lib/auth/auth").Auth;
export declare const firestore: admin.firestore.Firestore;
export declare const collections: {
    readonly users: "user";
    readonly subscriptions: "subscriptions";
    readonly devices: "devices";
    readonly inviteTokens: "invite_tokens";
    readonly packages: "subscription_packages";
};
export default admin;
//# sourceMappingURL=firebase.d.ts.map