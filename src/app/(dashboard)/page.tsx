"use client";

import React from "react";
import { MetricsCard } from "@/components/dashboard/metrics-card";
import { AnalyticsChart } from "@/components/dashboard/analytics-chart";
import { RecentActivity } from "@/components/dashboard/recent-activity";
import { AIActions } from "@/components/dashboard/ai-actions";
import { HugeiconsIcon } from "@hugeicons/react";
import {
    UserGroupIcon,
    Money01Icon,
    AiBrain01Icon,
    Activity01Icon,
} from "@hugeicons/core-free-icons";

const UserIcon = (props: any) => <HugeiconsIcon icon={UserGroupIcon} {...props} />;
const RevenueIcon = (props: any) => <HugeiconsIcon icon={Money01Icon} {...props} />;
const TasksIcon = (props: any) => <HugeiconsIcon icon={AiBrain01Icon} {...props} />;
const UptimeIcon = (props: any) => <HugeiconsIcon icon={Activity01Icon} {...props} />;

const metrics = [
    {
        title: "Total Users",
        value: "24,847",
        change: "12.5%",
        trend: "up" as const,
        icon: UserIcon,
    },
    {
        title: "Revenue",
        value: "$48.2K",
        change: "8.2%",
        trend: "up" as const,
        icon: RevenueIcon,
    },
    {
        title: "AI Tasks",
        value: "1,284",
        change: "23.1%",
        trend: "up" as const,
        icon: TasksIcon,
    },
    {
        title: "Uptime",
        value: "99.98%",
        change: "0.01%",
        trend: "down" as const,
        icon: UptimeIcon,
    },
];

export default function DashboardPage() {
    return (
        <div className="flex-1 space-y-6">
            <div className="flex items-center justify-between space-y-2">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight">Infrastructure Overview</h2>
                    <p className="text-muted-foreground">
                        Manage and monitor your AI infrastructure in real-time.
                    </p>
                </div>
            </div>

            {/* Metrics */}
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
                {metrics.map((metric) => (
                    <MetricsCard key={metric.title} {...metric} />
                ))}
            </div>

            {/* Charts & Actions */}
            <div className="grid gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-7">
                <div className="col-span-4">
                    <AnalyticsChart />
                </div>
                <div className="col-span-3">
                    <AIActions />
                </div>
            </div>

            {/* Recent Activity */}
            <div className="w-full">
                <RecentActivity />
            </div>
        </div>
    );
}
