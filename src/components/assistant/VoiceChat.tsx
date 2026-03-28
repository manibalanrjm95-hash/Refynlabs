"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { PhoneOff } from "lucide-react";
import { cn } from "@/lib/utils";

// ── Types ──────────────────────────────────────────────────────────────────────

type Phase = "connecting" | "listening" | "speaking" | "error";

type TranscriptEntry = { role: "user" | "ai"; text: string };

interface VoiceChatProps {
  onClose: () => void;
}

// ── Orb style per phase ───────────────────────────────────────────────────────

const ORB_STYLES: Record<Phase, { animation: string; shadow: string; opacity: number }> = {
  connecting: {
    animation: "voice-connect 2.5s ease-in-out infinite",
    shadow: "0 0 24px 8px rgba(123,97,255,0.15)",
    opacity: 0.7,
  },
  listening: {
    animation: "voice-listen 2s ease-in-out infinite",
    shadow: "0 0 36px 12px rgba(123,97,255,0.22), 0 0 70px 20px rgba(0,212,170,0.08)",
    opacity: 1,
  },
  speaking: {
    animation: "voice-speak 1s ease-in-out infinite",
    shadow: "0 0 60px 24px rgba(123,97,255,0.3), 0 0 120px 40px rgba(0,212,170,0.12)",
    opacity: 1,
  },
  error: {
    animation: "voice-idle 4s ease-in-out infinite",
    shadow: "0 0 24px 8px rgba(255,77,106,0.2)",
    opacity: 0.6,
  },
};

const STATUS_LABEL: Record<Phase, string> = {
  connecting: "Connecting…",
  listening:  "Listening",
  speaking:   "Speaking",
  error:      "Connection failed",
};

// ── Component ─────────────────────────────────────────────────────────────────

export function VoiceChat({ onClose }: VoiceChatProps) {
  const [phase, setPhase] = useState<Phase>("connecting");
  const [errorMsg, setErrorMsg] = useState("");
  const [micScale, setMicScale] = useState(1);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);

  const voiceApiRef = useRef<any>(null);
  const phaseRef = useRef<Phase>("connecting");
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  // Keep phaseRef in sync for callbacks
  useEffect(() => { phaseRef.current = phase; }, [phase]);

  // Auto-scroll transcript to bottom
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

  useEffect(() => {
    let active = true;

    const run = async () => {
      try {
        const api = await import("@/lib/voice-core/voice");
        voiceApiRef.current = api;

        // WS message handler
        const onMsg = (msg: any) => {
          if (!active) return;

          if (msg.setupComplete != null) {
            setPhase("listening");
          }

          const parts = msg?.serverContent?.modelTurn?.parts;
          if (parts?.some((p: any) => p?.inlineData?.data)) {
            setPhase("speaking");
          }

          if (msg?.serverContent?.turnComplete) {
            setPhase("listening");
          }

          if (msg?.serverContent?.interrupted) {
            setPhase("listening");
          }

          // User speech transcript
          if (msg.type === "transcript_final" && msg.text) {
            setTranscript((prev) => [...prev, { role: "user", text: msg.text }]);
          }

          // AI response transcript — outputAudioTranscription (streaming, preferred)
          if (msg.type === "ai_transcript" && msg.text) {
            setTranscript((prev) => {
              // Replace last AI entry if it's from the same turn (streaming update)
              const last = prev[prev.length - 1];
              if (last?.role === "ai") return [...prev.slice(0, -1), { role: "ai", text: msg.text }];
              return [...prev, { role: "ai", text: msg.text }];
            });
          }

          if (msg.type === "error") {
            setPhase("error");
            setErrorMsg(msg.message || "Connection error");
          }
        };

        // Mic level handler — smooth the value and drive orb scale
        let smoothedRms = 0;
        const onLevel = (rms: number) => {
          if (!active) return;
          smoothedRms = smoothedRms * 0.7 + rms * 0.3;
          if (phaseRef.current === "listening") {
            const scale = 1 + Math.min(smoothedRms * 8, 0.18);
            setMicScale(scale);
          }
        };

        api.onVoiceResponse(onMsg);
        api.onMicLevel(onLevel);

        const serverUrl =
          process.env.NEXT_PUBLIC_WS_URL ||
          `ws://${window.location.hostname}:3101`;

        await api.startVoiceSession(serverUrl, "assistant", {
          token: "mock_dev_token_12345",
          sessionId: `voice_${Date.now()}`,
          blueprint: null,
          traceId: `trace_${Date.now()}`,
        });

        return () => {
          api.offVoiceResponse(onMsg);
          api.offMicLevel(onLevel);
        };
      } catch (err: any) {
        if (!active) return;
        setPhase("error");
        setErrorMsg(err?.message || "Failed to start voice");
        return () => {};
      }
    };

    let cleanup: (() => void) | undefined;
    run().then((fn) => { cleanup = fn; });

    return () => {
      active = false;
      cleanup?.();
      voiceApiRef.current?.stopVoiceSession?.();
    };
  }, []);

  const handleEnd = useCallback(() => {
    voiceApiRef.current?.stopVoiceSession?.();
    onClose();
  }, [onClose]);

  const orb = ORB_STYLES[phase];

  const orbTransform =
    phase === "listening"
      ? `scale(${micScale})`
      : undefined;

  const statusDotColor =
    phase === "speaking"  ? "#00D4AA" :
    phase === "listening" ? "#7B61FF" :
    phase === "error"     ? "#FF4D6A" :
    "rgba(0,0,0,0.15)";

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-background">

      {/* Subtle ambient glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 60% 40% at 50% 60%, rgba(123,97,255,0.04) 0%, transparent 70%)",
        }}
      />

      {/* Header */}
      <div className="relative z-10 flex h-12 w-full items-center justify-between px-4 shrink-0 border-b border-border/40">
        <div className="flex items-center gap-2">
          <span
            className="size-2 rounded-full transition-colors duration-300"
            style={{ background: statusDotColor }}
          />
          <span className="text-xs font-medium text-muted-foreground tracking-wide uppercase">
            Refyn Voice
          </span>
        </div>
        <span className="text-[11px] text-muted-foreground/60">
          Gemini 2.5 Flash · Native Audio
        </span>
      </div>

      {/* Transcript scroll area */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 py-3 min-h-0">
        {transcript.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <p className="text-sm text-muted-foreground/50">
              {phase === "connecting" ? "Connecting…" : "Start speaking to begin"}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {transcript.map((entry, i) => (
              <div
                key={i}
                className={cn(
                  "flex",
                  entry.role === "user" ? "justify-end" : "justify-start",
                )}
              >
                <div
                  className={cn(
                    "max-w-[80%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed",
                    entry.role === "user"
                      ? "bg-muted text-foreground rounded-br-sm"
                      : "border border-border/60 bg-background text-foreground rounded-bl-sm",
                  )}
                >
                  {entry.text}
                </div>
              </div>
            ))}
            <div ref={transcriptEndRef} />
          </div>
        )}
      </div>

      {/* Orb + status bar */}
      <div className="relative z-10 flex flex-col items-center gap-4 px-4 pb-6 pt-3 shrink-0">
        {/* Expanding rings */}
        <div className="relative flex items-center justify-center">
          {phase === "speaking" && (
            <>
              <div
                className="pointer-events-none absolute rounded-full"
                style={{
                  width: 80, height: 80,
                  background: "transparent",
                  border: "1.5px solid rgba(123,97,255,0.25)",
                  animation: "voice-ring 1.8s ease-out infinite",
                }}
              />
              <div
                className="pointer-events-none absolute rounded-full"
                style={{
                  width: 80, height: 80,
                  background: "transparent",
                  border: "1.5px solid rgba(0,212,170,0.18)",
                  animation: "voice-ring 1.8s ease-out 0.6s infinite",
                }}
              />
            </>
          )}

          {phase === "listening" && (
            <div
              className="pointer-events-none absolute rounded-full"
              style={{
                width: 80, height: 80,
                background: "transparent",
                border: "1px solid rgba(123,97,255,0.18)",
                animation: "voice-ring 3s ease-out infinite",
              }}
            />
          )}

          {/* Main orb — smaller on light theme */}
          <div
            style={{
              width: 80,
              height: 80,
              borderRadius: "50%",
              background:
                "radial-gradient(circle at 35% 30%, #9B84FF 0%, #7B61FF 40%, #00D4AA 100%)",
              boxShadow: orb.shadow,
              opacity: orb.opacity,
              animation: orb.animation,
              transform: orbTransform,
              transition: "transform 80ms ease-out, box-shadow 600ms ease, opacity 400ms ease",
              willChange: "transform",
            }}
          />
        </div>

        {/* Status + end button row */}
        <div className="flex w-full items-center justify-between">
          <div className="flex flex-col gap-0.5">
            <p className="text-sm font-medium text-foreground">
              {STATUS_LABEL[phase]}
            </p>
            {phase === "error" && errorMsg && (
              <p className="text-xs text-destructive">{errorMsg}</p>
            )}
            {phase === "listening" && (
              <p className="text-[11px] text-muted-foreground">
                Speak when ready
              </p>
            )}
          </div>

          <button
            onClick={handleEnd}
            className="flex size-11 items-center justify-center rounded-full border border-destructive/30 bg-destructive/8 text-destructive transition-all hover:bg-destructive/15 hover:scale-105 active:scale-95"
            aria-label="End voice session"
          >
            <PhoneOff className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
