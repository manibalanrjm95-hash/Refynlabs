"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface MetricsCardProps {
    title: string;
    value: string;
    change: string;
    trend: "up" | "down";
    icon: any;
}

export function MetricsCard({
    title,
    value,
    change,
    trend,
    icon: Icon,
}: MetricsCardProps) {
    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                    {title}
                </CardTitle>
                <Icon className="size-4 text-muted-foreground transition-colors group-hover:text-primary group-hover:animate-icon-soft-pulse" />
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold">{value}</div>
                <p className="text-xs text-muted-foreground">
                    <span className={cn(
                        "mr-1",
                        trend === "up" ? "text-emerald-500" : "text-destructive"
                    )}>
                        {trend === "up" ? "+" : "-"}{change}
                    </span>
                    from last month
                </p>
            </CardContent>
        </Card>
    );
}
