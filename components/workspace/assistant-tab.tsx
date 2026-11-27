"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { cn } from "cn";
import {
  AtSign,
  BookMarked,
  Check,
  ClipboardCheck,
  Copy,
  FileText,
  Languages,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Wand2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageAction,
  MessageActions,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import {
  Source,
  Sources,
  SourcesContent,
  SourcesTrigger,
} from "@/components/ai-elements/sources";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ChatMentionRef } from "@/lib/assistant-chat";

type Operation = "tone" | "polish" | "review";

type Suggestion = {
  id: string;
  paragraphIndex: number;
  originalText: string;
  revisedText: string;
  warnings: { issue: string; location?: string; fixDraft?: string }[];
  status: string;
};

type RunItem = {
  id: string;
  operation: string;
  scope: string;
  sectionVersion: number;
  inputHash: string;
  inputChars: number;
  estimateCredits: number;
  actualCredits: number;
  status: string;
  createdAt: string;
  suggestions: Suggestion[];
};

type PanelState =
  | "idle"
  | "estimating"
  | "streaming"
  | "review"
  | "applied"
  | "error";

type MentionChip = ChatMentionRef & { label: string };

type SourceChip = {
  id: string;
  kind: string;
  title: string;
  subtitle?: string;
  url?: string;
};

type PendingMessage = {
  key: string;
  text: string;
  mentions: MentionChip[];
  scopeText: string;
  scope: "selection" | "chapter";
  estimateCredits: number;
  balance: number;
  inputChars: number;
};

type LibrarySource = {
  id: string;
  title: string;
};

const QUICK_ACTIONS: {
  id: Operation | "research";
  label: string;
  icon: typeof Wand2;
}[] = [
  { id: "polish", label: "Improve this paragraph", icon: Wand2 },
  { id: "tone", label: "Fix grammar & tone", icon: Languages },
  { id: "review", label: "Review this section", icon: ClipboardCheck },
  { id: "research", label: "Add citations", icon: BookMarked },
];

const CHAT_STARTERS = [
  "Explain this chapter in simple terms",
  "Summarize the key points",
  "What should I improve here?",
];

function wordDiff(original: string, revised: string) {
  const a = original.split(/(\s+)/).filter((t) => t.length > 0);
  const b = revised.split(/(\s+)/).filter((t) => t.length > 0);
  const n = Math.min(a.length, 200);
  const m = Math.min(b.length, 200);
  const dp: number[][] = Array.from({ length: n + 1 }, () =>
    new Array<number>(m + 1).fill(0),
  );
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i]![j] =
        a[i] === b[j]
          ? (dp[i + 1]![j + 1] ?? 0) + 1
          : Math.max(dp[i + 1]![j] ?? 0, dp[i]![j + 1] ?? 0);
    }
  }
  const out: { text: string; kind: "same" | "add" | "del" }[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push({ text: b[j]!, kind: "same" });
      i++;
      j++;
    } else if ((dp[i + 1]![j] ?? 0) >= (dp[i]![j + 1] ?? 0)) {
      out.push({ text: a[i]!, kind: "del" });
      i++;
    } else {
      out.push({ text: b[j]!, kind: "add" });
      j++;
    }
  }
  while (i < n) {
    out.push({ text: a[i]!, kind: "del" });
    i++;
  }
  while (j < m) {
    out.push({ text: b[j]!, kind: "add" });
    j++;
  }
  return out;
}

function newKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function AssistantTab({
  projectId,
  sectionId,
  sectionVersion,
  getScopeText,
  onApplied,
  onOpenResearch,
  onInsertText,
  chapters,
  readOnly,
}: {
  projectId: string;
  sectionId: string | null;
  sectionVersion: number;
  getScopeText: () => { scope: "selection" | "chapter"; text: string };
  onApplied: (content: unknown, version: number, wordCount: number) => void;
  onOpenResearch: () => void;
  onInsertText: (text: string) => void;
  chapters: { id: string; title: string }[];
  readOnly?: boolean;
}) {
  // ---------- existing polish/tone/review pipeline (unchanged) ----------
  const [operation, setOperation] = useState<Operation>("polish");
  const [state, setState] = useState<PanelState>("idle");
  const [estimate, setEstimate] = useState<{
    estimateCredits: number;
    inputChars: number;
    allowedOutputChars: number;
    scopeLabel: string;
    balance: number;
  } | null>(null);
  const [paragraphs, setParagraphs] = useState<Suggestion[]>([]);
  const [activeRun, setActiveRun] = useState<RunItem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [topUp, setTopUp] = useState<string | null>(null);
  const [history, setHistory] = useState<RunItem[]>([]);
  const [historyCursor, setHistoryCursor] = useState<string | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const loadHistory = useCallback(
    async (cursor?: string | null) => {
      if (!sectionId) return;
      setLoadingHistory(true);
      try {
        const url = new URL(
          `/api/projects/${projectId}/assistant/runs`,
          window.location.origin,
        );
        url.searchParams.set("sectionId", sectionId);
        if (cursor) url.searchParams.set("cursor", cursor);
        const res = await fetch(url.pathname + url.search, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        const runs = (data.runs ?? []) as RunItem[];
        setHistory((prev) => (cursor ? [...prev, ...runs] : runs));
        setHistoryCursor(data.nextCursor ?? null);
      } finally {
        setLoadingHistory(false);
      }
    },
    [projectId, sectionId],
  );

  useEffect(() => {
    setHistory([]);
    setHistoryCursor(null);
    setParagraphs([]);
    setActiveRun(null);
    setEstimate(null);
    setState("idle");
    setNotice(null);
    if (sectionId) void loadHistory(null);
  }, [sectionId, loadHistory]);

  async function handleEstimate(nextOp?: Operation) {
    if (!sectionId || readOnly) return;
    const op = nextOp ?? operation;
    setOperation(op);
    setState("estimating");
    setNotice(null);
    setTopUp(null);
    try {
      const { scope, text } = getScopeText();
      const res = await fetch(`/api/projects/${projectId}/assistant/estimate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          sectionId,
          operation: op,
          inputText: text,
          sectionVersion,
          scope,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 402) {
        setTopUp(
          data.topUpPrompt ??
            "Balance is short. Top up credits, then try again.",
        );
        setState("error");
        return;
      }
      if (res.status === 409) {
        setNotice(
          "The chapter changed since you opened it. Reload the latest version, then try again.",
        );
        setState("error");
        return;
      }
      if (!res.ok) {
        setNotice((data.error as string) ?? "Estimate failed. Try again.");
        setState("error");
        return;
      }
      setEstimate({
        estimateCredits: data.estimateCredits,
        inputChars: data.inputChars,
        allowedOutputChars: data.allowedOutputChars,
        scopeLabel: data.scope,
        balance: data.balance,
      });
      setState("idle");
    } catch {
      setNotice("Estimate failed. Check your connection and try again.");
      setState("error");
    }
  }

  async function handleConfirm() {
    if (!sectionId || readOnly) return;
    setState("streaming");
    setNotice(null);
    setTopUp(null);
    setParagraphs([]);
    const streamedSuggestions: Suggestion[] = [];
    try {
      const { scope, text } = getScopeText();
      const idempotencyKey = newKey();
      const createRes = await fetch(
        `/api/projects/${projectId}/assistant/runs`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-idempotency-key": idempotencyKey,
          },
          body: JSON.stringify({
            sectionId,
            operation,
            inputText: text,
            sectionVersion,
            scope,
          }),
        },
      );
      const created = await createRes.json().catch(() => ({}));
      if (createRes.status === 402) {
        setTopUp(
          created.topUpPrompt ??
            "Balance is short. Top up credits, then try again.",
        );
        setState("error");
        return;
      }
      if (!createRes.ok) {
        setNotice(
          (created.error as string) ?? "Run failed to start. Try again.",
        );
        setState("error");
        return;
      }
      const runId = created.run.id as string;
      const inputHash = created.run.inputHash as string;
      abortRef.current?.abort();
      const aborter = new AbortController();
      abortRef.current = aborter;
      const streamRes = await fetch(
        `/api/projects/${projectId}/assistant/runs/${runId}/stream`,
        { signal: aborter.signal },
      );
      if (!streamRes.ok || !streamRes.body) {
        setNotice(
          "Streaming failed to start. The hold was released; retry when ready.",
        );
        setState("error");
        return;
      }
      const reader = streamRes.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          const event = JSON.parse(trimmed) as Record<string, unknown>;
          if (event["type"] === "paragraph") {
            const s: Suggestion = {
              id: `stream-${event["paragraphIndex"]}`,
              paragraphIndex: Number(
                event["paragraphIndex"] ?? streamedSuggestions.length,
              ),
              originalText: String(event["originalText"] ?? ""),
              revisedText: String(event["revisedText"] ?? ""),
              warnings: Array.isArray(event["warnings"])
                ? (event["warnings"] as Suggestion["warnings"])
                : [],
              status: "pending",
            };
            streamedSuggestions.push(s);
            setParagraphs([...streamedSuggestions]);
          } else if (event["type"] === "done") {
            setActiveRun({
              id: runId,
              operation,
              scope,
              sectionVersion,
              inputHash,
              inputChars: text.length,
              estimateCredits: estimate?.estimateCredits ?? 0,
              actualCredits: Number(event["actualCredits"] ?? 0),
              status: "succeeded",
              createdAt: new Date().toISOString(),
              suggestions: [],
            });
            setState("review");
          } else if (event["type"] === "error") {
            setNotice(
              `${String(event["message"] ?? "Run failed.")} Partial paragraphs were kept.`,
            );
            setState(streamedSuggestions.length > 0 ? "review" : "error");
          }
        }
      }
      await loadHistory(null);
      const url = new URL(
        `/api/projects/${projectId}/assistant/runs`,
        window.location.origin,
      );
      url.searchParams.set("sectionId", sectionId);
      const res = await fetch(url.pathname + url.search, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const found = ((data.runs ?? []) as RunItem[]).find(
          (r) => r.id === runId,
        );
        if (found) {
          setActiveRun(found);
          setParagraphs(
            found.suggestions.map((s) => ({
              ...s,
              status: s.status ?? "pending",
            })),
          );
          if (found.suggestions.length > 0) setState("review");
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setNotice(
        "The run dropped. Partial paragraphs were kept with the hold released.",
      );
      setState(streamedSuggestions.length > 0 ? "review" : "error");
    }
  }

  async function handleAccept(suggestionIds?: string[], acceptAll = false) {
    if (!sectionId || !activeRun || readOnly) return;
    try {
      const res = await fetch(
        `/api/projects/${projectId}/assistant/runs/${activeRun.id}/accept`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            sectionId,
            sectionVersion,
            inputHash: activeRun.inputHash,
            suggestionIds,
            acceptAll,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        setNotice(
          "The chapter changed since this run. Rebase: reload the latest text and run the assistant again.",
        );
        return;
      }
      if (!res.ok) {
        setNotice((data.error as string) ?? "Accept failed. Try again.");
        return;
      }
      onApplied(data.content, data.version, data.wordCount);
      const acceptedIds = new Set((data.accepted ?? []) as string[]);
      setParagraphs((prev) =>
        prev.map((p) =>
          acceptedIds.has(p.id) ? { ...p, status: "accepted" } : p,
        ),
      );
      setState("applied");
      setNotice(
        "Applied to the chapter. Review the wording once more before moving on.",
      );
      void loadHistory(null);
    } catch {
      setNotice("Accept failed. Try again.");
    }
  }

  async function handleDiscard() {
    if (!sectionId || !activeRun || readOnly) return;
    try {
      const res = await fetch(
        `/api/projects/${projectId}/assistant/runs/${activeRun.id}/discard`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{}",
        },
      );
      if (!res.ok) {
        setNotice("Discard failed. Try again.");
        return;
      }
      setParagraphs((prev) => prev.map((p) => ({ ...p, status: "discarded" })));
      setState("idle");
      setNotice("Suggestions discarded. Nothing was written to the chapter.");
      void loadHistory(null);
    } catch {
      setNotice("Discard failed. Try again.");
    }
  }

  // ---------- Gemini-style chat (AI Elements + AI SDK) ----------
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: `/api/projects/${projectId}/assistant/chat`,
      }),
    [projectId],
  );
  const {
    messages,
    sendMessage,
    regenerate,
    stop,
    status,
    error: chatError,
    clearError,
  } = useChat({ transport });
  const chatBusy = status === "streaming" || status === "submitted";

  const [chatInput, setChatInput] = useState("");
  const [chatMentions, setChatMentions] = useState<MentionChip[]>([]);
  const [mentionOpen, setMentionOpen] = useState(false);
  const [mentionQuery, setMentionQuery] = useState("");
  const [mentionSources, setMentionSources] = useState<LibrarySource[]>([]);
  const [mentionLoading, setMentionLoading] = useState(false);
  const [pending, setPending] = useState<PendingMessage | null>(null);
  const [estimatingChat, setEstimatingChat] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [composerFocus, setComposerFocus] = useState(false);

  useEffect(() => {
    setChatInput("");
    setChatMentions([]);
    setMentionOpen(false);
    setPending(null);
    setCopiedId(null);
  }, [sectionId]);

  const openMentionPopover = useCallback(async () => {
    if (readOnly) return;
    setMentionOpen(true);
    setMentionQuery("");
    if (mentionSources.length > 0) return;
    setMentionLoading(true);
    try {
      const url = new URL(
        `/api/projects/${projectId}/research/sources`,
        window.location.origin,
      );
      url.searchParams.set("pageSize", "50");
      const res = await fetch(url.pathname + url.search, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        const links = (data.links ?? []) as {
          id: string;
          source: { title: string } | null;
        }[];
        setMentionSources(
          links
            .filter((l) => l.source)
            .map((l) => ({ id: l.id, title: l.source!.title })),
        );
      }
    } catch {
      /* best effort */
    } finally {
      setMentionLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, readOnly]);

  function handleChatInputChange(value: string) {
    setChatInput(value);
    const at = /@([\w-]*)$/.exec(value);
    if (at && !readOnly) {
      setMentionQuery(at[1] ?? "");
      if (!mentionOpen) void openMentionPopover();
    } else if (mentionOpen && !/@[\w-]*$/.test(value)) {
      setMentionOpen(false);
    }
  }

  function addMention(kind: "chapter" | "source", id: string, label: string) {
    setChatMentions((prev) => {
      if (prev.some((m) => m.kind === kind && m.id === id)) return prev;
      if (prev.length >= 5) return prev;
      return [...prev, { kind, id, label }];
    });
    setChatInput((prev) => prev.replace(/@[\w-]*$/, "").trimEnd());
    setMentionOpen(false);
    setMentionQuery("");
  }

  const mentionChapters = useMemo(() => {
    const q = mentionQuery.trim().toLowerCase();
    return chapters
      .filter((c) => !q || c.title.toLowerCase().includes(q))
      .slice(0, 8);
  }, [chapters, mentionQuery]);

  const mentionSourceOptions = useMemo(() => {
    const q = mentionQuery.trim().toLowerCase();
    return mentionSources
      .filter((s) => !q || s.title.toLowerCase().includes(q))
      .slice(0, 8);
  }, [mentionSources, mentionQuery]);

  const [insertedOffset, setInsertedOffset] = useState(0);
  const setInsertedOffsetRef = useRef(setInsertedOffset);

  async function submitChat(rawText: string) {
    const text = rawText.trim();
    if (!text || !sectionId || readOnly || chatBusy || estimatingChat) return;
    clearError();
    setNotice(null);
    setTopUp(null);
    setEstimatingChat(true);
    try {
      const { scope, text: scopeText } = getScopeText();
      const res = await fetch(`/api/projects/${projectId}/assistant/chat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", parts: [{ type: "text", text }] }],
          sectionId,
          sectionVersion,
          scope,
          scopeText,
          mentions: chatMentions.map((m) => ({ kind: m.kind, id: m.id })),
          dryRun: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 402) {
        setTopUp(
          data.topUpPrompt ??
            "Balance is short. Top up credits, then try again.",
        );
        return;
      }
      if (res.status === 409) {
        setNotice(
          "The chapter changed since you opened it. Reload the latest version, then try again.",
        );
        return;
      }
      if (!res.ok) {
        setNotice((data.error as string) ?? "Estimate failed. Try again.");
        return;
      }
      setPending({
        key: newKey(),
        text,
        mentions: chatMentions,
        scopeText,
        scope,
        estimateCredits: data.estimateCredits,
        balance: data.balance,
        inputChars: data.inputChars,
      });
    } catch {
      setNotice("Estimate failed. Check your connection and try again.");
    } finally {
      setEstimatingChat(false);
    }
  }

  async function confirmPending() {
    if (!pending || !sectionId || readOnly) return;
    const { key, text, mentions, scopeText, scope } = pending;
    setPending(null);
    setChatInput("");
    setChatMentions([]);
    try {
      await sendMessage(
        { text },
        {
          body: {
            sectionId,
            sectionVersion,
            scope,
            scopeText,
            mentions: mentions.map((m) => ({ kind: m.kind, id: m.id })),
          },
          headers: { "x-idempotency-key": key },
        },
      );
    } catch {
      setNotice("Send failed. Try again.");
    }
  }

  async function retryMessage(messageId: string, text: string) {
    if (readOnly || chatBusy) return;
    clearError();
    setNotice(null);
    try {
      const { scope, text: scopeText } = getScopeText();
      await sendMessage(
        { text, messageId },
        {
          body: {
            sectionId,
            sectionVersion,
            scope,
            scopeText,
            mentions: [],
          },
          headers: { "x-idempotency-key": newKey() },
        },
      );
    } catch {
      setNotice("Retry failed. Try again.");
    }
  }

  function messageText(message: {
    parts?: { type?: string; text?: string }[];
  }): string {
    return (message.parts ?? [])
      .filter((p) => p?.type === "text" && typeof p.text === "string")
      .map((p) => p.text as string)
      .join("\n\n");
  }

  function userTextForAssistant(assistantId: string): string {
    const idx = messages.findIndex((m) => m.id === assistantId);
    for (let k = idx - 1; k >= 0; k--) {
      const m = messages[k]!;
      if (m.role === "user") return messageText(m);
    }
    return "";
  }

  function messageSources(message: {
    parts?: { type?: string; data?: unknown }[];
  }): SourceChip[] {
    for (const p of message.parts ?? []) {
      if (
        p?.type === "data-project-sources" &&
        p.data &&
        typeof p.data === "object"
      ) {
        const sources = (p.data as Record<string, unknown>)["sources"];
        if (Array.isArray(sources)) {
          return sources.filter(
            (s): s is SourceChip =>
              !!s &&
              typeof s === "object" &&
              typeof (s as Record<string, unknown>)["title"] === "string",
          );
        }
      }
    }
    return [];
  }

  async function copyMessage(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      setNotice("Copy failed. Select the text manually.");
    }
  }

  const lastAssistantStreaming =
    status === "streaming" &&
    messages.length > 0 &&
    messages[messages.length - 1]?.role === "assistant" &&
    messageText(messages[messages.length - 1]!).length === 0;

  const showChatEmpty =
    messages.length === 0 &&
    paragraphs.length === 0 &&
    !pending &&
    state !== "streaming" &&
    state !== "estimating";

  return (
    <div
      className="flex h-full flex-col gap-3 p-3"
      aria-label="Writing assistant"
    >
      {showChatEmpty ? (
        <div className="flex flex-col items-center gap-1 pt-2 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/10">
            <Sparkles className="size-7 text-primary" />
          </span>
          <p className="mt-1 text-[15px] font-semibold">
            How can I help you today?
          </p>
          <p className="text-xs text-muted-foreground">
            Ask about your current chapter, or pick a task below.
          </p>
        </div>
      ) : null}

      {showChatEmpty && (
        <div
          className="flex flex-col gap-2"
          role="group"
          aria-label="Suggested questions"
        >
          {CHAT_STARTERS.map((s) => (
            <button
              key={s}
              type="button"
              disabled={!sectionId || readOnly}
              onClick={() => void submitChat(s)}
              className="flex items-center gap-3 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2.5 text-left text-[13px] font-medium transition-colors hover:border-primary/50 hover:bg-primary/10 disabled:opacity-50"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10">
                <Sparkles className="size-4 text-primary" />
              </span>
              {s}
            </button>
          ))}
        </div>
      )}

      {showChatEmpty && (
        <div className="grid grid-cols-1 gap-2">
          {QUICK_ACTIONS.map((a) => (
            <button
              key={a.id}
              type="button"
              disabled={!sectionId || readOnly}
              onClick={() => {
                if (a.id === "research") onOpenResearch();
                else void handleEstimate(a.id);
              }}
              className="flex items-center gap-3 rounded-lg border bg-card px-3 py-2.5 text-left text-[13px] font-medium shadow-xs transition-colors hover:border-primary/40 hover:bg-accent disabled:opacity-50"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10">
                <a.icon className="size-4 text-primary" />
              </span>
              {a.label}
            </button>
          ))}
        </div>
      )}

      <Conversation className="min-h-0 flex-1">
        <ConversationContent className="flex flex-col gap-3">
          {messages.map((message) => {
            const sources = messageSources(message);
            const text = messageText(message);
            const isUser = message.role === "user";
            return (
              <Message key={message.id} from={message.role}>
                <MessageContent>
                  {isUser ? (
                    <div className="flex flex-col gap-1.5 whitespace-pre-wrap">
                      {text}
                    </div>
                  ) : (
                    <>
                      {sources.length > 0 && (
                        <Sources className="mb-2">
                          <SourcesTrigger count={sources.length} />
                          <SourcesContent>
                            {sources.map((s) => (
                              <div
                                key={s.id}
                                className="flex items-start gap-2 rounded-md border bg-card px-2 py-1.5 text-xs"
                              >
                                {s.kind === "source" ? (
                                  <BookMarked className="mt-0.5 size-3.5 shrink-0 text-primary" />
                                ) : (
                                  <FileText className="mt-0.5 size-3.5 shrink-0 text-primary" />
                                )}
                                <span className="min-w-0">
                                  {s.url ? (
                                    <Source
                                      href={s.url}
                                      title={s.title}
                                      className="block truncate font-medium hover:underline"
                                    >
                                      {s.title}
                                    </Source>
                                  ) : (
                                    <span className="block truncate font-medium">
                                      {s.title}
                                    </span>
                                  )}
                                  {s.subtitle && (
                                    <span className="block truncate text-muted-foreground">
                                      {s.subtitle}
                                    </span>
                                  )}
                                </span>
                              </div>
                            ))}
                          </SourcesContent>
                        </Sources>
                      )}
                      {text ? <MessageResponse>{text}</MessageResponse> : null}
                      {text && (
                        <MessageActions>
                          <MessageAction
                            tooltip="Copy"
                            onClick={() => void copyMessage(message.id, text)}
                          >
                            {copiedId === message.id ? <Check /> : <Copy />}
                          </MessageAction>
                          <MessageAction
                            tooltip="Retry"
                            disabled={readOnly || chatBusy}
                            onClick={() =>
                              void retryMessage(
                                message.id,
                                userTextForAssistant(message.id),
                              )
                            }
                          >
                            <RotateCcw />
                          </MessageAction>
                          <MessageAction
                            tooltip="Insert into chapter"
                            disabled={readOnly || !sectionId}
                            onClick={() => onInsertText(text)}
                          >
                            <ClipboardCheck />
                          </MessageAction>
                        </MessageActions>
                      )}
                    </>
                  )}
                </MessageContent>
              </Message>
            );
          })}
          {lastAssistantStreaming && (
            <Message from="assistant">
              <MessageContent>
                <p className="flex items-center gap-1.5 text-[13px] font-medium">
                  <Sparkles className="size-3.5 text-primary" />
                  <Shimmer>Just a sec…</Shimmer>
                </p>
                <div
                  className="mt-2 flex flex-col gap-2"
                  aria-busy="true"
                  aria-label="Waiting for answer"
                >
                  <Skeleton className="h-3.5 w-full" />
                  <Skeleton className="h-3.5 w-11/12" />
                  <Skeleton className="h-3.5 w-4/6" />
                </div>
              </MessageContent>
            </Message>
          )}

          {(state === "estimating" || state === "streaming") &&
            paragraphs.length === 0 &&
            messages.length === 0 && (
              <div className="flex flex-col gap-2" aria-busy="true">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <p className="text-xs text-muted-foreground">
                  {state === "estimating"
                    ? "Working out the credit cost…"
                    : "Streaming suggestions…"}
                </p>
              </div>
            )}

          {pending && (
            <div
              className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs"
              role="group"
              aria-label="Confirm message cost"
            >
              <p className="line-clamp-3 text-muted-foreground">
                “{pending.text}”
                {pending.mentions.length > 0 && (
                  <span className="mt-1 flex flex-wrap gap-1">
                    {pending.mentions.map((m) => (
                      <Badge
                        key={`${m.kind}:${m.id}`}
                        variant="secondary"
                        className="text-[10px]"
                      >
                        @{m.label}
                      </Badge>
                    ))}
                  </span>
                )}
              </p>
              <p className="mt-1.5 flex items-center justify-between gap-2">
                <span className="tabular-nums">
                  ~{pending.estimateCredits} credits · Balance {pending.balance}
                </span>
              </p>
              <div className="mt-2 flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-none"
                  onClick={() => void confirmPending()}
                  disabled={readOnly || chatBusy}
                >
                  <Send className="size-3.5" />
                  Send
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setPending(null)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {estimate &&
            (state === "idle" || state === "error") &&
            paragraphs.length === 0 &&
            messages.length === 0 && (
              <div className="rounded-lg border bg-card p-3 text-xs">
                <p className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">
                    {estimate.scopeLabel} · {estimate.inputChars} chars
                  </span>
                  <Badge variant="secondary" className="tabular-nums">
                    ~{estimate.estimateCredits} credits
                  </Badge>
                </p>
                <p className="mt-0.5 text-muted-foreground tabular-nums">
                  Balance {estimate.balance}
                </p>
                <Button
                  type="button"
                  size="sm"
                  className="mt-2 w-full"
                  onClick={handleConfirm}
                  disabled={readOnly}
                >
                  Confirm and run
                </Button>
              </div>
            )}

          {topUp && (
            <Alert variant="destructive" role="alert">
              <AlertTitle>Not enough credits</AlertTitle>
              <AlertDescription className="text-xs">
                {topUp}{" "}
                <a href="/dashboard/billing" className="underline">
                  Top up credits
                </a>
              </AlertDescription>
            </Alert>
          )}
          {notice && (
            <p
              className="rounded-md bg-muted px-2.5 py-2 text-xs"
              role="status"
            >
              {notice}
            </p>
          )}
          {chatError && (
            <Alert variant="destructive" role="alert">
              <AlertTitle>Message failed</AlertTitle>
              <AlertDescription className="flex items-center justify-between gap-2 text-xs">
                <span>The answer did not arrive. No credits were spent.</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    clearError();
                    const lastUser = [...messages]
                      .reverse()
                      .find((m) => m.role === "user");
                    if (lastUser)
                      void retryMessage(lastUser.id, messageText(lastUser));
                  }}
                >
                  Retry
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {paragraphs.length > 0 && (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => handleAccept(undefined, true)}
                disabled={readOnly}
              >
                Accept all
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDiscard}
                disabled={readOnly}
              >
                Discard
              </Button>
              <span className="text-[11px] text-muted-foreground">
                Runs cap at 90s.
              </span>
            </div>
          )}

          <ol className="flex min-h-0 flex-col gap-2">
            {paragraphs.map((p) => (
              <li
                key={`${p.paragraphIndex}-${p.id}`}
                className="rounded-lg border bg-card p-2.5"
              >
                <p className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
                  Paragraph {p.paragraphIndex + 1}
                  <Badge
                    variant={p.status === "accepted" ? "default" : "secondary"}
                    className="text-[10px]"
                  >
                    {p.status}
                  </Badge>
                </p>
                <div className="grid gap-2 text-xs">
                  <div>
                    <p className="font-semibold">Original</p>
                    <p className="text-muted-foreground">{p.originalText}</p>
                  </div>
                  <div>
                    <p className="font-semibold">Revised</p>
                    <p aria-label={`Revised paragraph ${p.paragraphIndex + 1}`}>
                      {wordDiff(p.originalText, p.revisedText).map((t, i) =>
                        t.kind === "same" ? (
                          <span key={i}>{t.text}</span>
                        ) : t.kind === "add" ? (
                          <mark key={i} className="rounded bg-emerald-500/20">
                            {t.text}
                          </mark>
                        ) : (
                          <del key={i} className="text-destructive/80">
                            {t.text}
                          </del>
                        ),
                      )}
                    </p>
                  </div>
                </div>
                {p.warnings.length > 0 && (
                  <ul className="mt-1.5 flex flex-col gap-1">
                    {p.warnings.map((w, i) => (
                      <li key={i} className="text-[11px] text-muted-foreground">
                        Paragraph {p.paragraphIndex + 1}: {w.issue}
                        {w.fixDraft ? ` — fix draft: ${w.fixDraft}` : ""}
                      </li>
                    ))}
                  </ul>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  onClick={() => handleAccept([p.id])}
                  disabled={readOnly || p.status !== "pending"}
                >
                  Accept paragraph
                </Button>
              </li>
            ))}
          </ol>

          {messages.length === 0 && paragraphs.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setParagraphs([]);
                setActiveRun(null);
                setEstimate(null);
                setNotice(null);
                setState("idle");
              }}
            >
              Start over
            </Button>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="flex shrink-0 flex-col gap-1.5 border-t pt-2">
        {chatMentions.length > 0 && (
          <div
            className="flex flex-wrap gap-1"
            aria-label="Attached references"
          >
            {chatMentions.map((m) => (
              <Badge
                key={`${m.kind}:${m.id}`}
                variant="secondary"
                className="flex items-center gap-1 text-[11px]"
              >
                @{m.label}
                <button
                  type="button"
                  onClick={() =>
                    setChatMentions((prev) =>
                      prev.filter((x) => !(x.kind === m.kind && x.id === m.id)),
                    )
                  }
                  aria-label={`Remove ${m.label}`}
                  className="rounded hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}
        <div className="relative">
          {mentionOpen && (
            <div
              className="absolute inset-x-0 bottom-full z-20 mb-1 max-h-56 overflow-y-auto rounded-lg border bg-popover p-1 shadow-md"
              role="listbox"
              aria-label="Reference a chapter or source"
            >
              {mentionChapters.length === 0 &&
                mentionSourceOptions.length === 0 &&
                !mentionLoading && (
                  <p className="px-2 py-1.5 text-xs text-muted-foreground">
                    No matches. Keep typing or pick below.
                  </p>
                )}
              {mentionChapters.length > 0 && (
                <p className="px-2 pt-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Chapters
                </p>
              )}
              {mentionChapters.map((c) => (
                <button
                  key={`chapter:${c.id}`}
                  type="button"
                  role="option"
                  aria-selected="false"
                  onClick={() => addMention("chapter", c.id, c.title)}
                  className="flex w-full items-center gap-2 truncate rounded px-2 py-1.5 text-left text-xs hover:bg-accent"
                >
                  <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="truncate">{c.title}</span>
                </button>
              ))}
              {mentionSourceOptions.length > 0 && (
                <p className="px-2 pt-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Saved sources
                </p>
              )}
              {mentionSourceOptions.map((s) => (
                <button
                  key={`source:${s.id}`}
                  type="button"
                  role="option"
                  aria-selected="false"
                  onClick={() => addMention("source", s.id, s.title)}
                  className="flex w-full items-center gap-2 truncate rounded px-2 py-1.5 text-left text-xs hover:bg-accent"
                >
                  <BookMarked className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="truncate">{s.title}</span>
                </button>
              ))}
              {mentionLoading && (
                <p className="px-2 py-1.5 text-xs text-muted-foreground">
                  Loading sources…
                </p>
              )}
            </div>
          )}
          <PromptInput
            onSubmit={({ text }) => void submitChat(text)}
            className="w-full"
          >
            <PromptInputTextarea
              value={chatInput}
              onChange={(e) => handleChatInputChange(e.target.value)}
              onFocus={() => setComposerFocus(true)}
              onBlur={() => setComposerFocus(false)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && chatInput.trim()) {
                  e.preventDefault();
                  void submitChat(chatInput);
                }
              }}
              placeholder={
                sectionId
                  ? "Ask anything… (@ to reference)"
                  : "Open a chapter to start"
              }
              disabled={!sectionId || readOnly || chatBusy || estimatingChat}
              className="pr-20 text-[13px]"
            />
            <div className="absolute right-1 bottom-1.5 flex items-center gap-0.5">
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                title="Reference a chapter or source (@)"
                aria-label="Reference a chapter or source"
                disabled={!sectionId || readOnly}
                onClick={() => {
                  if (mentionOpen) setMentionOpen(false);
                  else {
                    setChatInput((prev) =>
                      /@[\w-]*$/.test(prev) ? prev : `${prev}@`,
                    );
                    void openMentionPopover();
                  }
                }}
              >
                <AtSign className="size-3.5" />
              </Button>
              {chatBusy ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  title="Stop"
                  aria-label="Stop generating"
                  onClick={() => stop()}
                >
                  <Square className="size-3.5" />
                </Button>
              ) : (
                <PromptInputSubmit
                  status={estimatingChat ? "submitted" : "ready"}
                  disabled={
                    !chatInput.trim() ||
                    !sectionId ||
                    readOnly ||
                    estimatingChat
                  }
                />
              )}
            </div>
          </PromptInput>
        </div>
      </div>
    </div>
  );
}
