"use client";

import React from "react";
import {
    Line,
    LineChart,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer
} from "recharts";
import { HugeiconsIcon } from "@hugeicons/react";
import {
    AnalyticsUpIcon,
    Activity01Icon,
    Calendar03Icon,
    Award01Icon,
    AlertCircleIcon,
    Clock01Icon,
} from "@hugeicons/core-free-icons";

const TrendingUp = (props: any) => <HugeiconsIcon icon={AnalyticsUpIcon} {...props} />;
const ActivityIcon = (props: any) => <HugeiconsIcon icon={Activity01Icon} {...props} />;
const CalendarIcon = (props: any) => <HugeiconsIcon icon={Calendar03Icon} {...props} />;
const AwardIcon = (props: any) => <HugeiconsIcon icon={Award01Icon} {...props} />;
const AlertIcon = (props: any) => <HugeiconsIcon icon={AlertCircleIcon} {...props} />;
const ClockIcon = (props: any) => <HugeiconsIcon icon={Clock01Icon} {...props} />;
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// Mock Data for 30-Day Trajectory
const trajectoryData = [
    { date: "Oct 1", score: 65 },
    { date: "Oct 5", score: 68 },
    { date: "Oct 12", score: 72 },
    { date: "Oct 19", score: 70 },
    { date: "Oct 26", score: 78 },
    { date: "Nov 2", score: 85 },
    { date: "Nov 9", score: 87 },
];

// Mock Data for Skill Progression
const skillProgressionData = [
    { skill: "Sys Design", prev: 60, current: 85 },
    { skill: "Comms", prev: 75, current: 92 },
    { skill: "Problem Solv", prev: 65, current: 78 },
    { skill: "Tech Acc", prev: 70, current: 88 },
];

export default function AnalyticsPage() {
    return (
        <div className="flex flex-col gap-8">
            {/* Header */}
            <div className="flex flex-col gap-2">
                <div className="flex items-center gap-3">
                    <ActivityIcon className="h-8 w-8 text-primary" />
                    <h2 className="text-3xl font-bold tracking-tight">Global Analytics</h2>
                </div>
                <p className="text-muted-foreground">
                    Track your macro-level progress across all completed interview sessions.
                </p>
            </div>

            {/* Top Row: Aggregate Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Global Readiness</CardTitle>
                        <TrendingUp className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">78<span className="text-sm font-normal text-muted-foreground ml-1">/100</span></div>
                        <p className="text-xs text-emerald-500 font-medium flex items-center gap-1 mt-1">
                            <TrendingUp className="h-3 w-3" /> +12% this month
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Total Sessions</CardTitle>
                        <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">14</div>
                        <p className="text-xs text-muted-foreground mt-1">
                            Across 3 Roles
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Top Skill</CardTitle>
                        <AwardIcon className="h-4 w-4 text-emerald-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">Comms</div>
                        <p className="text-xs text-muted-foreground mt-1">
                            Average Score: 92
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Focus Area</CardTitle>
                        <AlertIcon className="h-4 w-4 text-amber-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">Algorithms</div>
                        <p className="text-xs text-muted-foreground mt-1">
                            Average Score: 62
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Middle Row: Temporal Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* 30-Day Trajectory */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-sm font-medium flex items-center gap-2">
                            <TrendingUp className="h-4 w-4 text-primary" /> 30-Day Trajectory
                        </CardTitle>
                        <CardDescription>Readiness score across recent sessions</CardDescription>
                    </CardHeader>
                    <CardContent className="h-[350px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={trajectoryData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                                <XAxis
                                    dataKey="date"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                                    dy={10}
                                />
                                <YAxis
                                    domain={[0, 100]}
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                                />
                                <Tooltip
                                    contentStyle={{
                                        backgroundColor: "hsl(var(--background))",
                                        borderColor: "hsl(var(--border))",
                                        borderRadius: "8px",
                                    }}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="score"
                                    stroke="hsl(var(--primary))"
                                    strokeWidth={2}
                                    dot={{ fill: "hsl(var(--primary))", strokeWidth: 2, r: 4 }}
                                    activeDot={{ r: 6, strokeWidth: 0 }}
                                />
                            </LineChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>

                {/* Skill Progression */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-sm font-medium flex items-center gap-2">
                            <ActivityIcon className="h-4 w-4 text-primary" /> Skill Progression
                        </CardTitle>
                        <CardDescription>Current performance compared to initial baseline</CardDescription>
                    </CardHeader>
                    <CardContent className="h-[350px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={skillProgressionData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                                <XAxis
                                    dataKey="skill"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                                    dy={10}
                                />
                                <YAxis
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                                />
                                <Tooltip
                                    cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }}
                                    contentStyle={{
                                        backgroundColor: "hsl(var(--background))",
                                        borderColor: "hsl(var(--border))",
                                        borderRadius: "8px"
                                    }}
                                />
                                <Bar dataKey="prev" name="Baseline" fill="hsl(var(--muted))" radius={[4, 4, 0, 0]} />
                                <Bar dataKey="current" name="Current" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>
            </div>

            {/* Bottom Row: Behavioral Insights */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-lg font-semibold flex items-center gap-2">
                        <ClockIcon className="h-5 w-5 text-primary" /> Behavioral Insights
                    </CardTitle>
                    <CardDescription>Aggregated delivery metrics across all sessions</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="flex flex-col gap-2 p-6 rounded-lg bg-muted/50 border">
                            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Average Pace</span>
                            <div className="flex items-baseline gap-1">
                                <span className="text-2xl font-bold">135</span>
                                <span className="text-xs text-muted-foreground uppercase font-semibold">wpm</span>
                            </div>
                            <span className="text-xs text-emerald-500 font-medium">Optimal speaking rate</span>
                        </div>

                        <div className="flex flex-col gap-2 p-6 rounded-lg bg-muted/50 border">
                            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Average Duration</span>
                            <div className="flex items-baseline gap-1">
                                <span className="text-2xl font-bold">45</span>
                                <span className="text-xs text-muted-foreground uppercase font-semibold">mins</span>
                            </div>
                            <span className="text-xs text-muted-foreground font-medium">Standard interview length</span>
                        </div>

                        <div className="flex flex-col gap-2 p-6 rounded-lg bg-muted/50 border">
                            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Filler Words</span>
                            <div className="flex items-baseline gap-1">
                                <span className="text-2xl font-bold">2.4</span>
                                <span className="text-xs text-muted-foreground uppercase font-semibold">per min</span>
                            </div>
                            <span className="text-xs text-amber-500 font-medium">Slightly elevated</span>
                        </div>
                    </div>
                </CardContent>
            </Card>

        </div>
    );
}
