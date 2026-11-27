import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  streamText,
  type UIMessage,
} from "ai";
import { NextResponse } from "next/server";
import { z } from "zod";
import { checkAssistantRateLimit } from "@/lib/arcjet";
import {
  ASSISTANT_DAILY_CAP,
  ASSISTANT_MAX_INPUT_CHARS,
  ASSISTANT_STREAM_TIMEOUT_MS,
  actualCreditsFromUsage,
  assistantChatModel,
  assistantExpiryDate,
  assistantScopeLabel,
  estimateAssistantCredits,
  extractParagraphsFromTiptap,
  getAssistantRate,
  getAssistantWalletBalance,
  hashAssistantInput,
  holdAssistantCredits,
  logAssistantAudit,
  refundAssistantHold,
  settleAssistantHold,
} from "@/lib/assistant";
import {
  ASSISTANT_CHAT_MAX_SCOPE_CHARS,
  buildAskSystemPrompt,
  chatInputChars,
  lastUserText,
  mentionsToSourceChips,
  normalizeMentions,
  type ResolvedMention,
  type SourceChip,
} from "@/lib/assistant-chat";
import { ASSISTANT_PROMPT_VERSION } from "@/lib/assistant-prompts";
import { getCurrentUser } from "@/lib/auth-helpers";
import { db } from "@/lib/prisma";
import { clientIp, loadOwnedProject } from "@/lib/workspace";

export const maxDuration = 120;

const chatSchema = z.object({
  messages: z.array(z.record(z.string(), z.unknown())).min(1).max(100),
  sectionId: z.string().min(1),
  sectionVersion: z.number().int().min(1),
  scope: z.enum(["selection", "chapter"]).optional(),
  scopeText: z.string().max(ASSISTANT_MAX_INPUT_CHARS).optional(),
  mentions: z.array(z.record(z.string(), z.unknown())).max(10).optional(),
  // dryRun resolves mentions + estimates without creating a run or hold,
  // so the UI can show the exact credit cost before the user confirms.
  dryRun: z.boolean().optional(),
});

type Ctx = { params: Promise<{ projectId: string }> };

function readIdempotencyKey(request: Request): string | null {
  const key =
    request.headers.get("x-idempotency-key") ??
    request.headers.get("idempotency-key");
  return key && key.trim().length > 0 ? key.trim().slice(0, 128) : null;
}

function authorNames(authors: unknown): string {
  if (!Array.isArray(authors)) return "";
  return authors
    .slice(0, 3)
    .map((a) => {
      if (!a || typeof a !== "object") return "";
      const r = a as Record<string, unknown>;
      const family = typeof r["family"] === "string" ? r["family"] : "";
      const given = typeof r["given"] === "string" ? r["given"] : "";
      return `${family}${given ? `, ${given}` : ""}`.trim();
    })
    .filter(Boolean)
    .join("; ");
}

async function resolveMentions(
  projectId: string,
  raw: unknown,
): Promise<{ mentions: ResolvedMention[]; chips: SourceChip[] }> {
  const refs = normalizeMentions(raw);
  const mentions: ResolvedMention[] = [];
  for (const ref of refs) {
    if (ref.kind === "chapter") {
      const section = await db.orm.public.ProjectSection.where({
        id: ref.id,
      }).first();
      if (!section || section.projectId !== projectId) continue;
      const text = extractParagraphsFromTiptap(section.content).join("\n\n");
      if (!text.trim()) continue;
      mentions.push({
        kind: "chapter",
        id: section.id,
        title: section.title,
        text,
      });
    } else {
      const link = await db.orm.public.ProjectSource.where({
        id: ref.id,
      }).first();
      if (!link || link.projectId !== projectId) continue;
      const source = await db.orm.public.ResearchSource.where({
        id: link.sourceId,
      }).first();
      if (!source) continue;
      const names = authorNames(source.authors);
      const meta = [
        source.title,
        names ? `Authors: ${names}` : "",
        source.publicationYear ? `Year: ${source.publicationYear}` : "",
        source.venue ? `Venue: ${source.venue}` : "",
        source.doi ? `DOI: ${source.doi}` : "",
        source.abstract ? `Abstract: ${source.abstract}` : "",
      ]
        .filter(Boolean)
        .join("\n");
      mentions.push({
        kind: "source",
        id: link.id,
        title: source.title,
        text: meta,
      });
    }
  }
  const chips = mentionsToSourceChips(mentions, (m) => {
    if (m.kind !== "source") return undefined;
    const doi = /DOI:\s*(\S+)/.exec(m.text)?.[1];
    return doi ? `https://doi.org/${doi}` : undefined;
  });
  return { mentions, chips };
}

export async function POST(request: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const { projectId } = await params;
  // Only owners may send chat messages that place a credit hold.
  const owned = await loadOwnedProject({
    userId: user.id,
    role: user.role,
    projectId,
    allowAdminRead: false,
  });
  if (!owned.ok) {
    const status = owned.error;
    if (status === 403) {
      await logAssistantAudit({
        userId: user.id,
        action: "assistant.access.denied",
        targetType: "Project",
        targetId: projectId,
        details: { reason: "cross-owner", endpoint: "chat" },
        ipAddress: await clientIp(),
      });
    }
    return NextResponse.json(
      { error: status === 404 ? "NOT_FOUND" : "FORBIDDEN" },
      { status },
    );
  }
  if (!(await checkAssistantRateLimit(request))) {
    await logAssistantAudit({
      userId: user.id,
      action: "assistant.chat.rate_limited",
      targetType: "Project",
      targetId: projectId,
      details: {},
      ipAddress: await clientIp(),
    });
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const body = await request.json().catch(() => ({}));
  const parsed = chatSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "INVALID_INPUT", issues: parsed.error.flatten() },
      { status: 422 },
    );
  }
  const dryRun = parsed.data.dryRun === true;
  const idempotencyKey = readIdempotencyKey(request);
  if (!idempotencyKey && !dryRun) {
    return NextResponse.json(
      { error: "IDEMPOTENCY_KEY_REQUIRED" },
      { status: 422 },
    );
  }
  const existingByKey =
    !dryRun && idempotencyKey
      ? await db.orm.public.AiAssistRun.where({ idempotencyKey }).first()
      : null;
  if (existingByKey) {
    if (
      existingByKey.projectId !== projectId ||
      existingByKey.userId !== user.id
    ) {
      return NextResponse.json(
        { error: "IDEMPOTENCY_KEY_CONFLICT" },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "DUPLICATE_MESSAGE", runId: existingByKey.id },
      { status: 409 },
    );
  }
  const scope = parsed.data.scope ?? "chapter";
  const scopeText = (parsed.data.scopeText ?? "").slice(
    0,
    ASSISTANT_CHAT_MAX_SCOPE_CHARS,
  );
  const messages = parsed.data.messages as unknown as UIMessage[];
  const userText = lastUserText(
    messages as {
      role?: string;
      parts?: { type?: string; text?: string }[];
    }[],
  );
  if (!userText) {
    return NextResponse.json({ error: "EMPTY_MESSAGE" }, { status: 422 });
  }
  const section = await db.orm.public.ProjectSection.where({
    id: parsed.data.sectionId,
  }).first();
  if (!section || section.projectId !== projectId) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }
  if (section.version !== parsed.data.sectionVersion) {
    return NextResponse.json(
      {
        error: "STALE_SECTION",
        currentVersion: section.version,
        updatedAt: new Date(section.updatedAt).toISOString(),
      },
      { status: 409 },
    );
  }
  // Resolve @-mentions server-side (ownership-checked). Client ids only.
  const { mentions, chips } = await resolveMentions(
    projectId,
    parsed.data.mentions ?? [],
  );
  const inputChars = Math.min(
    ASSISTANT_MAX_INPUT_CHARS,
    chatInputChars({ userText, scopeText, mentions }),
  );
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const recentRuns = await db.orm.public.AiUsage.select("id")
    .where((r) => r.userId.eq(user.id))
    .where((r) => r.operationType.eq("assistant_run"))
    .where((r) => r.createdAt.gte(dayAgo))
    .limit(ASSISTANT_DAILY_CAP + 1)
    .all();
  if (recentRuns.length >= ASSISTANT_DAILY_CAP) {
    await logAssistantAudit({
      userId: user.id,
      action: "assistant.chat.rate_limited",
      targetType: "Project",
      targetId: projectId,
      details: { cap: ASSISTANT_DAILY_CAP },
      ipAddress: await clientIp(),
    });
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const { estimateCredits } = await estimateAssistantCredits("ask", inputChars);
  const balance = await getAssistantWalletBalance(user.id);
  if (balance < estimateCredits) {
    return NextResponse.json(
      {
        error: "INSUFFICIENT_CREDITS",
        estimateCredits,
        balance,
        topUpPrompt:
          "Your balance is short for this message. Top up credits, then try again.",
      },
      { status: 402 },
    );
  }
  if (dryRun) {
    return NextResponse.json({
      estimateCredits,
      balance,
      inputChars,
      mentionCount: mentions.length,
    });
  }
  if (!idempotencyKey) {
    return NextResponse.json(
      { error: "IDEMPOTENCY_KEY_REQUIRED" },
      { status: 422 },
    );
  }
  const inputHash = hashAssistantInput(
    `${userText}\n${scopeText.slice(0, 2000)}`,
  );
  const run = await db.orm.public.AiAssistRun.create({
    projectId,
    sectionId: parsed.data.sectionId,
    userId: user.id,
    operation: "ask",
    promptVersion: ASSISTANT_PROMPT_VERSION,
    scope,
    sectionVersion: parsed.data.sectionVersion,
    inputHash,
    inputText: userText.slice(0, ASSISTANT_MAX_INPUT_CHARS),
    inputChars,
    estimateCredits,
    actualCredits: 0,
    status: "held",
    idempotencyKey,
    expiresAt: assistantExpiryDate(),
  });
  const hold = await holdAssistantCredits(user.id, run.id, estimateCredits, {
    projectId,
    sectionId: parsed.data.sectionId,
    operation: "ask",
    estimate: estimateCredits,
  });
  if (!hold.ok) {
    await db.orm.public.AiAssistRun.where({ id: run.id }).update({
      status: "expired" as never,
    });
    return NextResponse.json(
      { error: "INSUFFICIENT_CREDITS", estimateCredits, balance },
      { status: 402 },
    );
  }
  await logAssistantAudit({
    userId: user.id,
    action: "assistant.chat",
    targetType: "AiAssistRun",
    targetId: run.id,
    details: {
      projectId,
      operation: "ask",
      estimateCredits,
      inputChars,
      mentionCount: mentions.length,
    },
    ipAddress: await clientIp(),
  });

  const system = buildAskSystemPrompt({
    scopeLabel: assistantScopeLabel(scope).toLowerCase(),
    scopeText,
    mentions,
  });
  const userId = user.id;
  const startedAt = Date.now();
  const aborter = new AbortController();
  const timeout = setTimeout(
    () => aborter.abort(),
    ASSISTANT_STREAM_TIMEOUT_MS,
  );
  const rate = await getAssistantRate("ask");
  const modelId = assistantChatModel();

  async function settle(
    inputTokens: number,
    outputTokens: number,
  ): Promise<number> {
    const tokenCost = inputTokens + outputTokens;
    const actual = actualCreditsFromUsage(
      estimateCredits,
      inputTokens,
      outputTokens,
      rate,
    );
    await db.orm.public.AiAssistRun.where({ id: run.id }).update({
      status: "succeeded" as never,
      actualCredits: actual,
      tokenCost,
      modelId,
    });
    await settleAssistantHold(userId, run.id, estimateCredits, actual, {
      projectId,
      operation: "ask",
      tokenCost,
    });
    await db.orm.public.AiUsage.create({
      userId: userId,
      projectId,
      operationType: "assistant_run",
      provider: "openrouter",
      modelName: modelId,
      inputTokens,
      outputTokens,
      totalTokens: tokenCost,
      providerCostUsd: 0,
      creditsCharged: actual,
      durationMs: Date.now() - startedAt,
      status: "completed",
    });
    await logAssistantAudit({
      userId: userId,
      action: "assistant.chat.completed",
      targetType: "AiAssistRun",
      targetId: run.id,
      details: { projectId, modelId, tokenCost, actualCredits: actual },
      ipAddress: await clientIp(),
    });
    return actual;
  }

  async function fail(reason: string): Promise<void> {
    await db.orm.public.AiAssistRun.where({ id: run.id }).update({
      status: "failed" as never,
    });
    await refundAssistantHold(userId, run.id, estimateCredits, {
      projectId,
      reason,
    });
    await logAssistantAudit({
      userId: userId,
      action: "assistant.chat.failed",
      targetType: "AiAssistRun",
      targetId: run.id,
      details: { projectId, reason },
      ipAddress: await clientIp(),
    });
  }

  try {
    if (!process.env["OPENROUTER_API_KEY"]) {
      throw new Error("PROVIDER_NOT_CONFIGURED");
    }
    const openrouter = createOpenRouter({
      apiKey: process.env["OPENROUTER_API_KEY"],
    });
    const result = streamText({
      model: openrouter(modelId),
      system,
      messages: await convertToModelMessages(messages),
      abortSignal: aborter.signal,
      onFinish: async ({ usage }) => {
        clearTimeout(timeout);
        const inputTokens = usage?.inputTokens ?? 0;
        const outputTokens = usage?.outputTokens ?? 0;
        await settle(inputTokens, outputTokens);
      },
      onError: async ({ error }) => {
        clearTimeout(timeout);
        await fail(
          error instanceof Error ? error.message.slice(0, 200) : "unknown",
        );
      },
      onAbort: async () => {
        clearTimeout(timeout);
        await fail("aborted");
      },
    });
    const modelStream = result.toUIMessageStream();
    const stream = createUIMessageStream({
      execute: ({ writer }) => {
        if (chips.length > 0) {
          writer.write({
            type: "data-project-sources",
            data: { sources: chips },
          });
        }
        writer.merge(modelStream);
      },
      onError: () =>
        "The assistant hit an error and the credit hold was released. Try again.",
    });
    return createUIMessageStreamResponse({ stream });
  } catch (error) {
    clearTimeout(timeout);
    const message = error instanceof Error ? error.message : "unknown";
    await fail(message.slice(0, 200));
    if (message === "PROVIDER_NOT_CONFIGURED") {
      return NextResponse.json(
        { error: "PROVIDER_NOT_CONFIGURED" },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: "PROVIDER_FAILURE" }, { status: 502 });
  }
}
