import { type NextRequest, NextResponse } from 'next/server'

export async function middleware(request: NextRequest) {
    const session = request.cookies.get('session');
    const path = request.nextUrl.pathname;

    // Public/Auth routes
    const isAuthRoute = path === '/login' || path === '/login/email' || path === '/register' || path === '/register/email' || path === '/signup';

    // Protected routes (everything else except static assets and api)
    const isProtectedRoute = !isAuthRoute && !path.startsWith('/_next') && !path.startsWith('/api') && path !== '/favicon.ico';

    if (isProtectedRoute && !session) {
        if (process.env.NODE_ENV !== 'production') {
            return NextResponse.next();
        }
        return NextResponse.redirect(new URL('/login', request.url));
    }

    if (isAuthRoute && session) {
        return NextResponse.redirect(new URL('/', request.url));
    }

    return NextResponse.next();
}

export const config = {
    matcher: [
        /*
         * Match all request paths except for the ones starting with:
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - favicon.ico (favicon file)
         * Feel free to modify this pattern to include more paths.
         */
        '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    ],
}
