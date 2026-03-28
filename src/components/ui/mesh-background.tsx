"use client";

import React from "react";

/**
 * MeshBackground - A premium, subtle mesh gradient background that provides 
 * depth for glassmorphism effects.
 */
export function MeshBackground() {
    return (
        <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
            {/* Base Background */}
            <div className="absolute inset-0 bg-[#F8F9FB] dark:bg-[#0B0C10]" />

            {/* Mesh Gradients */}
            <div
                className="absolute -top-[20%] -left-[10%] w-[70%] h-[70%] rounded-full blur-[120px] opacity-40 dark:opacity-20"
                style={{ background: "radial-gradient(circle, #FF6B2C 0%, transparent 70%)" }}
            />
            <div
                className="absolute top-[20%] -right-[10%] w-[60%] h-[60%] rounded-full blur-[100px] opacity-30 dark:opacity-10"
                style={{ background: "radial-gradient(circle, #2563EB 0%, transparent 70%)" }}
            />
            <div
                className="absolute -bottom-[20%] left-[20%] w-[50%] h-[50%] rounded-full blur-[100px] opacity-20 dark:opacity-5"
                style={{ background: "radial-gradient(circle, #FF814D 0%, transparent 70%)" }}
            />

            {/* Subtle Noise / Grain (Optional but premium) */}
            <div className="absolute inset-0 opacity-[0.02] dark:opacity-[0.03] mix-blend-overlay pointer-events-none bg-[url('https://grainy-gradients.vercel.app/noise.svg')]" />
        </div>
    );
}
