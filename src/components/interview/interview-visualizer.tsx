"use client";

import React from "react";
import { cn } from "@/lib/utils";

// ─── AI Interaction State (Phase 9) ──────────────────────────────────────────
// Extends the basic InterviewState with fine-grained AI cognitive states
// so the orb accurately reflects what the backend is doing.

export type AiInteractionState =
    | 'idle'
    | 'listening'
    | 'recording'
    | 'processing'   // STT + initial pipeline
    | 'analyzing'    // Skill engines: answer evaluation, signal detection, coverage
    | 'thinking'     // LLM generating the next question
    | 'ai-speaking'  // TTS playing back
    | 'connecting'
    | 'error';

interface InterviewVisualizerProps {
    state: string;
    volume: number;
    isPaused?: boolean;
    isMuted?: boolean;
    aiInteractionState?: AiInteractionState;  // enriched state from backend events
}

export function InterviewVisualizer({
    state,
    volume,
    isPaused,
    isMuted,
    aiInteractionState,
}: InterviewVisualizerProps) {
    const [mounted, setMounted] = React.useState(false);
    React.useEffect(() => { setMounted(true); }, []);

    // Prefer enriched cognitive state when available
    const effectiveState = aiInteractionState ?? (state as AiInteractionState);

    const isRecording  = effectiveState === 'recording' || (effectiveState === 'listening' && !isMuted);
    const isAiSpeaking = effectiveState === 'ai-speaking';
    const isAnalyzing  = effectiveState === 'analyzing';
    const isThinking   = effectiveState === 'thinking';
    // 'processing', 'analyzing', 'thinking', 'connecting' all share the "thinking" visual
    const isProcessing = effectiveState === 'processing' || effectiveState === 'connecting' || isAnalyzing || isThinking;
    const isActive     = isRecording || isAiSpeaking || isProcessing;

    const glowOpacity = isActive ? Math.min(0.5, 0.2 + volume * 0.4) : 0.05;
    const glowSpread  = isActive ? Math.round(60 + volume * 80) : 20;
    const orbScale    = isActive ? 1 + volume * 0.05 : 1;

    // Color scheme per state:
    //   Listening/Recording → indigo/blue
    //   Analyzing → teal (#00D4AA family)
    //   Thinking → amber
    //   Speaking → violet/purple
    const getGlowColor = () => {
        if (isAiSpeaking)   return `rgba(168,85,247,${glowOpacity})`;   // purple
        if (isThinking)     return `rgba(251,191,36,${glowOpacity})`;   // amber
        if (isAnalyzing)    return `rgba(0,212,170,${glowOpacity})`;    // teal
        return `rgba(99,102,241,${glowOpacity})`;                        // indigo (recording/listening)
    };

    const getRingColor = () => {
        if (isAiSpeaking)  return 'rgba(168,85,247,0.25)';
        if (isThinking)    return 'rgba(251,191,36,0.25)';
        if (isAnalyzing)   return 'rgba(0,212,170,0.25)';
        return 'rgba(99,102,241,0.25)';
    };

    const getOrbGradient = () => {
        if (isAiSpeaking) return 'radial-gradient(circle at 38% 32%, rgba(216,180,254,0.85) 0%, rgba(168,85,247,0.75) 28%, rgba(88,28,135,0.95) 62%, #050005 100%)';
        if (isThinking)   return 'radial-gradient(circle at 38% 32%, rgba(254,240,138,0.7) 0%, rgba(251,191,36,0.6) 28%, rgba(120,53,15,0.9) 62%, #050200 100%)';
        if (isAnalyzing)  return 'radial-gradient(circle at 38% 32%, rgba(110,231,183,0.7) 0%, rgba(0,212,170,0.6) 28%, rgba(4,120,87,0.9) 62%, #000503 100%)';
        if (isRecording)  return 'radial-gradient(circle at 38% 32%, rgba(165,180,252,0.85) 0%, rgba(99,102,241,0.75) 28%, rgba(49,46,129,0.95) 62%, #000510 100%)';
        if (isProcessing) return 'radial-gradient(circle at 38% 32%, rgba(148,163,184,0.5) 0%, rgba(71,85,105,0.6) 40%, #050505 100%)';
        return 'radial-gradient(circle at 38% 32%, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.03) 45%, #020202 100%)';
    };

    const getBoxShadow = () => {
        const base = `0 0 ${glowSpread}px`;
        const inset = 'inset 0 0 50px';
        if (isAiSpeaking) return `${base} rgba(168,85,247,${glowOpacity + 0.1}), ${inset} rgba(216,180,254,0.08)`;
        if (isThinking)   return `${base} rgba(251,191,36,${glowOpacity + 0.1}), ${inset} rgba(254,240,138,0.06)`;
        if (isAnalyzing)  return `${base} rgba(0,212,170,${glowOpacity + 0.1}), ${inset} rgba(110,231,183,0.06)`;
        if (isRecording)  return `${base} rgba(99,102,241,${glowOpacity + 0.1}), ${inset} rgba(165,180,252,0.08)`;
        return '0 0 30px rgba(0,0,0,0.8)';
    };

    const getInnerSwirl = () => {
        if (isAiSpeaking) return 'conic-gradient(from 180deg at 50% 50%, transparent 0deg, rgba(216,180,254,0.15) 90deg, transparent 180deg, rgba(168,85,247,0.1) 270deg, transparent 360deg)';
        if (isThinking)   return 'conic-gradient(from 180deg at 50% 50%, transparent 0deg, rgba(254,240,138,0.12) 90deg, transparent 180deg, rgba(251,191,36,0.08) 270deg, transparent 360deg)';
        if (isAnalyzing)  return 'conic-gradient(from 180deg at 50% 50%, transparent 0deg, rgba(110,231,183,0.12) 90deg, transparent 180deg, rgba(0,212,170,0.08) 270deg, transparent 360deg)';
        if (isRecording)  return 'conic-gradient(from 180deg at 50% 50%, transparent 0deg, rgba(165,180,252,0.15) 90deg, transparent 180deg, rgba(99,102,241,0.1) 270deg, transparent 360deg)';
        return 'none';
    };

    const getOrbAnimation = () => {
        if (isThinking || isAnalyzing) return 'blob-morph-slow 2s ease-in-out infinite'; // fast pulse = thinking hard
        if (isProcessing)              return 'blob-morph-slow 3s ease-in-out infinite';
        if (isActive)                  return 'blob-morph 7s ease-in-out infinite';
        return 'blob-morph-slow 12s ease-in-out infinite';
    };

    const getInnerRingBorder = () => {
        if (isAiSpeaking) return '1px solid rgba(168,85,247,0.3)';
        if (isThinking)   return '1px solid rgba(251,191,36,0.3)';
        if (isAnalyzing)  return '1px solid rgba(0,212,170,0.3)';
        if (isRecording)  return '1px solid rgba(99,102,241,0.3)';
        return '1px solid rgba(255,255,255,0.06)';
    };

    if (!mounted) return null;

    return (
        <div
            className="relative flex items-center justify-center"
            style={{ width: 280, height: 280, animation: 'float-subtle 6s ease-in-out infinite' }}
        >
            {/* Ambient outer glow */}
            <div
                className="absolute inset-0 rounded-full transition-all duration-500"
                style={{
                    background: `radial-gradient(circle, ${getGlowColor()} 0%, transparent 70%)`,
                    filter: `blur(${glowSpread / 3}px)`,
                    transform: `scale(${1 + volume * 0.25})`,
                    opacity: isActive ? 1 : 0,
                    transition: 'opacity 1s ease, transform 0.2s ease',
                }}
            />

            {/* Concentric pulse rings — color matches state */}
            {isActive && [0, 1, 2].map((i) => (
                <div
                    key={i}
                    className="absolute rounded-full pointer-events-none"
                    style={{
                        width: 230 + i * 20,
                        height: 230 + i * 20,
                        border: `1px solid ${getRingColor()}`,
                        animation: `ring-expand ${1.8 + i * 0.7}s cubic-bezier(0,0,0.2,1) infinite`,
                        animationDelay: `${i * 0.55}s`,
                    }}
                />
            ))}

            {/* Secondary inner ring */}
            <div
                className="absolute rounded-full pointer-events-none transition-all duration-700"
                style={{
                    width: 216,
                    height: 216,
                    border: getInnerRingBorder(),
                }}
            />

            {/* The Orb */}
            <div
                className={cn(
                    "relative z-10 flex items-center justify-center transition-all duration-300",
                    isPaused && "opacity-40"
                )}
                style={{
                    width: 200,
                    height: 200,
                    background: getOrbGradient(),
                    boxShadow: getBoxShadow(),
                    transform: `scale(${orbScale})`,
                    animation: getOrbAnimation(),
                    transition: 'background 0.9s ease, box-shadow 0.4s ease, transform 0.15s ease',
                }}
            >
                {/* Glass sheen highlight */}
                <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                        background: 'radial-gradient(circle at 28% 22%, rgba(255,255,255,0.18) 0%, transparent 52%)',
                        borderRadius: 'inherit',
                    }}
                />

                {/* Inner swirl — tinted per state */}
                <div
                    className="absolute inset-0 pointer-events-none opacity-40"
                    style={{
                        background: getInnerSwirl(),
                        borderRadius: 'inherit',
                        animation: isActive ? 'blob-morph 14s ease-in-out infinite reverse' : 'none',
                    }}
                />

                {/* Analyzing: scanning particles */}
                {isAnalyzing && (
                    <div
                        className="absolute inset-0 rounded-full pointer-events-none"
                        style={{
                            background: 'conic-gradient(from 0deg at 50% 50%, transparent 0deg, rgba(0,212,170,0.25) 30deg, transparent 60deg)',
                            animation: 'blob-morph-slow 1.2s linear infinite',
                            borderRadius: 'inherit',
                        }}
                    />
                )}

                {/* Thinking: amber inner pulse dot */}
                {isThinking && (
                    <div
                        className="absolute w-3 h-3 rounded-full bg-amber-400/80"
                        style={{ animation: 'ring-expand 1s ease-in-out infinite', boxShadow: '0 0 12px rgba(251,191,36,0.8)' }}
                    />
                )}
            </div>
        </div>
    );
}
