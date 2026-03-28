import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getFirebaseAdmin } from "@/lib/firebase/admin";

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get("code");
    const state = searchParams.get("state");
    const error = searchParams.get("error");
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    if (error) {
        return NextResponse.redirect(`${appUrl}/login?error=${encodeURIComponent(error)}`);
    }

    if (!code || !state) {
        return NextResponse.redirect(`${appUrl}/login?error=missing_params`);
    }

    // Verify state to prevent CSRF
    const cookieStore = await cookies();
    const savedState = cookieStore.get("linkedin_oauth_state")?.value;
    cookieStore.delete("linkedin_oauth_state");

    if (!savedState || savedState !== state) {
        return NextResponse.redirect(`${appUrl}/login?error=invalid_state`);
    }

    const clientId = process.env.LINKEDIN_CLIENT_ID;
    const clientSecret = process.env.LINKEDIN_CLIENT_SECRET;
    const firebaseApiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;

    if (!clientId || !clientSecret) {
        return NextResponse.redirect(`${appUrl}/login?error=linkedin_not_configured`);
    }

    try {
        // Exchange authorization code for access token
        const redirectUri = `${appUrl}/api/auth/linkedin/callback`;
        const tokenRes = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
                grant_type: "authorization_code",
                code,
                redirect_uri: redirectUri,
                client_id: clientId,
                client_secret: clientSecret,
            }),
        });

        const tokenData = await tokenRes.json();

        if (!tokenRes.ok || !tokenData.access_token) {
            console.error("LinkedIn token error:", tokenData);
            return NextResponse.redirect(`${appUrl}/login?error=linkedin_token_failed`);
        }

        // Get user profile via OIDC userinfo endpoint
        const userRes = await fetch("https://api.linkedin.com/v2/userinfo", {
            headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });

        const userInfo = await userRes.json();

        if (!userRes.ok || !userInfo.email) {
            console.error("LinkedIn userinfo error:", userInfo);
            return NextResponse.redirect(`${appUrl}/login?error=linkedin_profile_failed`);
        }

        const linkedinUid = `linkedin:${userInfo.sub}`;
        let sessionToken: string;

        // Try to create a Firebase custom token via Admin SDK
        if (firebaseApiKey) {
            try {
                const adminSdk = getFirebaseAdmin();
                const customToken = await adminSdk.auth().createCustomToken(linkedinUid, {
                    email: userInfo.email,
                    name: userInfo.name,
                    picture: userInfo.picture,
                    provider: "linkedin",
                });

                // Exchange custom token for Firebase ID token
                const signInRes = await fetch(
                    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${firebaseApiKey}`,
                    {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ token: customToken, returnSecureToken: true }),
                    }
                );

                const signInData = await signInRes.json();

                if (!signInRes.ok || !signInData.idToken) {
                    throw new Error(signInData.error?.message || "Custom token exchange failed");
                }

                sessionToken = signInData.idToken;

                cookieStore.set("session", sessionToken, {
                    httpOnly: true,
                    secure: process.env.NODE_ENV === "production",
                    maxAge: parseInt(signInData.expiresIn, 10) || 3600,
                    path: "/",
                });
            } catch (adminError) {
                console.error("Firebase Admin error, using fallback session:", adminError);
                // Fallback: encode user info as session token
                sessionToken = Buffer.from(
                    JSON.stringify({ uid: linkedinUid, email: userInfo.email, name: userInfo.name, provider: "linkedin" })
                ).toString("base64");

                cookieStore.set("session", sessionToken, {
                    httpOnly: true,
                    secure: process.env.NODE_ENV === "production",
                    maxAge: 3600,
                    path: "/",
                });
            }
        } else {
            // No Firebase API key - use simple encoded session
            sessionToken = Buffer.from(
                JSON.stringify({ uid: linkedinUid, email: userInfo.email, name: userInfo.name, provider: "linkedin" })
            ).toString("base64");

            cookieStore.set("session", sessionToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                maxAge: 3600,
                path: "/",
            });
        }

        return NextResponse.redirect(`${appUrl}/`);
    } catch (err) {
        console.error("LinkedIn OAuth callback error:", err);
        return NextResponse.redirect(`${appUrl}/login?error=linkedin_auth_failed`);
    }
}
