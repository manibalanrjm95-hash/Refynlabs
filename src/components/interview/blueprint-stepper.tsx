"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { CheckIcon } from "lucide-react";

interface Step {
    id: number;
    title: string;
    description: string;
}

interface BlueprintStepperProps {
    steps: Step[];
    currentStep: number;
}

export function BlueprintStepper({ steps, currentStep }: BlueprintStepperProps) {
    return (
        <div className="w-full py-4">
            <div className="flex items-start justify-between relative">
                {/* Connecting Line */}
                <div className="absolute top-5 left-0 right-0 h-0.5 bg-muted z-0 mx-8" />
                <div
                    className="absolute top-5 left-0 h-0.5 bg-primary transition-all duration-500 z-0 mx-8"
                    style={{ width: `${((currentStep - 1) / (steps.length - 1)) * 100}%` }}
                />

                {steps.map((step) => {
                    const isCompleted = currentStep > step.id;
                    const isActive = currentStep === step.id;

                    return (
                        <div key={step.id} className="flex flex-col items-center relative z-10 flex-1">
                            <div
                                className={cn(
                                    "h-10 w-10 rounded-full flex items-center justify-center border-2 transition-all duration-300 bg-background",
                                    isCompleted
                                        ? "bg-primary border-primary text-primary-foreground shadow-[0_0_15px_rgba(var(--primary-rgb),0.3)]"
                                        : isActive
                                            ? "border-primary text-primary ring-4 ring-primary/10"
                                            : "border-muted text-muted-foreground"
                                )}
                            >
                                {isCompleted ? (
                                    <CheckIcon className="h-5 w-5" />
                                ) : (
                                    <span className="text-sm font-bold">{step.id}</span>
                                )}
                            </div>
                            <div className="mt-3 text-center">
                                <p className={cn(
                                    "text-[10px] uppercase tracking-widest font-bold transition-colors",
                                    isActive ? "text-primary" : "text-muted-foreground/60"
                                )}>
                                    {step.title}
                                </p>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
