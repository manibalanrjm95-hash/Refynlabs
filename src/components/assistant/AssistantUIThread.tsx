"use client";

import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import { AssistantRuntimeProvider } from "@assistant-ui/react";
import { AssistantChatTransport, useAISDKRuntime } from "@assistant-ui/react-ai-sdk";
import { lastAssistantMessageIsCompleteWithToolCalls } from "ai";
import { useChat, type UIMessage } from "@ai-sdk/react";
import { Thread } from "@/components/assistant-ui/thread";

export type AssistantUIThreadHandle = {
  sendText: (text: string) => void;
};

function AssistantUIThreadImpl(
  {
    threadId,
    initialMessages,
    onMessagesChange,
  }: {
    threadId: string;
    initialMessages?: UIMessage[];
    onMessagesChange?: (messages: UIMessage[]) => void;
  },
  ref: React.Ref<AssistantUIThreadHandle>,
) {
  const onMessagesChangeRef = useRef(onMessagesChange);
  useEffect(() => { onMessagesChangeRef.current = onMessagesChange; }, [onMessagesChange]);

  const transport = useMemo(() => new AssistantChatTransport({ api: "/api/chat" }), []);

  const chat = useChat({
    id: threadId,
    messages: initialMessages ?? [],
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    transport,
  });

  const runtime = useAISDKRuntime(chat);

  useEffect(() => { transport.setRuntime(runtime); }, [runtime, transport]);
  useEffect(() => { onMessagesChangeRef.current?.(chat.messages); }, [chat.messages]);

  useImperativeHandle(ref, () => ({
    sendText: (text: string) => {
      const v = text.trim();
      if (v) chat.sendMessage({ text: v });
    },
  }), [chat]);

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <Thread />
    </AssistantRuntimeProvider>
  );
}

export const AssistantUIThread = forwardRef(AssistantUIThreadImpl);
