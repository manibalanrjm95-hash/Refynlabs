"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { HugeiconsIcon } from "@hugeicons/react";
import { Notification01Icon } from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";
import { AssistantSheet } from "@/components/assistant/AssistantSheet";

export function Header({ className }: { className?: string }) {
    return (
        <div className={cn("flex items-center justify-end gap-2", className)}>
            {/* Notifications */}
            <Button variant="ghost" size="icon" suppressHydrationWarning className="relative group size-9 text-muted-foreground hover:text-foreground">
                <HugeiconsIcon icon={Notification01Icon} className="h-5 w-5 group-hover:animate-icon-swing" />
                <span className="absolute top-2.5 right-2.5 h-1.5 w-1.5 rounded-full bg-destructive" />
            </Button>

            {/* AI Assistant */}
            <AssistantSheet />
        </div>
    );
}
