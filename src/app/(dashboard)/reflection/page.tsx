"use client";

import React, { useState, useEffect } from "react";
import {
    Radar,
    RadarChart,
    PolarGrid,
    PolarAngleAxis,
    ResponsiveContainer
} from "recharts";
import { HugeiconsIcon } from "@hugeicons/react";
import {
    AiBrain01Icon,
    Target02Icon,
    AnalyticsUpIcon,
    CheckmarkCircle01Icon,
    AlertCircleIcon,
    Message01Icon,
    ArrowRight01Icon,
    Loading03Icon,
} from "@hugeicons/core-free-icons";

const BrainIcon = (props: any) => <HugeiconsIcon icon={AiBrain01Icon} {...props} />;
const GoalIcon = (props: any) => <HugeiconsIcon icon={Target02Icon} {...props} />;
const TrendingUpIcon = (props: any) => <HugeiconsIcon icon={AnalyticsUpIcon} {...props} />;
const CheckIcon = (props: any) => <HugeiconsIcon icon={CheckmarkCircle01Icon} {...props} />;
const AlertIcon = (props: any) => <HugeiconsIcon icon={AlertCircleIcon} {...props} />;
const FeedbackIcon = (props: any) => <HugeiconsIcon icon={Message01Icon} {...props} />;
const NextIcon = (props: any) => <HugeiconsIcon icon={ArrowRight01Icon} {...props} />;
const LoaderIcon = (props: any) => <HugeiconsIcon icon={Loading03Icon} {...props} />;
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface EvaluationScore {
    score: number;
    weight: number;
    evidence: string;
}

interface StrengthCluster {
    title: string;
    detail: string;
}

interface RiskFlag {
    flag: string;
    detail: string;
    severity: "low" | "medium" | "high";
}

interface AnswerRewrite {
    original_quote: string;
    issue: string;
    rewritten: string;
}

interface EvaluationData {
    hiring_likelihood?: number;
    confidence_index?: number;
    scores?: {
        communication?: EvaluationScore;
        technical_depth?: EvaluationScore;
        problem_solving?: EvaluationScore;
        leadership?: EvaluationScore;
        culture_fit?: EvaluationScore;
    };
    skill_radar?: Array<{ subject: string; score: number }>;
    strength_clusters?: StrengthCluster[];
    risk_flags?: RiskFlag[];
    behavioral_summary?: string;
    answer_rewrites?: AnswerRewrite[];
    error?: string;
}

export default function ReflectionPage() {
    const [evaluation, setEvaluation] = useState<EvaluationData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        try {
            const stored = localStorage.getItem('refyn_evaluation');
            if (stored) {
                const parsed = JSON.parse(stored);
                setEvaluation(parsed);
            }
        } catch (err) {
            console.error('Failed to load evaluation:', err);
        }
        setLoading(false);
    }, []);

    if (loading) {
        return (
            <div className="flex items-center justify-center h-[60vh]">
                <div className="flex flex-col items-center gap-4">
                    <LoaderIcon className="size-8 animate-spin text-primary" />
                    <p className="text-sm text-muted-foreground uppercase tracking-widest font-bold">Loading evaluation...</p>
                </div>
            </div>
        );
    }

    if (!evaluation || evaluation.error) {
        return (
            <div className="flex items-center justify-center h-[60vh]">
                <Card className="max-w-md w-full">
                    <CardHeader className="text-center">
                        <CardTitle className="text-xl">No Evaluation Available</CardTitle>
                        <CardDescription>
                            {evaluation?.error || "Complete an interview session to see your evaluation results here."}
                        </CardDescription>
                    </CardHeader>
                </Card>
            </div>
        );
    }

    const scores = evaluation.scores || {};
    const radarData = evaluation.skill_radar || Object.entries(scores).map(([key, val]) => ({
        subject: key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
        score: (val.score / 10) * 100,
    }));

    const weightedTotal = Object.values(scores).reduce((sum, s) => {
        return sum + (s.score / 10) * s.weight * 100;
    }, 0);

    return (
        <div className="flex flex-col gap-8">
            {/* Header */}
            <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                    <BrainIcon className="size-6 text-primary" />
                    <h2 className="text-3xl font-bold tracking-tight">Interview Evaluation</h2>
                </div>
                <p className="text-muted-foreground">
                    AI-generated analysis from your latest session
                </p>
            </div>

            {/* Section 1: Hiring Decision Overview */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="md:col-span-2 relative overflow-hidden">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Hiring Likelihood</CardTitle>
                        <GoalIcon className="size-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-baseline gap-3">
                            <span className={cn(
                                "text-5xl font-bold tracking-tight",
                                (evaluation.hiring_likelihood || 0) >= 70 ? "text-emerald-500" :
                                    (evaluation.hiring_likelihood || 0) >= 40 ? "text-amber-500" : "text-destructive"
                            )}>
                                {evaluation.hiring_likelihood || 0}
                            </span>
                            <div className="flex flex-col gap-1">
                                <span className="text-sm text-muted-foreground">/ 100</span>
                                <Badge variant="secondary" className="text-xs">
                                    Confidence: {Math.round((evaluation.confidence_index || 0) * 100)}%
                                </Badge>
                            </div>
                        </div>
                        {evaluation.behavioral_summary && (
                            <p className="text-sm text-muted-foreground mt-4 leading-relaxed">
                                {evaluation.behavioral_summary}
                            </p>
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">Weighted Score</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-4xl font-bold">{Math.round(weightedTotal)}</div>
                        <p className="text-xs text-muted-foreground mt-1 uppercase font-semibold tracking-wider">Aggregated</p>
                    </CardContent>
                </Card>
            </div>

            {/* Section 2: Skill Radar + Score Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="h-[400px]">
                    <CardHeader>
                        <CardTitle className="text-sm font-medium flex items-center gap-2">
                            <GoalIcon className="size-4 text-primary" /> Skill Radar
                        </CardTitle>
                        <CardDescription>Competency heatmap</CardDescription>
                    </CardHeader>
                    <CardContent className="h-full pb-20">
                        <ResponsiveContainer width="100%" height="100%">
                            <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                                <PolarGrid stroke="hsl(var(--border))" />
                                <PolarAngleAxis
                                    dataKey="subject"
                                    tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                                />
                                <Radar
                                    name="Score"
                                    dataKey="score"
                                    stroke="hsl(var(--primary))"
                                    fill="hsl(var(--primary))"
                                    fillOpacity={0.2}
                                    strokeWidth={2}
                                />
                            </RadarChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-sm font-medium flex items-center gap-2">
                            <TrendingUpIcon className="size-4 text-primary" /> Score Breakdown
                        </CardTitle>
                        <CardDescription>Per-skill evaluation with evidence</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-4 max-h-[340px] overflow-y-auto">
                        {Object.entries(scores).map(([key, val]) => (
                            <div key={key} className="p-4 rounded-lg bg-muted/50 border flex flex-col gap-2">
                                <div className="flex items-center justify-between">
                                    <h4 className="text-sm font-semibold capitalize">
                                        {key.replace(/_/g, ' ')}
                                    </h4>
                                    <span className={cn(
                                        "text-lg font-bold",
                                        val.score >= 7 ? "text-emerald-500" :
                                            val.score >= 4 ? "text-amber-500" : "text-destructive"
                                    )}>
                                        {val.score}/10
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground leading-relaxed italic">
                                    &quot;{val.evidence}&quot;
                                </p>
                                <div className="text-[10px] text-muted-foreground/60 uppercase tracking-wider">
                                    Weight: {Math.round(val.weight * 100)}%
                                </div>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            </div>

            {/* Section 3: Strengths */}
            {evaluation.strength_clusters && evaluation.strength_clusters.length > 0 && (
                <div className="flex flex-col gap-4">
                    <h3 className="text-sm font-semibold flex items-center gap-2">
                        <CheckIcon className="size-4 text-primary" /> Identified Strengths
                    </h3>
                    <div className="grid gap-4 md:grid-cols-2">
                        {evaluation.strength_clusters.map((s, i) => (
                            <Card key={i}>
                                <CardContent className="p-4 flex gap-4">
                                    <div className="size-8 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
                                        <span className="text-primary font-bold text-xs">{String(i + 1).padStart(2, '0')}</span>
                                    </div>
                                    <div className="flex flex-col gap-1">
                                        <h4 className="text-sm font-semibold">{s.title}</h4>
                                        <p className="text-xs text-muted-foreground leading-relaxed">{s.detail}</p>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </div>
            )}

            {/* Section 4: Risk Flags */}
            {evaluation.risk_flags && evaluation.risk_flags.length > 0 && (
                <div className="flex flex-col gap-4">
                    <h3 className="text-sm font-semibold flex items-center gap-2">
                        <AlertIcon className="size-4 text-destructive" /> Risk Flags
                    </h3>
                    <div className="grid gap-3">
                        {evaluation.risk_flags.map((flag, i) => (
                            <Card key={i} className={cn(
                                "border-l-4",
                                flag.severity === 'high' ? "border-l-destructive" :
                                    flag.severity === 'medium' ? "border-l-amber-500" : "border-l-muted-foreground"
                            )}>
                                <CardContent className="p-4 flex flex-col gap-1">
                                    <div className="flex items-center justify-between">
                                        <h4 className="text-sm font-semibold">{flag.flag}</h4>
                                        <Badge
                                            variant="outline"
                                            className={cn(
                                                "text-[10px] uppercase tracking-wider font-bold",
                                                flag.severity === 'high'
                                                    ? "bg-destructive/10 text-destructive border-destructive/20"
                                                    : flag.severity === 'medium'
                                                        ? "bg-amber-500/10 text-amber-500 border-amber-500/20"
                                                        : "bg-muted text-muted-foreground"
                                            )}
                                        >
                                            {flag.severity}
                                        </Badge>
                                    </div>
                                    <p className="text-xs text-muted-foreground leading-relaxed">{flag.detail}</p>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </div>
            )}

            {/* Section 5: AI Answer Rewrites */}
            {evaluation.answer_rewrites && evaluation.answer_rewrites.length > 0 && (
                <div className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1">
                        <h3 className="text-sm font-semibold flex items-center gap-2">
                            <FeedbackIcon className="size-4 text-primary" /> Answer Improvement Suggestions
                        </h3>
                        <p className="text-xs text-muted-foreground">
                            AI-rewritten versions of your weakest responses
                        </p>
                    </div>
                    <div className="grid gap-4">
                        {evaluation.answer_rewrites.map((rewrite, i) => (
                            <Card key={i}>
                                <CardContent className="p-6 flex flex-col gap-6">
                                    <div className="flex items-center justify-between border-b pb-4">
                                        <span className="text-xs font-semibold text-muted-foreground flex items-center gap-2 uppercase tracking-wider">
                                            <FeedbackIcon className="size-4" /> Response #{i + 1}
                                        </span>
                                        <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-500 border-amber-500/20 uppercase tracking-wider font-bold">
                                            {rewrite.issue}
                                        </Badge>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="flex flex-col gap-2">
                                            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Original</span>
                                            <div className="p-4 rounded-lg bg-muted/30 text-sm font-medium text-foreground/80 italic border">
                                                &quot;{rewrite.original_quote}&quot;
                                            </div>
                                        </div>
                                        <div className="flex flex-col gap-2">
                                            <span className="text-xs font-semibold text-primary uppercase tracking-wider flex items-center gap-1">
                                                Ideal Response <NextIcon className="size-3" />
                                            </span>
                                            <div className="p-4 rounded-lg bg-primary/5 text-sm font-semibold text-foreground border border-primary/20">
                                                &quot;{rewrite.rewritten}&quot;
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
