"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
    Mic01Icon,
    File01Icon,
    ArtificialIntelligence01Icon,
    SparklesIcon,
} from "@hugeicons/core-free-icons";

const MicrophoneIcon = (props: any) => <HugeiconsIcon icon={Mic01Icon} {...props} />;
const DocumentIcon = (props: any) => <HugeiconsIcon icon={File01Icon} {...props} />;
const AiIcon = (props: any) => <HugeiconsIcon icon={ArtificialIntelligence01Icon} {...props} />;
const HighlightIcon = (props: any) => <HugeiconsIcon icon={SparklesIcon} {...props} />;

const actions = [
    {
        title: "Start Live Interview",
        description: "Voice-enabled technical screening",
        icon: MicrophoneIcon,
        variant: "ai" as const,
    },
    {
        title: "Parse Resume",
        description: "Extract skills automatically",
        icon: DocumentIcon,
        variant: "default" as const,
    },
    {
        title: "Mock Scenario",
        description: "Practice with AI persona",
        icon: AiIcon,
        variant: "secondary" as const,
    },
];

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

export function AIActions() {
    const router = useRouter();

    const handleAction = (title: string) => {
        if (title === "Start Live Interview") {
            router.push("/interview");
            return;
        }

        if (title === "Parse Resume") {
            router.push("/interview");
            return;
        }

        router.push("/reflection");
    };

    return (
        <Card>
            <CardHeader className="flex flex-row items-center gap-2">
                <HighlightIcon className="h-5 w-5 text-primary" />
                <CardTitle className="text-lg font-semibold">Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
                {actions.map((action) => {
                    const ActionIcon = action.icon;
                    return (
                        <Button
                            key={action.title}
                            variant="outline"
                            className="w-full justify-start h-14 px-4 gap-4 group"
                            onClick={() => handleAction(action.title)}
                        >
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted transition-colors group-hover:bg-primary/10">
                                <ActionIcon className={cn(
                                    "h-4 w-4 transition-colors group-hover:text-primary",
                                    action.title === "Start Live Interview" ? "group-hover:animate-icon-bounce-alt" :
                                        action.title === "Parse Resume" ? "group-hover:animate-icon-tilt-3d" :
                                            "group-hover:animate-icon-shimmer"
                                )} />
                            </div>
                            <div className="flex flex-col items-start transition-all">
                                <span className="text-sm font-medium">{action.title}</span>
                                <span className="text-xs text-muted-foreground">
                                    {action.description}
                                </span>
                            </div>
                        </Button>
                    );
                })}
            </CardContent>
        </Card>
    );
}
