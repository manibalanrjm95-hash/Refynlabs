"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";

export async function initiateLinkedInSignIn() {
    const clientId = process.env.LINKEDIN_CLIENT_ID;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    if (!clientId) {
        redirect(`/login?error=${encodeURIComponent("LinkedIn OAuth not configured. Add LINKEDIN_CLIENT_ID to your environment.")}`);
    }

    const redirectUri = `${appUrl}/api/auth/linkedin/callback`;
    const state = Math.random().toString(36).substring(2, 18);

    // Store state in cookie to verify on callback (CSRF protection)
    const cookieStore = await cookies();
    cookieStore.set("linkedin_oauth_state", state, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        maxAge: 600,
        path: "/",
    });

    const params = new URLSearchParams({
        response_type: "code",
        client_id: clientId,
        redirect_uri: redirectUri,
        state,
        scope: "openid profile email",
    });

    redirect(`https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`);
}
