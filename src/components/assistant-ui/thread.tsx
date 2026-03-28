"use client";

import {
  ArrowUpIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  LoaderIcon,
  PencilIcon,
  RefreshCwIcon,
  SquareIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
} from "lucide-react";
import {
  ActionBarPrimitive,
  AuiIf,
  BranchPickerPrimitive,
  ComposerPrimitive,
  ErrorPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useThreadRuntime,
} from "@assistant-ui/react";

import "@assistant-ui/react-markdown/styles/dot.css";

import { Button } from "@/components/ui/button";
import { TooltipIconButton } from "@/components/assistant-ui/tooltip-icon-button";
import { MarkdownText } from "@/components/assistant-ui/markdown-text";
import { ToolFallback } from "@/components/assistant-ui/tool-fallback";
import { cn } from "@/lib/utils";
import type { FC } from "react";

// ── Suggestion data ───────────────────────────────────────────────────────────

const SUGGESTIONS: { title: string; description: string; prompt: string }[] = [
  {
    title: "Practice the STAR method",
    description: "for a recent challenge you overcame",
    prompt: "Help me practice the STAR method for a recent challenge I overcame",
  },
  {
    title: "How should I answer",
    description: "'Tell me about yourself'?",
    prompt: "How should I answer 'Tell me about yourself' in an interview?",
  },
  {
    title: "What questions should I ask",
    description: "the interviewer at the end?",
    prompt: "What are the best questions to ask the interviewer at the end?",
  },
  {
    title: "Help me explain a gap",
    description: "in my employment history",
    prompt: "Help me explain a gap in my employment history confidently",
  },
];

// ── Root ──────────────────────────────────────────────────────────────────────

export const Thread: FC = () => (
  <ThreadPrimitive.Root
    className="font-sans flex h-full flex-col bg-background text-sm"
    style={{
      ["--thread-max-width" as string]: "48rem",
      ["--accent-color" as string]: "hsl(var(--foreground))",
      ["--accent-foreground" as string]: "hsl(var(--background))",
    }}
  >
    <ThreadPrimitive.Viewport
      turnAnchor="top"
      className="relative flex flex-1 flex-col overflow-x-auto overflow-y-scroll scroll-smooth px-4 pt-4"
    >
      <AuiIf condition={(s) => s.thread.isEmpty}>
        <ThreadWelcome />
      </AuiIf>

      <ThreadPrimitive.Messages
        components={{ UserMessage, EditComposer, AssistantMessage }}
      />

      <ThreadPrimitive.ViewportFooter className="sticky bottom-0 mx-auto mt-auto flex w-full max-w-[var(--thread-max-width)] flex-col gap-4 overflow-visible rounded-t-3xl bg-background pb-5 pt-1">
        <Composer />
      </ThreadPrimitive.ViewportFooter>
    </ThreadPrimitive.Viewport>
  </ThreadPrimitive.Root>
);

// ── Welcome screen ────────────────────────────────────────────────────────────

const ThreadWelcome: FC = () => (
  <div className="mx-auto flex w-full max-w-[var(--thread-max-width)] grow flex-col py-8">
    <div className="flex grow flex-col justify-center pb-6">
      <h1 className="animate-in fade-in slide-in-from-bottom-1 fill-mode-both text-2xl font-semibold text-foreground duration-200">
        Hello there!
      </h1>
      <p className="animate-in fade-in slide-in-from-bottom-1 fill-mode-both mt-1 text-base text-muted-foreground delay-75 duration-200">
        How can I help you today?
      </p>
    </div>
    <div className="grid grid-cols-2 gap-2 pb-2">
      {SUGGESTIONS.map((s) => (
        <SuggestionChip key={s.prompt} {...s} />
      ))}
    </div>
  </div>
);

const SuggestionChip: FC<{ title: string; description: string; prompt: string }> = ({
  title,
  description,
  prompt,
}) => {
  const runtime = useThreadRuntime();
  return (
    <button
      onClick={() =>
        runtime.append({ role: "user", content: [{ type: "text", text: prompt }] })
      }
      className="flex w-full flex-col rounded-2xl border border-border bg-background px-4 py-3 text-left text-sm transition-colors hover:bg-muted"
    >
      <span className="font-medium text-foreground">{title}</span>
      <span className="mt-0.5 text-xs text-muted-foreground">{description}</span>
    </button>
  );
};

// ── Composer ──────────────────────────────────────────────────────────────────

const Composer: FC = () => (
  <ComposerPrimitive.Root className="relative flex w-full flex-col">
    <ComposerPrimitive.AttachmentDropzone className="flex w-full flex-col rounded-3xl border border-input bg-background px-1 pt-2 outline-none transition-shadow focus-within:border-ring/60 focus-within:ring-2 focus-within:ring-ring/20 data-[dragging=true]:border-ring data-[dragging=true]:border-dashed data-[dragging=true]:bg-accent/50">
      <ComposerPrimitive.Input
        placeholder="Send a message..."
        className="mb-1 max-h-32 min-h-14 w-full resize-none bg-transparent px-4 pt-2 pb-3 text-sm outline-none placeholder:text-muted-foreground/80 focus-visible:ring-0"
        rows={1}
        autoFocus
        aria-label="Message input"
      />
      <div className="relative mx-2 mb-2 flex items-center justify-end">
        <AuiIf condition={(s) => !s.thread.isRunning}>
          <ComposerPrimitive.Send asChild>
            <button
              type="submit"
              aria-label="Send message"
              className="flex size-8 items-center justify-center rounded-full transition-opacity hover:opacity-80 disabled:opacity-40"
              style={{ backgroundColor: "var(--accent-color)", color: "var(--accent-foreground)" }}
            >
              <ArrowUpIcon className="size-4" />
            </button>
          </ComposerPrimitive.Send>
        </AuiIf>
        <AuiIf condition={(s) => s.thread.isRunning}>
          <ComposerPrimitive.Cancel asChild>
            <button
              type="button"
              aria-label="Stop generating"
              className="flex size-8 items-center justify-center rounded-full transition-opacity hover:opacity-80"
              style={{ backgroundColor: "var(--accent-color)", color: "var(--accent-foreground)" }}
            >
              <SquareIcon className="size-3 fill-current" />
            </button>
          </ComposerPrimitive.Cancel>
        </AuiIf>
      </div>
    </ComposerPrimitive.AttachmentDropzone>
  </ComposerPrimitive.Root>
);

// ── User message ──────────────────────────────────────────────────────────────

const UserMessage: FC = () => (
  <MessagePrimitive.Root
    className="mx-auto grid w-full max-w-[var(--thread-max-width)] animate-in auto-rows-auto grid-cols-[minmax(72px,1fr)_auto] content-start gap-y-2 px-2 py-4 fade-in slide-in-from-bottom-1 duration-150"
    data-role="user"
  >
    <div className="relative col-start-2 min-w-0">
      <div className="wrap-break-word rounded-3xl bg-muted px-4 py-2.5 text-sm text-foreground empty:hidden">
        <MessagePrimitive.Parts />
      </div>
      <div className="absolute top-1/2 left-0 -translate-x-full -translate-y-1/2 pr-2">
        <UserActionBar />
      </div>
    </div>
    <BranchPicker className="col-span-full col-start-1 row-start-3 -mr-1 justify-end" />
  </MessagePrimitive.Root>
);

const UserActionBar: FC = () => (
  <ActionBarPrimitive.Root hideWhenRunning autohide="not-last" className="flex flex-col items-end">
    <ActionBarPrimitive.Edit asChild>
      <TooltipIconButton tooltip="Edit" className="p-4">
        <PencilIcon />
      </TooltipIconButton>
    </ActionBarPrimitive.Edit>
  </ActionBarPrimitive.Root>
);

// ── Assistant message ─────────────────────────────────────────────────────────

const AssistantMessage: FC = () => (
  <MessagePrimitive.Root
    className="relative mx-auto w-full max-w-[var(--thread-max-width)] animate-in py-4 fade-in slide-in-from-bottom-1 duration-150"
    data-role="assistant"
  >
    <div className="wrap-break-word px-2 leading-relaxed text-foreground">
      <MessagePrimitive.Parts>
        {({ part }) => {
          if (part.type === "text") return <MarkdownText />;
          if (part.type === "tool-call") return part.toolUI ?? <ToolFallback {...part} />;
          return null;
        }}
      </MessagePrimitive.Parts>
      <MessagePrimitive.Error>
        <ErrorPrimitive.Root className="mt-2 rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-destructive dark:bg-destructive/5 dark:text-red-200">
          <ErrorPrimitive.Message className="line-clamp-2" />
        </ErrorPrimitive.Root>
      </MessagePrimitive.Error>
      <AuiIf condition={(s) => s.thread.isRunning && s.message.content.length === 0}>
        <div className="flex items-center gap-2 py-1 text-muted-foreground">
          <LoaderIcon className="size-4 animate-spin" />
          <span className="text-sm">Thinking…</span>
        </div>
      </AuiIf>
    </div>

    <div className="mt-1 ml-2 flex min-h-6 items-center">
      <BranchPicker />
      <AssistantActionBar />
    </div>
  </MessagePrimitive.Root>
);

const AssistantActionBar: FC = () => (
  <ActionBarPrimitive.Root
    hideWhenRunning
    autohide="not-last"
    className="-ml-1 flex gap-1 text-muted-foreground"
  >
    <ActionBarPrimitive.Copy asChild>
      <TooltipIconButton tooltip="Copy">
        <AuiIf condition={(s) => s.message.isCopied}>
          <CheckIcon />
        </AuiIf>
        <AuiIf condition={(s) => !s.message.isCopied}>
          <CopyIcon />
        </AuiIf>
      </TooltipIconButton>
    </ActionBarPrimitive.Copy>
    <ActionBarPrimitive.ExportMarkdown asChild>
      <TooltipIconButton tooltip="Export as Markdown">
        <DownloadIcon />
      </TooltipIconButton>
    </ActionBarPrimitive.ExportMarkdown>
    <ActionBarPrimitive.Reload asChild>
      <TooltipIconButton tooltip="Regenerate">
        <RefreshCwIcon />
      </TooltipIconButton>
    </ActionBarPrimitive.Reload>
    <ActionBarPrimitive.FeedbackPositive asChild>
      <TooltipIconButton tooltip="Good response">
        <ThumbsUpIcon />
      </TooltipIconButton>
    </ActionBarPrimitive.FeedbackPositive>
    <ActionBarPrimitive.FeedbackNegative asChild>
      <TooltipIconButton tooltip="Bad response">
        <ThumbsDownIcon />
      </TooltipIconButton>
    </ActionBarPrimitive.FeedbackNegative>
  </ActionBarPrimitive.Root>
);

// ── Edit composer ─────────────────────────────────────────────────────────────

const EditComposer: FC = () => (
  <MessagePrimitive.Root className="mx-auto flex w-full max-w-[var(--thread-max-width)] flex-col px-2 py-3">
    <ComposerPrimitive.Root className="ml-auto flex w-full max-w-[85%] flex-col rounded-3xl bg-muted">
      <ComposerPrimitive.Input
        className="min-h-14 w-full resize-none bg-transparent p-4 text-sm text-foreground outline-none"
        autoFocus
      />
      <div className="mx-3 mb-3 flex items-center gap-2 self-end">
        <ComposerPrimitive.Cancel asChild>
          <Button variant="ghost" size="sm">Cancel</Button>
        </ComposerPrimitive.Cancel>
        <ComposerPrimitive.Send asChild>
          <Button size="sm">Update</Button>
        </ComposerPrimitive.Send>
      </div>
    </ComposerPrimitive.Root>
  </MessagePrimitive.Root>
);

// ── Branch picker ─────────────────────────────────────────────────────────────

const BranchPicker: FC<BranchPickerPrimitive.Root.Props> = ({ className, ...rest }) => (
  <BranchPickerPrimitive.Root
    hideWhenSingleBranch
    className={cn("mr-2 -ml-2 inline-flex items-center text-muted-foreground text-xs", className)}
    {...rest}
  >
    <BranchPickerPrimitive.Previous asChild>
      <TooltipIconButton tooltip="Previous" className="size-6">
        <span className="text-xs">‹</span>
      </TooltipIconButton>
    </BranchPickerPrimitive.Previous>
    <span className="tabular-nums font-medium px-1">
      <BranchPickerPrimitive.Number /> / <BranchPickerPrimitive.Count />
    </span>
    <BranchPickerPrimitive.Next asChild>
      <TooltipIconButton tooltip="Next" className="size-6">
        <span className="text-xs">›</span>
      </TooltipIconButton>
    </BranchPickerPrimitive.Next>
  </BranchPickerPrimitive.Root>
);
