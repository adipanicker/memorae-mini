import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { retrieveContext, type MemoryHit } from "../lib/api/ask";
import {
  GeminiAuthError,
  GeminiBusyError,
  GeminiEmptyError,
  GeminiQuotaError,
  GeminiRequestError,
  generateChatReply,
  type ChatHistoryMessage,
} from "../lib/gemini";

export type AskErrorKind =
  | "busy"
  | "quota"
  | "request"
  | "network"
  | "auth"
  | "empty";

export interface AskMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: MemoryHit[];
  error?: {
    kind: AskErrorKind;
    retryable: boolean;
  };
}

const BACKGROUND_RESET_MS = 5 * 60 * 1000;

function mapError(err: unknown): { kind: AskErrorKind; message: string } {
  if (err instanceof GeminiBusyError) {
    return { kind: "busy", message: "Gemini is busy right now" };
  }
  if (err instanceof GeminiQuotaError) {
    return { kind: "quota", message: "Limit reached, try again in a minute" };
  }
  if (err instanceof GeminiRequestError) {
    return { kind: "request", message: "Couldn't process that, try rephrasing" };
  }
  if (err instanceof GeminiAuthError) {
    return { kind: "auth", message: "AI isn't configured correctly" };
  }
  if (err instanceof GeminiEmptyError) {
    return { kind: "empty", message: "I didn't get an answer, try again" };
  }
  return { kind: "network", message: "No connection" };
}

export function useAskChat() {
  const [messages, setMessages] = useState<AskMessage[]>([]);
  const [isSending, setIsSending] = useState(false);

  const messagesRef = useRef<AskMessage[]>([]);
  const isSendingRef = useRef(false);
  const sessionEpochRef = useRef(0);
  const idCounterRef = useRef(0);
  const backgroundedAtRef = useRef<number | null>(null);

  const nextId = () => {
    idCounterRef.current += 1;
    return `msg-${sessionEpochRef.current}-${idCounterRef.current}`;
  };

  const commitMessages = useCallback(
    (updater: (prev: AskMessage[]) => AskMessage[]) => {
      setMessages((prev) => {
        const next = updater(prev);
        messagesRef.current = next;
        return next;
      });
    },
    [],
  );

  const reset = useCallback(() => {
    sessionEpochRef.current += 1;
    isSendingRef.current = false;
    setIsSending(false);
    commitMessages(() => []);
  }, [commitMessages]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active") {
        if (backgroundedAtRef.current === null) {
          backgroundedAtRef.current = Date.now();
        }
      } else {
        const awaySince = backgroundedAtRef.current;
        backgroundedAtRef.current = null;
        if (
          awaySince !== null &&
          Date.now() - awaySince > BACKGROUND_RESET_MS &&
          !isSendingRef.current
        ) {
          reset();
        }
      }
    });
    return () => sub.remove();
  }, [reset]);

  const executeTurn = useCallback(
    async (conversationMessages: AskMessage[]) => {
      const epoch = sessionEpochRef.current;
      isSendingRef.current = true;
      setIsSending(true);

      try {
        const now = new Date();
        const recentUserMessages = conversationMessages
          .filter((m) => m.role === "user")
          .map((m) => m.content);

        const memories = await retrieveContext(recentUserMessages, now);
        if (sessionEpochRef.current !== epoch) return;

        const history: ChatHistoryMessage[] = conversationMessages
          .filter((m) => !m.error)
          .map((m) => ({
            role: m.role,
            content: m.content,
          }));

        const reply = await generateChatReply({
          history,
          memories,
          now,
        });
        if (sessionEpochRef.current !== epoch) return;

        const assistantMsg: AskMessage = {
          id: nextId(),
          role: "assistant",
          content: reply,
          sources: memories,
        };
        commitMessages((prev) => [...prev, assistantMsg]);
      } catch (err) {
        if (sessionEpochRef.current !== epoch) return;
        const { kind, message } = mapError(err);
        const errorMsg: AskMessage = {
          id: nextId(),
          role: "assistant",
          content: message,
          error: { kind, retryable: true },
        };
        commitMessages((prev) => [...prev, errorMsg]);
      } finally {
        if (sessionEpochRef.current === epoch) {
          isSendingRef.current = false;
          setIsSending(false);
        }
      }
    },
    [commitMessages],
  );

  const send = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || isSendingRef.current) return;

      const userMsg: AskMessage = {
        id: nextId(),
        role: "user",
        content: trimmed,
      };

      const nextConversation = [...messagesRef.current, userMsg];
      commitMessages(() => nextConversation);
      await executeTurn(nextConversation);
    },
    [commitMessages, executeTurn],
  );

  const retry = useCallback(
    async (errorMessageId: string) => {
      if (isSendingRef.current) return;

      const filtered = messagesRef.current.filter(
        (m) => m.id !== errorMessageId,
      );
      commitMessages(() => filtered);
      await executeTurn(filtered);
    },
    [commitMessages, executeTurn],
  );

  return {
    messages,
    isSending,
    send,
    retry,
    reset,
  };
}
