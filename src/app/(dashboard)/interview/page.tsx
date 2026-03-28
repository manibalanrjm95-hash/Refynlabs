"use client";

import React, { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { useInterviewWizard } from "@/contexts/interview-context";
import { HugeiconsIcon } from "@hugeicons/react";
import {
    Briefcase01Icon,
    DocumentAttachmentIcon,
    Settings01Icon,
    StarsIcon,
    AiBrain01Icon,
    Rocket01Icon,
    ArrowRight01Icon,
    ArrowLeft01Icon,
    Upload01Icon,
    AnalyticsUpIcon,
    CheckmarkBadge01Icon,
    Link01Icon,
    TextIcon
} from "@hugeicons/core-free-icons";

// Custom Charts
import { ReadinessForecastBar, CompetencyHeatmap, GapRadarChart } from "@/components/interview/diagnostic-charts";

// Icon Wrapper
const Icon = ({ icon, className }: { icon: any; className?: string }) => (
    <HugeiconsIcon icon={icon} className={className} />
);

const steps = [
    { id: 1, title: "Role", description: "Context" },
    { id: 2, title: "Docs", description: "Intelligence" },
    { id: 3, title: "Gap", description: "Diagnostics" },
    { id: 4, title: "Config", description: "Setup" },
    { id: 5, title: "Goals", description: "Scoring" },
    { id: 6, title: "Lock", description: "Forecast" }
];

export default function DiagnosticEnginePage() {
    const router = useRouter();
    const { currentStep, setCurrentStep } = useInterviewWizard();
    const [isLoading, setIsLoading] = useState(false);
    const [loadingMsg, setLoadingMsg] = useState("");

    // Step 1 & 4 & 5 Data
    const [blueprintData, setBlueprintData] = useState({
        role: "Frontend Engineer",
        seniority: "Senior",
        experience: "5",
        industry: "Technology",
        geography: "Remote",
        companyType: "Startup",
        resumeText: "",
        jdMode: "text" as "text" | "link",
        jdText: "",
        jdLink: "",
        interviewType: "Mixed",
        difficulty: "Intermediate",
        pressure: "Realistic",
        duration: "45",
        scoring: {
            communication: 0.7,
            metrics: 0.8,
            leadership: 0.5,
            problemSolving: 0.9,
            culturalFit: 0.6,
            technicalDepth: 0.8
        }
    });

    // File Upload State
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [uploadedFilename, setUploadedFilename] = useState<string | null>(null);

    // Step 2 & 3 Intelligence Results
    const [resumeIntel, setResumeIntel] = useState<any>(null);
    const [jdIntel, setJdIntel] = useState<any>(null);
    const [gapDiagnostics, setGapDiagnostics] = useState<any>(null);

    const nextStep = () => setCurrentStep(Math.min(currentStep + 1, steps.length));
    const prevStep = () => setCurrentStep(Math.max(currentStep - 1, 1));

    const [isParsing, setIsParsing] = useState(false);
    const [extractionErrorTitle, setExtractionErrorTitle] = useState<string | null>(null);
    const unwrapApiResponse = <T,>(payload: any): T => {
        if (!payload) throw new Error("Empty response payload");
        if (payload.ok === false || payload.error) {
            throw new Error(payload.error || "Request failed");
        }
        return (payload.data ?? payload) as T;
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploadedFilename(file.name);
        setIsParsing(true);
        setExtractionError(null);
        setExtractionErrorTitle(null);

        try {
            const formData = new FormData();
            formData.append("file", file);

            const res = await fetch("/api/parse-pdf", {
                method: "POST",
                body: formData,
            });

            const payload = await res.json();
            if (!res.ok) {
                const code = payload?.details?.code ? String(payload.details.code) : "";
                const rawDetailsMsg = payload?.details?.message ? String(payload.details.message) : "";
                const detailsMsg = rawDetailsMsg ? rawDetailsMsg.slice(0, 160) : "";
                const suffix = code ? ` (${code})` : "";
                const detailSuffix = detailsMsg ? `: ${detailsMsg}` : "";
                throw new Error((payload?.error || `Upload failed with status ${res.status}`) + detailSuffix + suffix);
            }

            const data = unwrapApiResponse<{ text: string }>(payload);
            setBlueprintData((prev) => ({ ...prev, resumeText: data.text }));
        } catch (error: any) {
            console.error("Upload Error:", error);
            setExtractionErrorTitle("Resume Upload Failed");
            setExtractionError(error.message || "Failed to parse document. Switch to 'Paste Text' tab to enter your resume manually.");
            setUploadedFilename(null);
        } finally {
            setIsParsing(false);
        }
    };

    const [extractionError, setExtractionError] = useState<string | null>(null);

    const handleRunIntelligence = async () => {
        setIsLoading(true);
        setExtractionError(null);
        setExtractionErrorTitle(null);
        try {
            setLoadingMsg("Extracting Resume Intelligence...");
            const res1 = await fetch("/api/intelligence/resume", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ resumeText: blueprintData.resumeText || "No resume text provided" })
            });
            const resumeData = unwrapApiResponse<any>(await res1.json());
            setResumeIntel(resumeData);

            setLoadingMsg("Extracting JD Intelligence...");
            let finalJdText = blueprintData.jdText;

            if (blueprintData.jdMode === "link" && blueprintData.jdLink) {
                setLoadingMsg("Fetching Job Description from URL...");
                const scrapeRes = await fetch("/api/fetch-jd", {
                    method: "POST", headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ url: blueprintData.jdLink })
                });
                const scrapeData = await scrapeRes.json();
                if (!scrapeRes.ok || scrapeData.error) {
                    throw new Error(scrapeData.error || "Failed to fetch job description from URL");
                }
                finalJdText = scrapeData.text;
                setLoadingMsg("Extracting JD Intelligence...");
            }

            const res2 = await fetch("/api/intelligence/jd", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ jdText: finalJdText })
            });
            const jdData = unwrapApiResponse<any>(await res2.json());
            setJdIntel(jdData);

            setLoadingMsg("Running Gap Diagnostic Engine...");
            const res3 = await fetch("/api/intelligence/diagnostics", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ resumeIntelligence: resumeData, jdIntelligence: jdData })
            });
            const gapData = unwrapApiResponse<any>(await res3.json());
            setGapDiagnostics(gapData);

            nextStep();
        } catch (error: any) {
            console.error("Intelligence Extraction Error:", error);
            setExtractionErrorTitle("Intelligence Engine Unreachable");
            setExtractionError(error.message || "An unexpected error occurred during intelligence extraction.");
        } finally {
            setIsLoading(false);
            setLoadingMsg("");
        }
    };

    const handleLockAndLaunch = async () => {
        setIsLoading(true);
        setLoadingMsg("Synthesizing AI Interview Blueprint...");
        try {
            // 1. Generate the AI Blueprint using the migrated Gemini engine
            const blueprintRes = await fetch("/api/blueprint/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    role: blueprintData.role,
                    seniority: blueprintData.seniority,
                    experience: blueprintData.experience,
                    industry: blueprintData.industry,
                    companyType: blueprintData.companyType,
                    resumeText: blueprintData.resumeText,
                    jdText: blueprintData.jdText || blueprintData.jdLink,
                    interviewType: blueprintData.interviewType,
                    difficulty: blueprintData.difficulty,
                    pressure: blueprintData.pressure,
                    scoring: blueprintData.scoring
                })
            });

            const aiGeneratedBlueprint = unwrapApiResponse<any>(await blueprintRes.json());

            const finalBlueprint = {
                blueprint_version: "v1.1",
                candidate_profile: {
                    role: blueprintData.role,
                    seniority: blueprintData.seniority,
                    experience: blueprintData.experience,
                    industry: blueprintData.industry,
                    companyType: blueprintData.companyType,
                },
                diagnostic_layer: {
                    resumeIntel,
                    jdIntel,
                    gapDiagnostics,
                    aiGeneratedBlueprint // Essential for the multimodal session
                },
                raw_context: {
                    resume: blueprintData.resumeText,
                    jd: blueprintData.jdText || blueprintData.jdLink
                },
                scoring_calibration: {
                    model_version: "v1.0",
                    weights: blueprintData.scoring
                },
                session_configuration: {
                    type: blueprintData.interviewType,
                    difficulty: blueprintData.difficulty,
                    pressure: blueprintData.pressure,
                    duration: blueprintData.duration
                },
                // Flatten some AI insights for direct database columns if needed
                competency_matrix: aiGeneratedBlueprint.competency_matrix || [],
                pressure_mode: blueprintData.pressure,
                created_at: new Date().toISOString()
            };

            const sessionId = Math.random().toString(36).substring(7);

            // 2. Save locally for immediate hydration (Ensures it works even if DB fails)
            localStorage.setItem(`blueprint_${sessionId}`, JSON.stringify(finalBlueprint));

            // 3. Register session in the history registry
            const { registerSession } = await import("@/lib/sessions-registry");
            registerSession({
                sessionId,
                status: "pending",
                role: blueprintData.role || "Unknown Role",
                seniority: blueprintData.seniority || "Mid",
                interviewType: blueprintData.interviewType || "Mixed",
                difficulty: blueprintData.difficulty || "Intermediate",
                createdAt: new Date().toISOString(),
            });

            // 4. Final Launch
            setLoadingMsg("Launching Active Session...");
            setTimeout(() => {
                router.push(`/interview/${sessionId}`);
            }, 500);

        } catch (error: any) {
            console.error("Launch Error:", error);
            alert(`Launch Error: ${error.message || "An unexpected error occurred."}`);
        } finally {
            setIsLoading(false);
            setLoadingMsg("");
        }
    };

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
                <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/10">
                        <Icon icon={AiBrain01Icon} className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight uppercase">Diagnostic Engine</h1>
                        <p className="text-sm text-muted-foreground">Versioned intelligence architecture for candidate calibration.</p>
                    </div>
                </div>
            </div>

            <div className="flex-1 flex flex-col">
                <Card>
                    <CardHeader className="border-b pb-6">
                        <CardTitle className="text-lg flex items-center gap-2">
                            {currentStep === 1 && <Icon icon={Briefcase01Icon} className="h-5 w-5 text-primary" />}
                            {currentStep === 2 && <Icon icon={DocumentAttachmentIcon} className="h-5 w-5 text-primary" />}
                            {currentStep === 3 && <Icon icon={AnalyticsUpIcon} className="h-5 w-5 text-primary" />}
                            {currentStep === 4 && <Icon icon={Settings01Icon} className="h-5 w-5 text-primary" />}
                            {currentStep === 5 && <Icon icon={StarsIcon} className="h-5 w-5 text-primary" />}
                            {currentStep === 6 && <Icon icon={Rocket01Icon} className="h-5 w-5 text-primary" />}
                            {steps[currentStep - 1].title} — {steps[currentStep - 1].description}
                        </CardTitle>
                    </CardHeader>

                    <CardContent className="pt-6 min-h-[400px]">
                        {/* 1. Context */}
                        {currentStep === 1 && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in">
                                <div className="space-y-4">
                                    <Label>Target Role</Label>
                                    <Input value={blueprintData.role} onChange={e => setBlueprintData({ ...blueprintData, role: e.target.value })} className="h-12" />
                                </div>
                                <div className="space-y-4 w-full flex flex-col">
                                    <Label>Seniority Level</Label>
                                    <Select value={blueprintData.seniority} onValueChange={v => setBlueprintData({ ...blueprintData, seniority: v })}>
                                        <SelectTrigger className="flex h-12 w-full flex-1">
                                            <SelectValue placeholder="Select Seniority" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="Entry">Entry</SelectItem>
                                            <SelectItem value="Junior">Junior</SelectItem>
                                            <SelectItem value="Mid">Mid</SelectItem>
                                            <SelectItem value="Senior">Senior</SelectItem>
                                            <SelectItem value="Lead">Lead</SelectItem>
                                            <SelectItem value="Principal">Principal</SelectItem>
                                            <SelectItem value="Director">Director</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-4">
                                    <Label>Experience (Years)</Label>
                                    <Input type="number" value={blueprintData.experience} onChange={e => setBlueprintData({ ...blueprintData, experience: e.target.value })} className="h-12" />
                                </div>
                                <div className="space-y-4 w-full flex flex-col">
                                    <Label>Company Type</Label>
                                    <Select value={blueprintData.companyType} onValueChange={v => setBlueprintData({ ...blueprintData, companyType: v })}>
                                        <SelectTrigger className="flex h-12 w-full flex-1">
                                            <SelectValue placeholder="Select Type" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="Startup">Startup</SelectItem>
                                            <SelectItem value="Mid-size">Mid-size</SelectItem>
                                            <SelectItem value="Enterprise">Enterprise</SelectItem>
                                            <SelectItem value="FAANG-level">FAANG-level</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        )}

                        {/* 2. Document Intelligence */}
                        {currentStep === 2 && (
                            <div className="space-y-12 animate-in fade-in">
                                <div className="space-y-4">
                                    <Label className="flex items-center gap-2 font-semibold">
                                        <Icon icon={DocumentAttachmentIcon} className="h-4 w-4" /> Candidate Resume
                                    </Label>

                                    <Tabs defaultValue="upload" className="w-full">
                                        <TabsList className="grid w-full md:w-fit grid-cols-2 bg-muted border border-border">
                                            <TabsTrigger value="upload" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs"><Icon icon={Upload01Icon} className="w-3 h-3 mr-2 hidden sm:block" /> Upload PDF</TabsTrigger>
                                            <TabsTrigger value="paste" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs"><Icon icon={TextIcon} className="w-3 h-3 mr-2 hidden sm:block" /> Paste Text</TabsTrigger>
                                        </TabsList>
                                        <div className="mt-4">
                                            <TabsContent value="upload" className="m-0">
                                                <div
                                                    className={cn(
                                                        "flex flex-col items-center justify-center p-8 rounded-2xl border-2 border-dashed transition-all cursor-pointer group",
                                                        uploadedFilename ? "border-emerald-500/50 bg-emerald-500/5 hover:bg-emerald-500/10" : "border-border bg-muted/50 hover:border-primary/50 hover:bg-muted"
                                                    )}
                                                    onClick={() => fileInputRef.current?.click()}
                                                >
                                                    <input
                                                        type="file"
                                                        className="hidden"
                                                        ref={fileInputRef}
                                                        accept=".pdf,.txt"
                                                        onChange={handleFileUpload}
                                                    />

                                                    {uploadedFilename ? (
                                                        <div className="flex flex-col items-center gap-3">
                                                            <div className="h-12 w-12 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-500">
                                                                <Icon icon={CheckmarkBadge01Icon} className="h-6 w-6" />
                                                            </div>
                                                            <div className="text-center">
                                                                <p className="font-bold text-sm text-emerald-500">Document Processed</p>
                                                                <p className="text-xs text-muted-foreground">{uploadedFilename}</p>
                                                                <p className="text-xs text-emerald-500/70 mt-1">{blueprintData.resumeText.length.toLocaleString()} characters extracted</p>
                                                            </div>
                                                        </div>
                                                    ) : isParsing ? (
                                                        <div className="flex flex-col items-center gap-3">
                                                            <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                                                                <Icon icon={AiBrain01Icon} className="h-6 w-6 animate-ping" />
                                                            </div>
                                                            <div className="text-center">
                                                                <p className="font-bold text-sm text-primary">Analyzing Document...</p>
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <div className="flex flex-col items-center gap-3 text-muted-foreground group-hover:text-primary transition-colors">
                                                            <div className="h-12 w-12 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-primary/10">
                                                                <Icon icon={Upload01Icon} className="h-6 w-6" />
                                                            </div>
                                                            <div className="text-center">
                                                                <p className="font-semibold text-sm text-foreground">Click to upload resume</p>
                                                                <p className="text-xs mt-1">Supports PDF, TXT (Max 5MB)</p>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </TabsContent>
                                            <TabsContent value="paste" className="m-0">
                                                <Textarea
                                                    className="min-h-[200px] bg-muted/50 resize-none p-4 w-full"
                                                    placeholder="Paste your full resume text here..."
                                                    value={blueprintData.resumeText}
                                                    onChange={e => {
                                                        setBlueprintData(prev => ({ ...prev, resumeText: e.target.value }));
                                                        setUploadedFilename(null);
                                                    }}
                                                />
                                                {blueprintData.resumeText.length > 0 && (
                                                    <p className="text-xs text-emerald-500 mt-2">{blueprintData.resumeText.length.toLocaleString()} characters ready</p>
                                                )}
                                            </TabsContent>
                                        </div>
                                    </Tabs>
                                </div>

                                <div className="space-y-4">
                                    <Label className="font-semibold">Job Description</Label>
                                    <Tabs
                                        defaultValue="text"
                                        value={blueprintData.jdMode}
                                        onValueChange={(v) => setBlueprintData({ ...blueprintData, jdMode: v as "text" | "link" })}
                                        className="w-full"
                                    >
                                        <TabsList className="grid w-full md:w-fit grid-cols-2 bg-muted border border-border">
                                            <TabsTrigger value="text" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs"><Icon icon={TextIcon} className="w-3 h-3 mr-2 hidden sm:block" /> Text</TabsTrigger>
                                            <TabsTrigger value="link" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs"><Icon icon={Link01Icon} className="w-3 h-3 mr-2 hidden sm:block" /> Live Link</TabsTrigger>
                                        </TabsList>
                                        <div className="mt-4">
                                            <TabsContent value="text" className="m-0 focus-visible:ring-0">
                                                <Textarea
                                                    className="min-h-[160px] bg-muted/50 resize-none p-4 w-full"
                                                    placeholder="Paste target Job Description requirements..."
                                                    value={blueprintData.jdText}
                                                    onChange={e => setBlueprintData({ ...blueprintData, jdText: e.target.value })}
                                                />
                                            </TabsContent>
                                            <TabsContent value="link" className="m-0 focus-visible:ring-0">
                                                <div className="relative">
                                                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                                        <Icon icon={Link01Icon} className="h-5 w-5 text-muted-foreground" />
                                                    </div>
                                                    <Input
                                                        className="h-14 bg-muted/50 pl-10"
                                                        placeholder="https://company.com/careers/job-id..."
                                                        value={blueprintData.jdLink}
                                                        onChange={e => setBlueprintData({ ...blueprintData, jdLink: e.target.value })}
                                                    />
                                                </div>
                                            </TabsContent>
                                        </div>
                                    </Tabs>
                                </div>

                                {isLoading && (
                                    <div className="p-4 rounded-xl bg-primary/10 border border-primary/20 flex flex-col items-center justify-center gap-2">
                                        <Icon icon={AiBrain01Icon} className="h-6 w-6 text-primary animate-ping" />
                                        <p className="text-sm font-bold animate-pulse">{loadingMsg}</p>
                                    </div>
                                )}

                                {extractionError && !isLoading && (
                                    <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 flex items-start gap-3">
                                        <div className="h-8 w-8 rounded-full bg-destructive/20 flex items-center justify-center shrink-0">
                                            <Icon icon={Settings01Icon} className="h-4 w-4 text-destructive" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold text-destructive">{extractionErrorTitle || "Something went wrong"}</p>
                                            <p className="text-xs text-destructive/80 mt-1">{extractionError}</p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* 3. Gap Diagnostics */}
                        {currentStep === 3 && gapDiagnostics && (
                            <div className="space-y-8 animate-in fade-in">
                                <ReadinessForecastBar current={gapDiagnostics.match_score * 100} />

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                    <CompetencyHeatmap matrix={gapDiagnostics.competency_alignment_matrix} />
                                    <div className="space-y-4">
                                        <div className="flex flex-wrap gap-2">
                                            {gapDiagnostics.risk_signals?.map((risk: string, i: number) => (
                                                <Badge key={i} variant="outline" className="bg-red-500/10 text-red-500 border-red-500/20 px-2 py-0.5 text-[10px] uppercase font-bold">{risk}</Badge>
                                            ))}
                                            {gapDiagnostics.strength_clusters?.map((strength: string, i: number) => (
                                                <Badge key={i} variant="outline" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 px-2 py-0.5 text-[10px] uppercase font-bold">{strength}</Badge>
                                            ))}
                                        </div>
                                        <GapRadarChart data={gapDiagnostics.competency_alignment_matrix?.map((c: any) => ({
                                            label: c.competency,
                                            value: c.resume_strength,
                                            baseline: c.jd_weight
                                        })) || []} />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* 4. Config */}
                        {currentStep === 4 && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in">
                                <div className="space-y-4">
                                    <Label>Interview Type</Label>
                                    <Select value={blueprintData.interviewType} onValueChange={v => setBlueprintData({ ...blueprintData, interviewType: v })}>
                                        <SelectTrigger className="h-12 w-full bg-white/5" style={{ width: "100%" }}><SelectValue placeholder="Select Type" /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="Technical">Technical</SelectItem>
                                            <SelectItem value="Behavioral">Behavioral</SelectItem>
                                            <SelectItem value="System Design">System Design</SelectItem>
                                            <SelectItem value="Case Study">Case Study</SelectItem>
                                            <SelectItem value="Mixed">Mixed</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-4">
                                    <Label>Difficulty</Label>
                                    <Select value={blueprintData.difficulty} onValueChange={v => setBlueprintData({ ...blueprintData, difficulty: v })}>
                                        <SelectTrigger className="h-12 w-full bg-white/5" style={{ width: "100%" }}><SelectValue placeholder="Select Difficulty" /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="Foundational">Foundational</SelectItem>
                                            <SelectItem value="Intermediate">Intermediate</SelectItem>
                                            <SelectItem value="Advanced">Advanced</SelectItem>
                                            <SelectItem value="Extreme">Extreme</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-4">
                                    <Label>Pressure Level</Label>
                                    <Select value={blueprintData.pressure} onValueChange={v => setBlueprintData({ ...blueprintData, pressure: v })}>
                                        <SelectTrigger className="h-12 w-full bg-white/5" style={{ width: "100%" }}><SelectValue placeholder="Select Pressure" /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="Low">Low</SelectItem>
                                            <SelectItem value="Realistic">Realistic</SelectItem>
                                            <SelectItem value="High-pressure">High-pressure</SelectItem>
                                            <SelectItem value="Panel Simulation">Panel Simulation</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-4">
                                    <Label>Duration (Minutes)</Label>
                                    <Select value={blueprintData.duration} onValueChange={v => setBlueprintData({ ...blueprintData, duration: v })}>
                                        <SelectTrigger className="h-12 w-full bg-white/5" style={{ width: "100%" }}><SelectValue placeholder="Select Duration" /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="15">15 min</SelectItem>
                                            <SelectItem value="30">30 min</SelectItem>
                                            <SelectItem value="45">45 min</SelectItem>
                                            <SelectItem value="60">60 min</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        )}

                        {/* 5. Scoring */}
                        {currentStep === 5 && (
                            <div className="space-y-10 animate-in fade-in">
                                {Object.entries(blueprintData.scoring).map(([key, val]) => (
                                    <div key={key} className="space-y-4">
                                        <div className="flex justify-between items-center">
                                            <Label className="capitalize font-bold tracking-wide">{key.replace(/([A-Z])/g, ' $1')}</Label>
                                            <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20">
                                                {Math.round(val * 100)}%
                                            </Badge>
                                        </div>
                                        <Slider value={[val * 100]} max={100} step={5} onValueChange={([v]) => setBlueprintData({ ...blueprintData, scoring: { ...blueprintData.scoring, [key]: v / 100 } })} />
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* 6. Lock & Launch */}
                        {currentStep === 6 && (
                            <div className="flex flex-col items-center justify-center text-center gap-10 py-6 animate-in zoom-in-95">
                                <div className="space-y-3">
                                    <h2 className="text-3xl font-black uppercase tracking-tighter text-emerald-500">Diagnostic Calibrated</h2>
                                    <p className="text-muted-foreground max-w-sm mx-auto">
                                        v1.0 Immutable Blueprint synthesized successfully.
                                    </p>
                                </div>

                                {gapDiagnostics && (
                                    <div className="p-4 rounded-xl bg-muted border border-border space-y-2 flex flex-col items-center w-full max-w-sm">
                                        <Badge className="bg-emerald-500/10 text-emerald-500 border-none">System Readiness</Badge>
                                        <p className="text-[10px] text-muted-foreground text-center">Adaptive pathways configured for {(gapDiagnostics.match_score * 100).toFixed(0)}% match potential.</p>
                                    </div>
                                )}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Sticky Action Navigation constrained strictly to Content Column */}
            <div className="sticky bottom-0 left-0 right-0 w-full mt-auto z-40 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
                <div className="max-w-4xl mx-auto flex items-center justify-between p-4 px-6">
                    {currentStep > 1 && currentStep < 6 && (
                        <Button variant="ghost" onClick={prevStep} disabled={isLoading} className="hover:bg-white/5">
                            <Icon icon={ArrowLeft01Icon} className="h-4 w-4 mr-2" /> Previous
                        </Button>
                    )}
                    {currentStep === 1 && <div />} {/* Layout Spacer */}

                    {currentStep === 2 ? (
                        <Button
                            onClick={handleRunIntelligence}
                            disabled={!blueprintData.resumeText || (!blueprintData.jdText && !blueprintData.jdLink) || isParsing}
                            className="bg-primary hover:bg-primary/90 h-12 px-8 rounded-xl font-bold uppercase tracking-widest text-xs ml-auto"
                        >
                            <span className="hidden sm:inline mr-2">Run Intelligence Engine</span>
                            <span className="sm:hidden mr-2">Extract</span>
                            <Icon icon={AiBrain01Icon} className="h-4 w-4" />
                        </Button>
                    ) : currentStep === 6 ? (
                        <Button
                            onClick={handleLockAndLaunch}
                            disabled={isLoading}
                            className="h-12 px-10 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-black uppercase tracking-[0.2em] transition-all ml-auto"
                        >
                            {isLoading ? "Locking..." : "Launch Session"}
                        </Button>
                    ) : currentStep < 6 ? (
                        <Button
                            onClick={nextStep}
                            disabled={isLoading}
                            className="bg-primary hover:bg-primary/90 h-12 px-8 rounded-xl font-bold uppercase tracking-widest text-xs ml-auto"
                        >
                            Next Step <Icon icon={ArrowRight01Icon} className="h-4 w-4 ml-2" />
                        </Button>
                    ) : null}
                </div>
            </div>
        </div>
    );
}
