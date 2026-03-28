"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

export async function login(formData: FormData) {
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;
    const FIREBASE_API_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;

    if (!FIREBASE_API_KEY) {
        console.error("Login Error: NEXT_PUBLIC_FIREBASE_API_KEY is not set in environment variables.");
        return { error: "Firebase API Key not configured." };
    }

    try {
        const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password, returnSecureToken: true })
        });

        const data = await res.json();

        if (!res.ok) {
            return { error: data.error?.message || "Authentication failed" };
        }

        const cookieStore = await cookies();
        cookieStore.set("session", data.idToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            maxAge: parseInt(data.expiresIn, 10) || 3600,
            path: "/",
        });
    } catch (e: any) {
        return { error: e.message || "An unexpected error occurred" };
    }

    revalidatePath("/", "layout");
    return { success: true };
}

export async function signup(formData: FormData) {
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;
    const fullName = formData.get("fullName") as string;
    const FIREBASE_API_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;

    if (!FIREBASE_API_KEY) {
        console.error("Signup Error: NEXT_PUBLIC_FIREBASE_API_KEY is not set in environment variables.");
        return { error: "Firebase API Key not configured." };
    }

    try {
        const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FIREBASE_API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password, returnSecureToken: true })
        });

        const data = await res.json();

        if (!res.ok) {
            return { error: data.error?.message || "Registration failed" };
        }

        if (fullName && data.idToken) {
            await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:update?key=${FIREBASE_API_KEY}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ idToken: data.idToken, displayName: fullName, returnSecureToken: false })
            });
        }

        const cookieStore = await cookies();
        cookieStore.set("session", data.idToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            maxAge: parseInt(data.expiresIn, 10) || 3600,
            path: "/",
        });
    } catch (e: any) {
        return { error: e.message || "An unexpected error occurred" };
    }

    revalidatePath("/", "layout");
    return { success: true };
}
