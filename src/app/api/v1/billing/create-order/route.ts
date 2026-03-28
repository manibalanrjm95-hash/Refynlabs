import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import Razorpay from "razorpay";

const razorpay = new Razorpay({
    key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID!,
    key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

// Plan prices in paise (INR smallest unit) — approximate USD × 83
const PLAN_AMOUNTS: Record<string, number> = {
    starter: 74900,   // ₹749 ≈ $9
    creator: 239900,  // ₹2,399 ≈ $29
    pro:     819900,  // ₹8,199 ≈ $99
};

export async function POST(req: NextRequest) {
    try {
        const { planId } = await req.json();

        if (!planId || planId === "free") {
            return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
        }

        const amount = PLAN_AMOUNTS[planId];
        if (!amount) {
            return NextResponse.json({ error: "Unknown plan" }, { status: 400 });
        }

        const order = await razorpay.orders.create({
            amount,
            currency: "INR",
            receipt: `rcpt_${planId}_${Date.now()}`,
            notes: { planId },
        });

        return NextResponse.json({ orderId: order.id, amount, currency: "INR" });
    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Order creation failed";
        console.error("[Billing] create-order error:", message);
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
