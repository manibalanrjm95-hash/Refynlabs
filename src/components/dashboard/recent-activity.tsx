"use client";

import React from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

const activities = [
    {
        id: 1,
        user: "Sarah Chen",
        initials: "SC",
        action: "deployed AI model v2.4 to production",
        time: "2 min ago",
        type: "success" as const,
    },
    {
        id: 2,
        user: "Alex Morgan",
        initials: "AM",
        action: "generated weekly analytics report",
        time: "15 min ago",
        type: "default" as const,
    },
    {
        id: 3,
        user: "James Liu",
        initials: "JL",
        action: "updated training dataset with 5K new entries",
        time: "1 hour ago",
        type: "secondary" as const,
    },
    {
        id: 4,
        user: "Maya Patel",
        initials: "MP",
        action: "triggered automated pipeline for Project Alpha",
        time: "3 hours ago",
        type: "default" as const,
    },
    {
        id: 5,
        user: "System",
        initials: "SY",
        action: "completed nightly backup — all systems nominal",
        time: "6 hours ago",
        type: "success" as const,
    },
];

export function RecentActivity() {
    return (
        <Card>
            <CardHeader>
                <CardTitle>Recent Activity</CardTitle>
            </CardHeader>
            <CardContent>
                <div className="space-y-8">
                    {activities.map((activity) => (
                        <div
                            key={activity.id}
                            className="flex items-center"
                        >
                            <Avatar className="h-9 w-9">
                                <AvatarFallback className="text-xs font-medium">
                                    {activity.initials}
                                </AvatarFallback>
                            </Avatar>
                            <div className="ml-4 space-y-1">
                                <p className="text-sm font-medium leading-none">
                                    {activity.user}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                    {activity.action}
                                </p>
                            </div>
                            <div className="ml-auto font-medium text-xs text-muted-foreground">
                                {activity.time}
                            </div>
                        </div>
                    ))}
                </div>
            </CardContent>
        </Card>
    );
}
