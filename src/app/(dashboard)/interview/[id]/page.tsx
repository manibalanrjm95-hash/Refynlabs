"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
    SquareIcon,
    PauseIcon,
    PlayIcon,
    InformationCircleIcon,
    Mic01Icon,
    MicOff01Icon,
} from "@hugeicons/core-free-icons";

const StopIcon       = (props: any) => <HugeiconsIcon icon={SquareIcon} {...props} />;
const PauseIcon_     = (props: any) => <HugeiconsIcon icon={PauseIcon} {...props} />;
const PlayIcon_      = (props: any) => <HugeiconsIcon icon={PlayIcon} {...props} />;
const InfoIcon       = (props: any) => <HugeiconsIcon icon={InformationCircleIcon} {...props} />;
const MicIcon        = (props: any) => <HugeiconsIcon icon={Mic01Icon} {...props} />;
const MicOffIcon     = (props: any) => <HugeiconsIcon icon={MicOff01Icon} {...props} />;

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useGeminiLive } from "@/hooks/use-gemini-live";
import { InterviewVisualizer } from "@/components/interview/interview-visualizer";
import { cn } from "@/lib/utils";

export default function InterviewSessionPage() {
    const params    = useParams();
    const router    = useRouter();
    const sessionId = params.id as string;

    const activeInterview = useGeminiLive(sessionId);
    const {
        state,
        aiState,
        transcript,
        volume,
        error,
        isMuted,
        isPaused,
        isReady,
        startInterview,
        stopInterview,
        toggleMicrophone,
        togglePause,
    } = activeInterview;

    const roomConnected = state !== 'idle' && state !== 'error' && state !== 'connecting';

    const [mounted,        setMounted]        = useState(false);
    const [isEnding,       setIsEnding]        = useState(false);
    const [sessionStarted, setSessionStarted]  = useState(false);

    useEffect(() => { setMounted(true); }, []);

    const handleBegin = useCallback(async () => {
        setSessionStarted(true);
        // Mark session as active in the history registry
        import("@/lib/sessions-registry").then(({ updateSession }) => {
            updateSession(sessionId, { status: "active", startedAt: new Date().toISOString() });
        });
        await startInterview();
    }, [startInterview, sessionId]);

    const handleEnd = () => {
        setIsEnding(true);
        // Mark session as completed in the history registry
        import("@/lib/sessions-registry").then(({ updateSession }) => {
            updateSession(sessionId, {
                status: "completed",
                completedAt: new Date().toISOString(),
                transcriptLength: transcript.length,
            });
        });
        stopInterview();
        setTimeout(() => { router.push("/reflection"); }, 3500);
    };

    if (!mounted) return null;

    const lastAiMessage   = [...transcript].reverse().find(m => m.role === 'ai');
    const lastUserMessage = [...transcript].reverse().find(m => m.role === 'user');
    const isUserSpeaking  = state === 'recording' && lastUserMessage && !lastUserMessage.isFinal;

    const statusLabel =
        state === 'connecting'  ? 'Initializing...' :
        state === 'processing'  ? 'Thinking...' :
        state === 'ai-speaking' ? 'Speaking' :
        state === 'recording'   ? 'Listening' :
        state === 'listening'   ? 'Ready' :
        state === 'error'       ? 'Error' : '';

    return (
        <div className="fixed inset-0 z-50 bg-black flex flex-col overflow-hidden font-sans select-none">

            {/* ── Background radial ── */}
            <div
                className="absolute inset-0 pointer-events-none"
                style={{
                    background: 'radial-gradient(ellipse 80% 60% at 50% 50%, rgba(20,15,40,0.7) 0%, #000 75%)',
                }}
            />

            {/* ══════════════════════════════════════════
                TOP BAR
            ══════════════════════════════════════════ */}
            <div className="relative z-50 flex items-center justify-between px-6 pt-6 pb-2">
                {/* Session badge */}
                <div className="flex items-center gap-2">
                    <span
                        className={cn(
                            "h-1.5 w-1.5 rounded-full transition-all duration-500",
                            state === 'ai-speaking' ? "bg-violet-400 animate-pulse shadow-[0_0_6px_rgba(168,85,247,0.8)]" :
                            state === 'recording'   ? "bg-indigo-400 animate-pulse shadow-[0_0_6px_rgba(99,102,241,0.8)]" :
                            state === 'processing'  ? "bg-slate-400 animate-pulse" :
                            state === 'connecting'  ? "bg-slate-400 animate-pulse" :
                                                      "bg-emerald-500"
                        )}
                    />
                    <span className="text-[10px] font-mono text-white/25 uppercase tracking-[0.25em]">
                        {sessionId?.substring(0, 10)}
                    </span>
                    <span className="text-[8px] font-mono text-[#00D4AA]/60 uppercase tracking-widest">
                        ⬡ GEMINI LIVE
                    </span>
                </div>

                {/* End button */}
                <button
                    onClick={handleEnd}
                    disabled={isEnding}
                    className="flex items-center gap-2 h-9 px-4 rounded-full border border-white/8 bg-white/5 hover:bg-red-500/15 hover:border-red-500/25 text-white/35 hover:text-red-400 transition-all duration-200 disabled:opacity-40"
                >
                    <StopIcon className="h-3.5 w-3.5" />
                    <span className="text-[10px] font-bold uppercase tracking-widest">End</span>
                </button>
            </div>

            {/* ══════════════════════════════════════════
                CENTER — Orb + Text
            ══════════════════════════════════════════ */}
            <div className="relative z-40 flex-1 flex flex-col items-center justify-center gap-8 px-6">

                {/* The Visualizer */}
                <InterviewVisualizer
                    state={state}
                    volume={volume}
                    isPaused={isPaused}
                    isMuted={isMuted}
                    aiInteractionState={aiState as any}
                />

                {/* Status chip above text */}
                {statusLabel && (
                    <div className="flex items-center gap-1.5 -mt-2">
                        <span className={cn(
                            "text-[9px] font-black uppercase tracking-[0.5em] transition-all duration-500",
                            state === 'ai-speaking' ? "text-violet-400/70" :
                            state === 'recording'   ? "text-indigo-400/70" :
                            state === 'processing' || state === 'connecting' ? "text-white/30 animate-pulse" :
                                                       "text-white/20"
                        )}>
                            {statusLabel}
                        </span>
                    </div>
                )}

                {/* AI speech as subtitle */}
                <div className="max-w-md w-full text-center min-h-[72px] flex flex-col items-center justify-center gap-3">
                    {lastAiMessage && (
                        <p
                            key={lastAiMessage.id}
                            className="text-[17px] md:text-xl font-normal text-white/80 leading-relaxed tracking-tight animate-in fade-in slide-in-from-bottom-2 duration-500"
                        >
                            {lastAiMessage.content}
                        </p>
                    )}

                    {/* User interim speech */}
                    {isUserSpeaking && lastUserMessage && (
                        <p className="text-sm text-white/35 italic animate-in fade-in duration-200">
                            {lastUserMessage.content}
                        </p>
                    )}
                </div>
            </div>

            {/* ══════════════════════════════════════════
                BOTTOM CONTROLS
            ══════════════════════════════════════════ */}
            <div className="relative z-50 flex items-center justify-center gap-5 pb-10 pt-4">

                {/* Mute toggle */}
                <button
                    onClick={toggleMicrophone}
                    className={cn(
                        "h-14 w-14 rounded-full flex items-center justify-center border transition-all duration-200 active:scale-95",
                        isMuted
                            ? "bg-red-500/20 border-red-500/40 text-red-400 shadow-[0_0_20px_rgba(239,68,68,0.2)]"
                            : "bg-white/6 border-white/10 text-white/45 hover:bg-white/12 hover:text-white/70"
                    )}
                >
                    {isMuted ? <MicOffIcon className="h-5 w-5" /> : <MicIcon className="h-5 w-5" />}
                </button>

                {/* Pause toggle */}
                <button
                    onClick={togglePause}
                    className={cn(
                        "h-14 w-14 rounded-full flex items-center justify-center border transition-all duration-200 active:scale-95",
                        isPaused
                            ? "bg-amber-500/20 border-amber-500/40 text-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.2)]"
                            : "bg-white/6 border-white/10 text-white/45 hover:bg-white/12 hover:text-white/70"
                    )}
                >
                    {isPaused
                        ? <PlayIcon_ className="h-5 w-5 ml-0.5" />
                        : <PauseIcon_ className="h-5 w-5" />
                    }
                </button>
            </div>

            {/* ══════════════════════════════════════════
                TAP TO BEGIN OVERLAY
            ══════════════════════════════════════════ */}
            {!sessionStarted && isReady && state === 'idle' && (
                <div className="absolute inset-0 z-[90] flex flex-col items-center justify-center gap-10 animate-in fade-in duration-700">

                    {/* Subtle vignette */}
                    <div
                        className="absolute inset-0 pointer-events-none"
                        style={{ background: 'radial-gradient(ellipse 70% 70% at 50% 50%, rgba(10,5,25,0.6) 0%, rgba(0,0,0,0.92) 100%)' }}
                    />

                    <div className="relative text-center space-y-4">
                        <p className="text-[9px] font-black uppercase tracking-[0.6em] text-white/25">Interview Session</p>
                        <h2 className="text-[2.5rem] font-black tracking-tight text-white leading-none">Begin Interview</h2>
                        <p className="text-sm text-white/35 max-w-[260px] mx-auto leading-relaxed">
                            Your AI interviewer is ready. Tap to start and allow microphone access.
                        </p>
                        <p className="text-[9px] font-mono text-[#00D4AA]/50 uppercase tracking-widest">
                            Gemini 2.0 Real-time Voice
                        </p>
                    </div>

                    <button
                        onClick={handleBegin}
                        className="relative group h-24 w-24 rounded-full flex items-center justify-center transition-all duration-300 hover:scale-105 active:scale-95 outline-none"
                        style={{
                            background: 'radial-gradient(circle at 38% 32%, rgba(165,180,252,0.85) 0%, rgba(99,102,241,0.75) 30%, rgba(49,46,129,0.95) 65%, #000510 100%)',
                            boxShadow: '0 0 60px rgba(99,102,241,0.35)',
                            animation: 'blob-morph 7s ease-in-out infinite',
                        }}
                    >
                        <div className="absolute inset-0 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                             style={{ background: 'radial-gradient(circle at 38% 32%, rgba(255,255,255,0.12) 0%, transparent 55%)', borderRadius: 'inherit' }} />
                        {/* Ping ring */}
                        <div className="absolute inset-0 rounded-full opacity-20"
                             style={{ border: '1px solid rgba(165,180,252,0.5)', animation: 'ring-expand 2s cubic-bezier(0,0,0.2,1) infinite' }} />
                        <svg className="relative h-9 w-9 text-white ml-1.5" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M8 5v14l11-7z" />
                        </svg>
                    </button>

                    <p className="relative text-[9px] font-mono text-white/20 uppercase tracking-[0.3em]">Tap to activate voice engine</p>
                </div>
            )}

            {/* ══════════════════════════════════════════
                ENDING OVERLAY
            ══════════════════════════════════════════ */}
            {isEnding && (
                <div className="absolute inset-0 z-[100] bg-black/90 backdrop-blur-xl flex flex-col items-center justify-center gap-6 animate-in fade-in duration-500">
                    <div className="flex gap-1.5">
                        <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
                        <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
                        <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce" />
                    </div>
                    <p className="text-sm font-bold uppercase tracking-[0.4em] text-white/40">Generating Evaluation</p>
                    <p className="text-xs text-white/20">Analyzing your session transcript...</p>
                </div>
            )}

            {/* ══════════════════════════════════════════
                ERROR OVERLAY
            ══════════════════════════════════════════ */}
            {error && (
                <div className="absolute inset-0 z-[100] bg-black/95 backdrop-blur-2xl flex items-center justify-center p-8">
                    <Card className="max-w-md w-full border border-white/8 shadow-2xl bg-black/60 overflow-hidden rounded-[2rem]">
                        <CardHeader className="space-y-6 pt-12">
                            <div className="h-16 w-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto ring-1 ring-destructive/20 animate-pulse">
                                <InfoIcon className="h-8 w-8 text-destructive" />
                            </div>
                            <div className="text-center space-y-2">
                                <CardTitle className="text-2xl font-black uppercase tracking-tight text-white">
                                    Connection Failed
                                </CardTitle>
                                <CardDescription className="text-sm text-white/40 px-4 leading-relaxed">{error}</CardDescription>
                            </div>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-3 py-10 px-10">
                            <Button
                                size="lg"
                                className="w-full h-14 rounded-2xl text-sm font-black uppercase tracking-widest bg-white text-black hover:bg-white/90"
                                onClick={() => startInterview()}
                            >
                                Reconnect
                            </Button>
                            <Button
                                size="lg"
                                variant="ghost"
                                className="w-full h-12 rounded-2xl text-sm font-bold text-white/40"
                                onClick={() => router.back()}
                            >
                                Exit
                            </Button>
                        </CardContent>
                    </Card>
                </div>
            )}
        </div>
    );
}
