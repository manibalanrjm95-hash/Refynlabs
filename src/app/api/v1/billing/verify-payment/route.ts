import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import crypto from "crypto";

export async function POST(req: NextRequest) {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature, planId } =
            await req.json();

        const secret = process.env.RAZORPAY_KEY_SECRET!;
        const body = `${razorpay_order_id}|${razorpay_payment_id}`;
        const expectedSignature = crypto
            .createHmac("sha256", secret)
            .update(body)
            .digest("hex");

        if (expectedSignature !== razorpay_signature) {
            return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
        }

        // Payment verified — in production, update Firestore subscription record here
        console.info(`[Billing] Payment verified: plan=${planId} payment=${razorpay_payment_id}`);

        return NextResponse.json({ success: true, planId });
    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Verification failed";
        console.error("[Billing] verify-payment error:", message);
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
