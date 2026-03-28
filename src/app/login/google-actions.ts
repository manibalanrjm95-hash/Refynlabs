"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

export async function signInWithGoogle(formData: FormData) {
    // idToken here is a Firebase ID token obtained from signInWithPopup on the client.
    // Since Firebase SDK already validated the Google credential and issued this token,
    // we can store it directly as the session without a redundant REST call.
    const idToken = formData.get("idToken") as string;

    if (!idToken) {
        return { error: "Firebase ID token not provided." };
    }

    try {
        const cookieStore = await cookies();
        cookieStore.set("session", idToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            maxAge: 3600,
            path: "/"
        });
    } catch (e: any) {
        return { error: e.message || "An unexpected error occurred during Google Sign-In" };
    }

    revalidatePath("/", "layout");
    return { success: true };
}