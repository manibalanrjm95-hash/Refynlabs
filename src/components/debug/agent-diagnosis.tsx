"use client";

import React, { useState, useEffect } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { AlertCircleIcon, StatusIcon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";

/**
 * AgentDiagnosis - A "Unique" diagnostic tool for Agent Errors.
 */
export function AgentDiagnosis({ error }: { error?: string | null }) {
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        if (error) setIsVisible(true);
    }, [error]);

    if (!isVisible && !error) return null;

    return (
        <div className="p-6 rounded-2xl border-primary/20 bg-primary/5 mt-6 animate-in fade-in slide-in-from-bottom-4">
            <div className="flex items-start gap-5">
                <div className="p-3 rounded-xl bg-primary/10 border border-primary/20">
                    <HugeiconsIcon icon={AlertCircleIcon} className="h-6 w-6 text-primary" />
                </div>
                <div className="flex-1">
                    <h4 className="text-body font-black text-foreground uppercase tracking-widest text-[11px]">
                        Agent Diagnostic Report
                    </h4>
                    <p className="text-caption text-muted font-medium mt-2 leading-relaxed">
                        {error || "Unknown Agent System Fault Detected."}
                    </p>

                    <div className="flex gap-3 mt-6">
                        <Button
                            variant="secondary"
                            size="sm"
                            className="h-8 text-[10px] px-4 font-black uppercase tracking-tighter"
                            onClick={() => window.location.reload()}
                        >
                            <HugeiconsIcon icon={StatusIcon} className="h-4 w-4 mr-2" />
                            Reset Context
                        </Button>
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 text-[10px] px-4 font-black uppercase tracking-tighter text-muted hover:text-foreground"
                            onClick={() => setIsVisible(false)}
                        >
                            Dismiss
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}
