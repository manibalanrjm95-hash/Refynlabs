"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PanelLeftIcon, PlusIcon, MessageSquareIcon, Trash2Icon, SearchIcon, MicIcon } from "lucide-react";
import { AssistantUIThread, type AssistantUIThreadHandle } from "./AssistantUIThread";
import { VoiceChat } from "./VoiceChat";
import type { UIMessage } from "@ai-sdk/react";

type PanelMode = "chat" | "voice";

// ── Types ─────────────────────────────────────────────────────────────────────

type ChatThread = {
  id: string;
  title: string;
  createdAt: string;
  messages: UIMessage[];
};

// ── Helpers ───────────────────────────────────────────────────────────────────

const STORAGE_KEY = "refyn_chat_threads_v1";

function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try { return JSON.parse(raw) as T; } catch { return null; }
}

function newId() {
  return `t_${Math.random().toString(36).slice(2, 9)}_${Date.now()}`;
}

function makeThread(): ChatThread {
  return { id: newId(), title: "New Thread", createdAt: new Date().toISOString(), messages: [] };
}

function getFirstUserText(messages: UIMessage[]): string {
  const m = messages.find((m) => m.role === "user");
  if (!m) return "";
  const parts = (m as any).parts ?? [];
  return parts.filter((p: any) => p?.type === "text").map((p: any) => p.text).join(" ").trim();
}

function relativeDate(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 86_400_000) return "Today";
  if (diff < 172_800_000) return "Yesterday";
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// ── Sheet component ───────────────────────────────────────────────────────────

export function AssistantSheet() {
  const [open, setOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isNewChat, setIsNewChat] = useState(true);
  const [panelMode, setPanelMode] = useState<PanelMode>("chat");
  const threadRef = useRef<AssistantUIThreadHandle | null>(null);

  // ── Load from storage ──────────────────────────────────────────────────────
  useEffect(() => {
    const stored = safeParse<ChatThread[]>(localStorage.getItem(STORAGE_KEY));
    if (stored?.length) {
      setThreads(stored);
      setActiveId(stored[0].id);
    } else {
      const first = makeThread();
      setThreads([first]);
      setActiveId(first.id);
    }
  }, []);

  useEffect(() => {
    if (threads.length) localStorage.setItem(STORAGE_KEY, JSON.stringify(threads));
  }, [threads]);

  // ── Thread management ──────────────────────────────────────────────────────
  const createThread = useCallback(() => {
    const t = makeThread();
    setThreads((prev) => [t, ...prev]);
    setActiveId(t.id);
    setIsNewChat(true);
  }, []);

  const deleteThread = useCallback(
    (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      setThreads((prev) => {
        const next = prev.filter((t) => t.id !== id);
        if (id === activeId) {
          if (next.length) setActiveId(next[0].id);
          else {
            const fresh = makeThread();
            setActiveId(fresh.id);
            return [fresh];
          }
        }
        return next;
      });
    },
    [activeId],
  );

  const onMessagesChange = useCallback(
    (messages: UIMessage[]) => {
      if (!activeId) return;
      setThreads((prev) =>
        prev.map((t) => {
          if (t.id !== activeId) return t;
          const firstText = getFirstUserText(messages);
          const title = t.title === "New Thread" && firstText
            ? firstText.slice(0, 45) + (firstText.length > 45 ? "…" : "")
            : t.title;
          return { ...t, title, messages };
        }),
      );
    },
    [activeId],
  );

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeId) ?? null,
    [threads, activeId],
  );

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <>
      {/* Header trigger button — rendered separately, consumed by header.tsx */}
      <Button
        variant="ghost"
        size="icon"
        aria-label="Open assistant"
        suppressHydrationWarning
        onClick={() => setOpen(true)}
        className="size-9 text-muted-foreground hover:text-foreground"
      >
        <MessageSquareIcon className="size-5" />
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="right"
          className="p-0 gap-0 flex flex-row h-full overflow-hidden border-l border-white/[0.08] shadow-2xl [&>button]:hidden bg-black/30 backdrop-blur-3xl backdrop-saturate-150 supports-[backdrop-filter]:bg-black/20"
          style={{ width: "min(620px, 100vw)", maxWidth: "min(620px, 100vw)" }}
        >
          {/* ── Left sidebar ───────────────────────────────────────────────── */}
          <div
            className={cn(
              "flex flex-col bg-muted transition-all duration-200 overflow-hidden shrink-0",
              sidebarOpen ? "w-[200px]" : "w-0",
            )}
          >
            {sidebarOpen && (
              <>
                {/* Brand header */}
                <div className="flex h-12 items-center gap-2.5 px-4">
                  <MessageSquareIcon className="size-4 text-muted-foreground shrink-0" />
                  <span className="text-sm font-medium text-foreground">Refyn AI</span>
                </div>

                {/* ── Actions ── */}
                <div className="px-2 pt-2 pb-1">
                  <nav className="flex flex-col gap-0.5">
                    {[
                      { icon: SearchIcon, label: "Search",    onClick: undefined,                                                       isActive: false },
                      { icon: PlusIcon,   label: "New Chat",  onClick: () => { createThread(); setPanelMode("chat"); },                 isActive: panelMode === "chat" && isNewChat },
                      { icon: MicIcon,    label: "New Voice", onClick: () => { setPanelMode("voice"); setIsNewChat(false); },           isActive: panelMode === "voice" },
                    ].map(({ icon: Icon, label, onClick, isActive }) => (
                      <button
                        key={label}
                        onClick={onClick}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium outline-none transition-colors",
                          isActive
                            ? "bg-primary/10 text-primary"
                            : "text-foreground hover:bg-muted hover:text-foreground",
                        )}
                      >
                        <Icon className="size-4 shrink-0" />
                        {label}
                      </button>
                    ))}
                  </nav>
                </div>

                <div className="mx-2 my-1 border-t border-border/40" />

                {/* ── History ── */}
                <div className="px-2 pt-1 flex flex-col flex-1 min-h-0">
                  <p className="mb-1 px-2 py-1 text-[11px] font-medium text-muted-foreground">
                    History
                  </p>
                  <div className="flex-1 overflow-y-auto">
                    {threads.map((t) => {
                      const isActive = !isNewChat && t.id === activeId;
                      return (
                        <div
                          key={t.id}
                          onClick={() => { setActiveId(t.id); setIsNewChat(false); }}
                          className={cn(
                            "group flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors",
                            isActive
                              ? "bg-muted text-foreground"
                              : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                          )}
                        >
                          <span className="flex-1 truncate font-normal">{t.title}</span>
                          <button
                            onClick={(e) => deleteThread(t.id, e)}
                            className="shrink-0 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-all"
                            aria-label="Delete"
                          >
                            <Trash2Icon className="size-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* ── Right main panel ─────────────────────────────────────────── */}
          <div className="flex flex-1 flex-col min-w-0 h-full overflow-hidden bg-background">
            {/* Top bar */}
            <div className="flex h-12 items-center gap-3 px-3 shrink-0">
              {/* Sidebar toggle */}
              <Button
                variant="ghost"
                size="icon"
                className="size-8 text-muted-foreground hover:text-foreground shrink-0"
                onClick={() => setSidebarOpen((v) => !v)}
                aria-label="Toggle sidebar"
              >
                <PanelLeftIcon className="size-4" />
              </Button>

              {/* Model badge — centered */}
              <div className="flex flex-1 justify-center">
                {panelMode === "voice" ? (
                  <div className="flex items-center gap-2 rounded-lg border border-[#7B61FF]/30 bg-[#7B61FF]/10 px-3 py-1">
                    <span className="size-2 rounded-full bg-[#7B61FF] animate-pulse shrink-0" />
                    <span className="text-xs font-medium text-[#7B61FF]">Voice Mode</span>
                    <span className="text-xs text-[#7B61FF]/60">· Prep Coach</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-lg border border-border/50 bg-muted/40 px-3 py-1">
                    <span className="size-3.5 rounded-full bg-gradient-to-br from-[#7B61FF] to-[#00D4AA] shrink-0" />
                    <span className="text-xs font-medium text-foreground">Refyn Assistant</span>
                    <span className="text-xs text-muted-foreground">· Gemini 2.0 Flash</span>
                  </div>
                )}
              </div>

              {/* Close */}
              <Button
                variant="ghost"
                size="sm"
                className="shrink-0 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => setOpen(false)}
              >
                Close
              </Button>
            </div>

            {/* Panel content — chat or voice */}
            <div className="relative flex-1 min-h-0 overflow-hidden">
              {panelMode === "voice" ? (
                <div className="absolute inset-0">
                  <VoiceChat onClose={() => { setPanelMode("chat"); setIsNewChat(true); }} />
                </div>
              ) : (
                activeThread && (
                  <div className="absolute inset-0">
                    <AssistantUIThread
                      ref={threadRef as any}
                      key={activeThread.id}
                      threadId={activeThread.id}
                      initialMessages={activeThread.messages}
                      onMessagesChange={onMessagesChange}
                    />
                  </div>
                )
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
