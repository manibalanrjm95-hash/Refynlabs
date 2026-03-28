import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getFirebaseAdmin } from "@/lib/firebase/admin";

export async function GET() {
    const cookieStore = await cookies();
    const session = cookieStore.get("session")?.value;

    if (!session) {
        if (process.env.NODE_ENV !== "production") {
            return NextResponse.json({
                uid: "dev_user",
                name: "Dev Admin (Network)",
                email: "dev@refynlabs.com",
                avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=dev",
            });
        }
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Try Firebase Admin token verification first
    try {
        const admin = getFirebaseAdmin();
        const decoded = await admin.auth().verifyIdToken(session);

        const namePart = decoded.name || decoded.email?.split("@")[0] || "User";
        return NextResponse.json({
            uid: decoded.uid,
            name: namePart,
            email: decoded.email || "",
            avatar: decoded.picture || "",
        });
    } catch {
        // Fallback: try decoding as LinkedIn base64 JSON session
        try {
            const decoded = JSON.parse(Buffer.from(session, "base64").toString());
            if (decoded.uid && decoded.provider === "linkedin") {
                return NextResponse.json({
                    uid: decoded.uid,
                    name: decoded.name || "User",
                    email: decoded.email || "",
                    avatar: "",
                });
            }
        } catch {
            // not a valid base64 JSON either
        }
        return NextResponse.json({ error: "Invalid session" }, { status: 401 });
    }
}
