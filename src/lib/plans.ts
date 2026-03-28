import type { Plan, PlanTier } from "@/types";

export const PLANS: Record<PlanTier, Plan> = {
    free: {
        id: "plan_free",
        name: "free",
        priceId: "", // No Stripe price for free
        features: [
            "2 interview sessions per week",
            "Basic scoring & metrics",
            "Limited answer refinement",
            "Standard personalities (Supportive, Neutral)",
        ],
        limits: {
            sessionsPerWeek: 2,
            correctionDepth: "basic",
        },
    },
    pro: {
        id: "plan_pro",
        name: "pro",
        priceId: "price_pro_test", // Dummy Stripe price ID
        features: [
            "Unlimited interview sessions",
            "Advanced analytics & skill radar",
            "All interview personalities (including Grilling)",
            "Resume optimization suggestions",
            "Full transcript history",
        ],
        limits: {
            sessionsPerWeek: "unlimited",
            correctionDepth: "advanced",
        },
    },
    elite: {
        id: "plan_elite",
        name: "elite",
        priceId: "price_elite_test", // Dummy Stripe price ID
        features: [
            "Everything in Pro",
            "Executive board simulation mode",
            "Deep behavioral & psychological insights",
            "Advanced speech & tone intelligence",
            "Priority API routing",
        ],
        limits: {
            sessionsPerWeek: "unlimited",
            correctionDepth: "deep",
        },
    },
};
