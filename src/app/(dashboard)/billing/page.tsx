"use client";

import React, { useState, useCallback } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Loading03Icon, CheckmarkCircle01Icon } from "@hugeicons/core-free-icons";

// Phone + signal wave icon matching the ElevenLabs reference
function PhoneSignalIcon({ className }: { className?: string }) {
    return (
        <svg
            className={className}
            viewBox="0 0 20 20"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
        >
            <rect x="1" y="1" width="13" height="18" rx="2.5" stroke="currentColor" strokeWidth="1.4" />
            <line x1="4" y1="14" x2="11" y2="14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M16 6.5 C17.5 6.5 19 7.8 19 9.5 C19 11.2 17.5 12.5 16 12.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M16 8.5 C16.8 8.5 17.5 8.9 17.5 9.5 C17.5 10.1 16.8 10.5 16 10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
    );
}

const PLANS = [
    {
        id: "free",
        name: "Free",
        price: "$0",
        period: "forever",
        prevPlan: null,
        buttonText: "Build for free",
        features: [
            "3 mock interviews / month",
            "Basic readiness score",
            "Standard AI interviewer",
            "Community support",
        ],
    },
    {
        id: "starter",
        name: "Starter",
        price: "$9",
        period: "per month",
        prevPlan: "Free",
        buttonText: "Choose Starter",
        features: [
            "15 mock interviews / month",
            "Skill radar overview",
            "Interview history access",
            "Email support",
        ],
    },
    {
        id: "creator",
        name: "Creator",
        price: "$29",
        period: "per month",
        prevPlan: "Starter",
        popular: true,
        buttonText: "Choose Creator",
        features: [
            "Unlimited mock interviews",
            "Advanced skill radar",
            "Detailed flagged responses",
            "Priority support",
        ],
    },
    {
        id: "pro",
        name: "Pro",
        price: "$99",
        period: "per month",
        prevPlan: "Creator",
        buttonText: "Choose Pro",
        features: [
            "1,100 minutes of interviews",
            "Custom interview blueprints",
            "1-on-1 human coach review",
            "24/7 dedicated support",
        ],
    },
];

// Unique hover gradient per plan
const PLAN_HOVER_GRADIENTS: Record<string, string> = {
    free:    "linear-gradient(135deg, #00d4aa 0%, #0099cc 50%, #7B61FF 100%)",
    starter: "linear-gradient(150deg, #3b12a8 0%, #7c44e8 30%, #d45bc8 58%, #e8622a 82%, #c83a20 100%)",
    creator: "linear-gradient(135deg, #1a73e8 0%, #7B61FF 55%, #c026d3 100%)",
    pro:     "linear-gradient(135deg, #ff6b35 0%, #f7c59f 40%, #eb3349 100%)",
};

// Razorpay checkout script loader
declare global {
    interface Window {
        Razorpay: new (options: Record<string, unknown>) => { open: () => void };
    }
}

function loadRazorpayScript(): Promise<boolean> {
    return new Promise((resolve) => {
        if (typeof window.Razorpay !== "undefined") return resolve(true);
        const script = document.createElement("script");
        script.src = "https://checkout.razorpay.com/v1/checkout.js";
        script.onload = () => resolve(true);
        script.onerror = () => resolve(false);
        document.body.appendChild(script);
    });
}

export default function BillingPage() {
    const [activePlan, setActivePlan] = useState<string>("creator");
    const [isUpgrading, setIsUpgrading] = useState<string | null>(null);
    const [hoveredCard, setHoveredCard] = useState<string | null>(null);

    const handleUpgrade = useCallback(async (planId: string) => {
        if (planId === activePlan || isUpgrading) return;

        if (planId === "free") {
            setActivePlan("free");
            return;
        }

        setIsUpgrading(planId);

        try {
            // 1. Load Razorpay SDK
            const loaded = await loadRazorpayScript();
            if (!loaded) throw new Error("Failed to load Razorpay");

            // 2. Create order on server
            const res = await fetch("/api/v1/billing/create-order", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ planId }),
            });
            const { orderId, amount, currency, error } = await res.json();
            if (error) throw new Error(error);

            // 3. Open Razorpay checkout
            await new Promise<void>((resolve, reject) => {
                const options = {
                    key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
                    amount,
                    currency,
                    name: "RefynLabs",
                    description: `${PLANS.find(p => p.id === planId)?.name} Plan`,
                    order_id: orderId,
                    handler: async (response: Record<string, string>) => {
                        try {
                            // 4. Verify payment signature
                            const verifyRes = await fetch("/api/v1/billing/verify-payment", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                    razorpay_order_id: response.razorpay_order_id,
                                    razorpay_payment_id: response.razorpay_payment_id,
                                    razorpay_signature: response.razorpay_signature,
                                    planId,
                                }),
                            });
                            const verifyData = await verifyRes.json();
                            if (verifyData.success) {
                                setActivePlan(planId);
                                resolve();
                            } else {
                                reject(new Error("Payment verification failed"));
                            }
                        } catch (e) {
                            reject(e);
                        }
                    },
                    modal: {
                        ondismiss: () => reject(new Error("Payment cancelled")),
                    },
                    theme: { color: "#7B61FF" },
                };

                const rzp = new window.Razorpay(options);
                rzp.open();
            });
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Payment failed";
            if (msg !== "Payment cancelled") {
                console.error("[Billing] Payment error:", msg);
            }
        } finally {
            setIsUpgrading(null);
        }
    }, [activePlan, isUpgrading]);

    return (
        <div className="flex flex-col gap-10">

            {/* Page title */}
            <div>
                <h2 className="text-2xl font-bold text-[#111111]">Billing &amp; Plans</h2>
                <p className="text-sm text-[#666666] mt-1">
                    Manage your subscription and upgrade your interview limits.
                </p>
            </div>

            {/* 4-column pricing grid */}
            <div
                className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 rounded-[20px] overflow-hidden"
                style={{ border: "1px solid #e0e0e0" }}
            >
                {PLANS.map((plan, planIndex) => {
                    const isActive = activePlan === plan.id;
                    const isProcessing = isUpgrading === plan.id;
                    const isLast = planIndex === PLANS.length - 1;

                    return (
                        <div
                            key={plan.id}
                            className="flex flex-col gap-3 p-5"
                            style={{
                                borderRight: !isLast ? "1px solid #e0e0e0" : "none",
                                borderBottom: planIndex < PLANS.length - 1 ? "1px solid #e0e0e0" : "none",
                            }}
                        >
                            {/* ── Top card ── */}
                            <div
                                className="relative rounded-[18px] overflow-hidden flex flex-col cursor-default"
                                style={{ height: "195px", padding: "18px 20px", backgroundColor: "#f2f2f2" }}
                                onMouseEnter={() => setHoveredCard(plan.id)}
                                onMouseLeave={() => setHoveredCard(null)}
                            >
                                {/* Gradient overlay */}
                                <div
                                    className="absolute inset-0 pointer-events-none"
                                    style={{
                                        background: PLAN_HOVER_GRADIENTS[plan.id],
                                        opacity: isActive || hoveredCard === plan.id ? 1 : 0,
                                        transition: "opacity 0.35s ease",
                                    }}
                                />

                                {/* Grain texture */}
                                <svg
                                    className="absolute inset-0 w-full h-full pointer-events-none"
                                    style={{
                                        opacity: isActive || hoveredCard === plan.id ? 0.22 : 0,
                                        mixBlendMode: "overlay",
                                        transition: "opacity 0.35s ease",
                                    }}
                                    xmlns="http://www.w3.org/2000/svg"
                                >
                                    <filter id={`grain-${plan.id}`}>
                                        <feTurbulence type="fractalNoise" baseFrequency="0.68" numOctaves="4" stitchTiles="stitch" />
                                    </filter>
                                    <rect width="100%" height="100%" filter={`url(#grain-${plan.id})`} />
                                </svg>

                                {/* Plan name + Popular badge */}
                                <div className="relative z-10 flex items-start justify-between gap-2">
                                    <span
                                        className="text-[1.2rem] font-bold leading-tight"
                                        style={{
                                            color: isActive || hoveredCard === plan.id ? "#ffffff" : "#111111",
                                            transition: "color 0.35s ease",
                                        }}
                                    >
                                        {plan.name}
                                    </span>
                                    {plan.popular && (
                                        <span
                                            className="text-[11px] font-medium px-2.5 py-[3px] rounded-full mt-0.5 shrink-0"
                                            style={{
                                                border: isActive || hoveredCard === plan.id
                                                    ? "1px solid rgba(255,255,255,0.4)"
                                                    : "1px solid rgba(0,0,0,0.2)",
                                                color: isActive || hoveredCard === plan.id ? "rgba(255,255,255,0.9)" : "#111111",
                                                backgroundColor: isActive || hoveredCard === plan.id
                                                    ? "rgba(255,255,255,0.15)"
                                                    : "rgba(255,255,255,0.7)",
                                                transition: "all 0.35s ease",
                                            }}
                                        >
                                            Popular
                                        </span>
                                    )}
                                </div>

                                {/* Price */}
                                <div className="relative z-10 mt-auto">
                                    <span
                                        className="text-[2.2rem] font-bold leading-none"
                                        style={{
                                            color: isActive || hoveredCard === plan.id ? "#ffffff" : "#111111",
                                            transition: "color 0.35s ease",
                                        }}
                                    >
                                        {plan.price}
                                    </span>
                                    <span
                                        className="text-[13px] ml-1.5"
                                        style={{
                                            color: isActive || hoveredCard === plan.id
                                                ? "rgba(255,255,255,0.65)"
                                                : "#888888",
                                            transition: "color 0.35s ease",
                                        }}
                                    >
                                        {plan.period}
                                    </span>
                                </div>
                            </div>

                            {/* ── CTA button ── */}
                            <button
                                disabled={isActive || isUpgrading !== null}
                                onClick={() => handleUpgrade(plan.id)}
                                className="w-full rounded-full text-[14px] font-semibold transition-opacity hover:opacity-75 active:scale-[0.98] disabled:cursor-default"
                                style={{
                                    height: "52px",
                                    backgroundColor: isActive ? "#333333" : "#111111",
                                    color: "#ffffff",
                                    border: "none",
                                    letterSpacing: "0.01em",
                                }}
                            >
                                {isProcessing ? (
                                    <span className="flex items-center justify-center gap-2">
                                        <HugeiconsIcon icon={Loading03Icon} className="h-4 w-4 animate-spin" />
                                        Processing...
                                    </span>
                                ) : isActive ? (
                                    <span className="flex items-center justify-center gap-2">
                                        <HugeiconsIcon icon={CheckmarkCircle01Icon} className="h-4 w-4" />
                                        Current Plan
                                    </span>
                                ) : (
                                    plan.buttonText
                                )}
                            </button>

                            {/* ── Features ── */}
                            <div className="flex flex-col mt-1">
                                {plan.prevPlan && (
                                    <p
                                        className="text-[12px] mb-3 flex items-center gap-1.5"
                                        style={{ color: "#888888" }}
                                    >
                                        Everything in {plan.prevPlan}, plus
                                        <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
                                            <path
                                                d="M2 4 C2 8 5 10 9 10 M7 8 L9.5 10.5 L7 13"
                                                stroke="currentColor"
                                                strokeWidth="1.4"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            />
                                        </svg>
                                    </p>
                                )}

                                {plan.features.map((feature, i) => (
                                    <div
                                        key={i}
                                        className="flex items-center gap-3"
                                        style={{
                                            padding: "11px 0",
                                            borderBottom: i < plan.features.length - 1 ? "1px dashed #d8d8d8" : "none",
                                        }}
                                    >
                                        <PhoneSignalIcon className="size-[18px] shrink-0 text-[#333333]" />
                                        <span className="text-[13px] leading-snug" style={{ color: "#1a1a1a" }}>
                                            {feature}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Enterprise banner */}
            <div
                className="rounded-[20px] p-6 flex flex-col md:flex-row items-center justify-between gap-4 mt-2"
                style={{ backgroundColor: "#f2f2f2", border: "1px solid #e0e0e0" }}
            >
                <div>
                    <h3 className="text-[15px] font-semibold text-[#111111]">
                        Enterprise Solutions
                    </h3>
                    <p className="text-[13px] mt-0.5" style={{ color: "#888888" }}>
                        Need bulk licenses for your recruiting team? Let&apos;s talk custom scaling.
                    </p>
                </div>
                <button
                    className="shrink-0 rounded-full px-7 text-[13px] font-semibold transition-opacity hover:opacity-80"
                    style={{
                        height: "44px",
                        backgroundColor: "#111111",
                        color: "#ffffff",
                        border: "none",
                    }}
                >
                    Contact Sales
                </button>
            </div>

        </div>
    );
}
