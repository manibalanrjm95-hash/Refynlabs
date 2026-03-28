const admin = require('firebase-admin');

function initFirebaseAdmin() {
    if (!admin.apps.length) {
        try {
            const serviceAccount = {
                projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
                clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
                privateKey: (process.env.FIREBASE_ADMIN_PRIVATE_KEY || "").replace(/\\n/g, '\n'),
            };

            if (serviceAccount.privateKey) {
                admin.initializeApp({
                    credential: admin.credential.cert(serviceAccount),
                });
                console.log('🔥 Firebase Admin initialized (Service Account Mode)');
            } else {
                // Fallback for Google Cloud Run (automatic credentials)
                admin.initializeApp({
                    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
                });
                console.log('🔥 Firebase Admin initialized (Default/GCP Mode)');
            }
        } catch (error) {
            console.error('Firebase Admin Init Error:', error);
        }
    }
}

module.exports = { initFirebaseAdmin, admin };