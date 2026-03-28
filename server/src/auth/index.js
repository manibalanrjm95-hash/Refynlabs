const admin = require('firebase-admin');

/**
 * Validates a Firebase ID Token
 * @param {string} token - The JWT from the client
 * @returns {Promise<admin.auth.DecodedIdToken>}
 */
async function verifyToken(token) {
    if (!token || typeof token !== 'string') {
        throw new Error('Unauthorized');
    }

    if (!admin.apps.length) {
        const isDev = process.env.NODE_ENV !== 'production';
        const isMockToken = token === 'mock_dev_token_12345';
        if (isDev && isMockToken) {
            console.warn('[Auth] Firebase Admin not initialized. Using local dev mock token.');
            return { uid: 'dev-user-mock-id', email: 'dev@example.com' };
        }
        console.error('[Auth] Firebase Admin not initialized and no valid dev token provided.');
        throw new Error('Unauthorized');
    }

    try {
        const decodedToken = await admin.auth().verifyIdToken(token);
        return decodedToken;
    } catch (error) {
        console.error('[Auth Error]', error);
        throw new Error('Unauthorized');
    }
}

module.exports = { verifyToken };
