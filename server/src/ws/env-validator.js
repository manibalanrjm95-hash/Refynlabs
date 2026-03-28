'use strict';

const REQUIRED = [
    'GEMINI_API_KEY',
    'GEMINI_LIVE_MODEL',
    'NEXT_PUBLIC_FIREBASE_API_KEY',
    'FIREBASE_ADMIN_PRIVATE_KEY',
];

function validateEnv() {
    const missing = REQUIRED.filter(k => !process.env[k]);
    if (missing.length > 0) {
        const msg = `Missing required environment variables:\n  ${missing.join('\n  ')}`;
        if (process.env.NODE_ENV === 'production') {
            console.error('❌ FATAL: ' + msg);
            process.exit(1);
        } else {
            console.warn('⚠️  WARNING: ' + msg);
        }
    } else {
        console.log('✅ Environment variables validated.');
    }
}

module.exports = { validateEnv };
