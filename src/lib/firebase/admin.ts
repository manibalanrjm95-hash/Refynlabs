import admin from "firebase-admin";

export function getFirebaseAdmin() {
    if (admin.apps.length > 0) {
        return admin;
    }

    const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");
    const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

    if (privateKey && clientEmail) {
        admin.initializeApp({
            credential: admin.credential.cert({ projectId: projectId!, clientEmail, privateKey }),
        });
    } else {
        // Fallback for GCP environments with application default credentials
        admin.initializeApp({ projectId });
    }

    return admin;
}
