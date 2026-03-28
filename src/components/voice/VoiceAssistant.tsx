"use client";

import React, { useState, useEffect } from "react";
import { Mic, MicOff, PhoneOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface VoiceAssistantProps {
  /** Firebase Auth ID token — required for production sessions */
  token?: string;
  /** Session ID to correlate transcript store entries */
  sessionId?: string;
  /** Interview blueprint (role, resume, JD, etc.) */
  blueprint?: Record<string, unknown>;
  /** Override WebSocket server URL (defaults to NEXT_PUBLIC_WS_URL) */
  wsUrl?: string;
}

import { usePathname } from "next/navigation";

export function VoiceAssistant({
  token,
  sessionId,
  blueprint,
  wsUrl,
}: VoiceAssistantProps) {
  const pathname = usePathname();
  const [isRunning, setIsRunning] = useState(false);
  const [status, setStatus] = useState("Ready");
  const [mode, setMode] = useState("interview");
  const [badgeClass, setBadgeClass] = useState("bg-muted");
  const [voiceApi, setVoiceApi] = useState<any>(null);

  useEffect(() => {
    import("@/lib/voice-core/voice").then((mod) => {
      setVoiceApi(mod);
    });
  }, []);

  // Hide on interview session pages — AFTER all hooks
  if (pathname?.includes("/interview/")) return null;

  const handleToggle = async () => {
    if (!voiceApi) return;

    if (!isRunning) {
      try {
        setIsRunning(true);
        setStatus("Connecting...");

        const serverUrl =
          wsUrl ||
          process.env.NEXT_PUBLIC_WS_URL ||
          `ws://${window.location.hostname}:3101`;

        const authConfig = {
          token: token || "mock_dev_token_12345",
          sessionId: sessionId || `session_${Date.now()}`,
          blueprint: blueprint || null,
          traceId: `trace_${Date.now()}`,
        };

        await voiceApi.startVoiceSession(serverUrl, mode, authConfig);
        setStatus(mode.charAt(0).toUpperCase() + mode.slice(1));
        setBadgeClass("bg-green-500");
      } catch (err) {
        console.error("Voice start error:", err);
        setIsRunning(false);
        setStatus("Error");
        setBadgeClass("bg-red-500");
      }
    } else {
      voiceApi.stopVoiceSession();
      setIsRunning(false);
      setStatus("Ready");
      setBadgeClass("bg-muted");
    }
  };

  return (
    <Card className="fixed bottom-6 right-6 p-4 w-72 shadow-2xl border-primary/20 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 z-50">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${isRunning ? "animate-pulse " + badgeClass : "bg-muted"}`} />
            <span className="text-sm font-medium">{status}</span>
          </div>
          <Badge variant="outline" className="text-[10px] uppercase tracking-wider">voice-core</Badge>
        </div>

        {!isRunning && (
          <div className="flex gap-1 bg-muted p-1 rounded-md">
            {["interview", "critique", "brainstorming"].map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`flex-1 text-[10px] py-1 rounded-sm capitalize transition-all ${mode === m ? "bg-background shadow-sm text-primary font-bold" : "text-muted-foreground hover:text-foreground"}`}
              >
                {m}
              </button>
            ))}
          </div>
        )}

        <div className="flex justify-center py-4">
          <div className={`relative flex items-center justify-center w-20 h-20 rounded-full border-2 transition-all duration-300 ${isRunning ? "border-primary scale-110 shadow-[0_0_20px_rgba(var(--primary),0.3)]" : "border-muted"}`}>
            {isRunning ? <Mic className="w-8 h-8 text-primary animate-bounce" /> : <MicOff className="w-8 h-8 text-muted-foreground" />}
          </div>
        </div>

        <Button
          variant={isRunning ? "destructive" : "default"}
          className="w-full rounded-full gap-2"
          onClick={handleToggle}
        >
          {isRunning ? (
            <>
              <PhoneOff className="w-4 h-4" />
              Stop Session
            </>
          ) : (
            <>
              <Mic className="w-4 h-4" />
              Start Voice
            </>
          )}
        </Button>

        <p className="text-[10px] text-center text-muted-foreground">
          Powered by Gemini Live Native Audio
        </p>
      </div>
    </Card>
  );
}
