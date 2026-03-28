const admin = require('firebase-admin');

/**
 * Initializes Firebase Admin SDK as a singleton.
 * Uses service account credentials from env vars if available, 
 * otherwise falls back to project ID for partial functionality in dev.
 */
function initFirebaseAdmin() {
    if (admin.apps.length > 0) {
        return admin.app();
    }

    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || process.env.GCP_PROJECT_ID;
    const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY;
    const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;

    if (privateKey && clientEmail && projectId) {
        try {
            return admin.initializeApp({
                credential: admin.credential.cert({
                    projectId,
                    privateKey: privateKey.replace(/\\n/g, '\n'),
                    clientEmail,
                }),
            });
        } catch (err) {
            console.error('❌ [Firebase] Failed to initialize with service account:', err.message);
        }
    }

    // Fallback for local development or if credentials are partially missing
    if (projectId) {
        console.warn('⚠️ [Firebase] Initializing in fallback mode (Project ID only). Auth verification may fail.');
        return admin.initializeApp({
            projectId,
        });
    }

    console.error('❌ [Firebase] Could not initialize Firebase Admin: Missing Project ID.');
    return null;
}

module.exports = { initFirebaseAdmin };
