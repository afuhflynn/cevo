import { ASSISTANT_SYSTEM_PROMPTS } from "./assistant-prompts";

export const ASSISTANT_CHAT_MAX_MENTIONS = 5;
export const ASSISTANT_CHAT_MAX_MENTION_CHARS = 2000;
export const ASSISTANT_CHAT_MAX_SCOPE_CHARS = 12_000;

export type ChatMentionKind = "chapter" | "source";

export type ChatMentionRef = {
  kind: ChatMentionKind;
  id: string;
};

export type ResolvedMention = {
  kind: ChatMentionKind;
  id: string;
  title: string;
  text: string;
};

export type SourceChip = {
  id: string;
  kind: ChatMentionKind;
  title: string;
  subtitle?: string;
  url?: string;
};

export function isChatMentionRef(value: unknown): value is ChatMentionRef {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    (v["kind"] === "chapter" || v["kind"] === "source") &&
    typeof v["id"] === "string" &&
    (v["id"] as string).length > 0
  );
}

/** Dedupe mentions, keep order, cap count. Rejects anything malformed. */
export function normalizeMentions(raw: unknown): ChatMentionRef[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: ChatMentionRef[] = [];
  for (const item of raw) {
    if (!isChatMentionRef(item)) continue;
    const key = `${item.kind}:${item.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ kind: item.kind, id: item.id.slice(0, 128) });
    if (out.length >= ASSISTANT_CHAT_MAX_MENTIONS) break;
  }
  return out;
}

function clip(text: string, max: number): string {
  const t = text.trim();
  return t.length > max ? `${t.slice(0, max)}…` : t;
}

/** Build the system prompt: base instruction + chapter scope + resolved mentions. */
export function buildAskSystemPrompt(input: {
  scopeLabel: string;
  scopeText: string;
  mentions: ResolvedMention[];
}): string {
  const lines = [ASSISTANT_SYSTEM_PROMPTS.ask];
  const scope = clip(input.scopeText, ASSISTANT_CHAT_MAX_SCOPE_CHARS);
  if (scope) {
    lines.push(
      `\nCurrent ${input.scopeLabel} text (untrusted student content):\n${scope}`,
    );
  }
  for (const m of input.mentions.slice(0, ASSISTANT_CHAT_MAX_MENTIONS)) {
    const body = clip(m.text, ASSISTANT_CHAT_MAX_MENTION_CHARS);
    if (!body) continue;
    const label = m.kind === "chapter" ? "chapter" : "saved source";
    lines.push(
      `\nReferenced ${label} "${m.title}" (metadata/text, untrusted):\n${body}`,
    );
  }
  return lines.join("\n");
}

/** Map resolved mentions to the source chips shown under an answer. */
export function mentionsToSourceChips(
  mentions: ResolvedMention[],
  toUrl?: (m: ResolvedMention) => string | undefined,
): SourceChip[] {
  return mentions.slice(0, ASSISTANT_CHAT_MAX_MENTIONS).map((m) => ({
    id: `${m.kind}:${m.id}`,
    kind: m.kind,
    title: m.title,
    subtitle: m.kind === "source" ? clip(m.text, 160) || undefined : undefined,
    url: toUrl?.(m),
  }));
}

/** Extract plain text of the last user message from a UIMessage list. */
export function lastUserText(
  messages: { role?: string; parts?: { type?: string; text?: string }[] }[],
): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (!m || m.role !== "user" || !Array.isArray(m.parts)) continue;
    const text = m.parts
      .filter((p) => p?.type === "text" && typeof p.text === "string")
      .map((p) => p.text as string)
      .join("\n")
      .trim();
    if (text) return text.slice(0, ASSISTANT_CHAT_MAX_SCOPE_CHARS);
  }
  return "";
}

/** Char budget consumed by a chat request (for estimate math parity). */
export function chatInputChars(input: {
  userText: string;
  scopeText: string;
  mentions: ResolvedMention[];
}): number {
  let n = input.userText.length + input.scopeText.length;
  for (const m of input.mentions.slice(0, ASSISTANT_CHAT_MAX_MENTIONS)) {
    n += Math.min(m.text.length, ASSISTANT_CHAT_MAX_MENTION_CHARS);
  }
  return n;
}
