const { admin } = require('../lib/firebase-admin');

async function verifyToken(token) {
    if (!token) throw new Error('No token provided');
    try {
        const decodedToken = await admin.auth().verifyIdToken(token);
        return decodedToken;
    } catch (error) {
        console.error("Token verification failed:", error.message);
        throw new Error('Invalid token');
    }
}

module.exports = { verifyToken };