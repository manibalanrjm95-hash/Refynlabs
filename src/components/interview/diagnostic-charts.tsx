"use client";

import React from "react";
import { cn } from "@/lib/utils";

// 1. Readiness Forecast Bar
export function ReadinessForecastBar({ min = 0, max = 100, current = 0 }: { min?: number, max?: number, current: number }) {
    const range = Math.max(1, max - min);
    const percentage = Math.max(0, Math.min(100, ((current - min) / range) * 100));
    let colorClass = "bg-red-500";
    if (percentage > 40) colorClass = "bg-amber-500";
    if (percentage > 75) colorClass = "bg-emerald-500";

    return (
        <div className="space-y-2 w-full">
            <div className="flex justify-between items-end">
                <span className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Readiness Forecast</span>
                <span className="text-xl font-black">{Math.round(percentage)}%</span>
            </div>
            <div className="h-4 w-full bg-white/5 rounded-full overflow-hidden border border-white/10 relative">
                <div
                    className={cn("h-full transition-all duration-1000 ease-out", colorClass)}
                    style={{ width: `${percentage}%` }}
                />
                {/* Tick marks */}
                <div className="absolute inset-0 flex justify-between px-1">
                    {[25, 50, 75].map(tick => (
                        <div key={tick} className="h-full w-px bg-white/20" style={{ left: `${tick}%`, position: 'absolute' }} />
                    ))}
                </div>
            </div>
        </div>
    );
}

// 2. Competency Heatmap
interface Competency {
    competency: string;
    jd_weight: number;
    resume_strength: number;
    gap_delta: number;
}

export function CompetencyHeatmap({ matrix }: { matrix: Competency[] }) {
    if (!matrix || matrix.length === 0) return null;

    return (
        <div className="space-y-4 w-full">
            <h4 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Competency Heatmap</h4>
            <div className="grid grid-cols-1 gap-3">
                {matrix.map((item, i) => {
                    const deltaMatch = item.gap_delta >= 0;
                    return (
                        <div key={i} className="flex flex-col gap-1 p-3 rounded-xl bg-white/5 border border-white/10">
                            <div className="flex justify-between items-center">
                                <span className="font-semibold text-sm">{item.competency}</span>
                                <span className={cn("text-xs font-bold px-2 py-0.5 rounded", deltaMatch ? "bg-emerald-500/10 text-emerald-500" : "bg-red-500/10 text-red-500")}>
                                    {deltaMatch ? "+" : ""}{(item.gap_delta * 100).toFixed(0)}% Gap
                                </span>
                            </div>
                            <div className="flex items-center gap-4 text-xs mt-2">
                                <div className="flex-1 space-y-1">
                                    <div className="flex justify-between text-muted-foreground"><span>JD Weight</span> <span>{(item.jd_weight * 100).toFixed(0)}%</span></div>
                                    <div className="h-1.5 w-full bg-white/10 rounded overflow-hidden"><div className="h-full bg-blue-500/50" style={{ width: `${item.jd_weight * 100}%` }}></div></div>
                                </div>
                                <div className="flex-1 space-y-1">
                                    <div className="flex justify-between text-muted-foreground"><span>Profile Strength</span> <span>{(item.resume_strength * 100).toFixed(0)}%</span></div>
                                    <div className="h-1.5 w-full bg-white/10 rounded overflow-hidden"><div className={cn("h-full", deltaMatch ? "bg-emerald-500" : "bg-amber-500")} style={{ width: `${item.resume_strength * 100}%` }}></div></div>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

// 3. Simple SVG Gap Radar Chart
export function GapRadarChart({ data }: { data: { label: string, value: number, baseline: number }[] }) {
    if (!data || data.length < 3) return null; // Need at least a triangle

    const size = 200;
    const center = size / 2;
    const radius = (size / 2) - 30; // 30px padding for labels

    const getCoord = (value: number, index: number, total: number) => {
        const angle = (Math.PI * 2 * index / total) - (Math.PI / 2); // Start at top
        const r = radius * Math.max(0, Math.min(1, value));
        return {
            x: center + r * Math.cos(angle),
            y: center + r * Math.sin(angle)
        };
    };

    const valuePoints = data.map((d, i) => {
        const c = getCoord(d.value, i, data.length);
        return `${c.x},${c.y}`;
    }).join(" ");

    const baselinePoints = data.map((d, i) => {
        const c = getCoord(d.baseline, i, data.length);
        return `${c.x},${c.y}`;
    }).join(" ");

    return (
        <div className="relative flex flex-col items-center justify-center p-4 bg-white/5 rounded-2xl border border-white/10">
            <h4 className="text-sm font-bold uppercase tracking-wider text-muted-foreground self-start mb-4">Signal Radar</h4>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
                {/* Web Background */}
                {[0.25, 0.5, 0.75, 1].map((level, j) => (
                    <polygon
                        key={j}
                        points={data.map((_, i) => {
                            const c = getCoord(level, i, data.length);
                            return `${c.x},${c.y}`;
                        }).join(" ")}
                        fill="none"
                        stroke="rgba(255,255,255,0.1)"
                        strokeWidth="1"
                    />
                ))}

                {/* Spoke lines */}
                {data.map((_, i) => {
                    const c = getCoord(1, i, data.length);
                    return <line key={i} x1={center} y1={center} x2={c.x} y2={c.y} stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
                })}

                {/* Baseline Area (JD) */}
                <polygon points={baselinePoints} fill="rgba(59, 130, 246, 0.1)" stroke="rgba(59, 130, 246, 0.5)" strokeWidth="2" strokeDasharray="4 4" />

                {/* Candidate Value Area */}
                <polygon points={valuePoints} fill="rgba(16, 185, 129, 0.2)" stroke="rgb(16, 185, 129)" strokeWidth="2" />

                {/* Labels */}
                {data.map((d, i) => {
                    const c = getCoord(1.15, i, data.length); // Push labels out slightly
                    return (
                        <text key={i} x={c.x} y={c.y} fill="currentColor" fontSize="8" fontWeight="bold" textAnchor="middle" alignmentBaseline="middle" className="text-muted-foreground uppercase opacity-70">
                            {d.label.substring(0, 10)}{d.label.length > 10 ? '...' : ''}
                        </text>
                    );
                })}
            </svg>
            <div className="flex gap-4 mt-4 text-[10px] font-bold uppercase text-muted-foreground">
                <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-blue-500/50 border border-blue-500"></div> JD Baseline</div>
                <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-emerald-500/50 border border-emerald-500"></div> Candidate</div>
            </div>
        </div>
    );
}
