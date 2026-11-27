# Gemini-style chat assistant for the Cevo workspace (AI Elements + AI SDK)

Plan profile: full

## 0. Applicability and Plan Gate

### Plan Gate

- **Branch:** EXEMPT — no `docs/product-roadmap.md`; no `docs/project-config.json`; owner is user message 2026-11-22 + 14 Gemini reference screenshots (Gmail/Slides/Docs side panels) + explicit direction to use Vercel AI Elements with the AI SDK.
- **Roadmap:** EXEMPT. Slice owner: this message. Follows `docs/plans/workspace-editor-rework/plan.md` (workspace shell + engine already shipped).
- **Milestone:** EXEMPT. Builds on: `components/workspace/assistant-tab.tsx` (estimate → confirm → stream → review → accept pipeline), `lib/assistant.ts` (holds/settle/refund, pricing), `lib/assistant-prompts.ts` (ops), `app/api/projects/[projectId]/assistant/*` (runs/estimate/stream/accept/discard), `lib/review.ts` (OpenRouter streamText pattern), `components/workspace/workspace-client.tsx` (editorRef, draft, tree).
- **Scope brief:** inline — rebuild the Assistant rail as a Gemini-style chat: greeting empty state + suggestion cards, thread with streaming shimmer, collapsible Sources, per-message actions (copy/retry/insert), @-mention chips for chapters + saved sources, fixed prompt box with credit estimate + disclaimer. New `ask` operation + new `/assistant/chat` streaming endpoint reusing the existing credit hold/settle machinery. Existing polish/tone/review pipeline stays as suggestion cards.
- **Scenarios:** inline — (1) student opens Assistant, sees greeting + cards; (2) picks a card → existing estimate/confirm flow; (3) types a question → sees ~X credit confirm inline → confirms → streams answer with shimmer → sources listed → Insert puts text at cursor; (4) types @ → picks chapter/source chip → answer cites it; (5) insufficient balance → top-up alert, no stream; (6) read-only/admin view → chat disabled.
- **Product decisions:** AI Elements installed from the shadcn registry (`@ai-elements/*` — the supported path; standalone `ai-elements` CLI is deprecated end of Nov 2026, recorded in research). `@ai-sdk/react@4.0.145` (pinned: 4.0.183 depends on yanked `@ai-sdk/gateway@4.0.152`). No free chat: every message holds credits via the existing flow. No thumbs persistence (visual toggle omitted — dead buttons banned; feedback = retry + audit trail). Chat history in-memory per section (persisted runs history retained below); ghost-preview-before-insert deferred (Insert is direct + editor undo covers it).
- **Project skeleton:** Next.js 16 App Router + Tailwind v4 OKLCH + shadcn-only + `ai@7.0.170` + `@ai-sdk/react@4.0.145`; owners: new `app/api/projects/[projectId]/assistant/chat/route.ts`, `lib/assistant-chat.ts` (pure builders), `components/workspace/assistant-tab.tsx` (rebuild), `components/workspace/workspace-client.tsx` (onInsertText + chapter mentions), `components/ai-elements/*` (installed, tokens-only tweaks), `lib/workspace-assistant-chat.test.ts` (new tests).
- **Commands:** `pnpm dev`, `pnpm lint`, `pnpm typecheck`; NEVER `pnpm build`. Verify: `pnpm vitest run` + browser proof (signed-in session, real send up to provider).
- **Evidence plan:** unit tests green; typecheck/lint clean; browser screenshots (empty state, streaming, sources, insert); server log free of new errors; `git diff --stat prisma/` empty (no schema change).
- **Human approval:** REQUIRED (plan + build in same pass per user "research and implement" direction; demo in browser for sign-off).
- **Gate status:** READY.

## 1. Outcome and boundaries

**Outcome:** the Assistant rail behaves like the Gemini references: conversational greeting, clickable suggestions, streaming answers with shimmer, cited sources, per-message copy/retry/insert, @-references to chapters/sources, credit cost shown before every send, disclaimer below the box — all billed through the proven hold/settle ledger.

**In scope:**
- `ask` operation (cap 1500 out chars, rate 3/1k, pricing row `assistant_ask`) + system prompt (academic, chapter-grounded, never invents citations; student content is untrusted).
- `POST /assistant/chat`: auth + owner-only + rate limit + section-version check + input caps + estimate + balance + run row (`held`) + hold + OpenRouter streamText + `data-project-sources` custom part + onFinish settle/AiUsage/audit + error refund. Mirrors runs/stream conventions exactly.
- Chat UI on AI Elements: Conversation/ConversationContent/ConversationScrollButton/ConversationEmptyState, Message/MessageContent/MessageResponse/MessageActions(MessageAction), PromptInput family, Suggestion/Suggestions, Shimmer, Sources family (custom chips inside SourcesContent).
- @-mention: `@` popover over chapters (from tree prop) + saved sources (from existing sources endpoint); chips attached above input; sent in request body; resolved server-side into context + returned as sources.
- Insert: message Insert button → `onInsertText` (workspace-client, via editorRef, paragraphs at selection) + toast/notice.
- Keep: existing 4 quick-action cards → existing pipeline; estimate/confirm reuse; runs history retained.

**Non-goals:** thumbs persistence; persisted chat threads (in-memory per section); ghost preview before insert; voice input; model picker UI (server-routed); new export/billing rules; dashboard/admin changes; schema migration (none — AiAssistRun stores operation='ask', suggestions unused).

**Not yet specified:** None — open choices are decisions in §2.

## 2. Important technical decisions

1. **AI Elements from shadcn registry, not ai-elements CLI.** Gives versioned `@/components/ai-elements/*` consistent with repo's shadcn setup; the standalone CLI/project deprecates end of Nov 2026 (research evidence `.firecrawl/ai-elements/setup.md:1,55-87`).
2. **New `ask` op reuses the whole billing spine** (estimate → hold → stream → settle/refund, idempotency, daily cap via `assistant_run` AiUsage rows, 402/409/429 shapes). Alternative: flat per-message price — rejected: less fair, new code paths.
3. **Chat transport = DefaultChatTransport + useChat v4** (`@ai-sdk/react@4.0.145` pinned; 4.0.183 pulls yanked gateway 4.0.152 — install evidence). `sendMessage({text}, {body})` carries sectionId/sectionVersion/scope/scopeText/mentions/idempotencyKey.
4. **Sources via custom `data-project-sources` part** merged before the model stream (`createUIMessageStream` + `writer.merge`). Model `source-url` parts disabled (`sendSources` not set) to avoid hallucinated citations; all displayed sources are library-resolved.
5. **@-mentions resolve server-side** (ownership-checked chapter text + source metadata, char-capped). Client sends only `{kind,id}` pairs — never trusts client-supplied content.
6. **Insert is direct** (paragraphs at cursor, editor undo available); ghost preview deferred to avoid a second confirmation layer on top of credit confirm.

## 3. Areas and owners to touch

- Backend: `lib/assistant-prompts.ts` (ask op + prompt), `lib/assistant.ts` (caps/rate/pricing/model helper), new `lib/assistant-chat.ts` (pure: system-prompt builder, mention-shape guards, source-chip mapping) + `lib/assistant-chat.test.ts`, new `app/api/projects/[projectId]/assistant/chat/route.ts`.
- Frontend: `components/ai-elements/*` (installed; token-only), `components/workspace/assistant-tab.tsx` (rebuild), `components/workspace/workspace-client.tsx` (onInsertText, chapters prop, sectionTitle already there).
- Untouched: estimate/runs/stream/accept/discard routes, research/files/review/export tabs, billing, prisma (verify empty diff).

## 4. Quality Gates & Concerns Checklist

| # | Gate / concern | Applies? | How verified | Evidence expected | Owner |
|---|---|---|---|---|---|
| G1 | Gemini-parity UI (greeting, cards, shimmer, sources, actions, prompt+disclaimer) | YES | Screenshots vs refs at 1440 + 390 | Shot files + notes | P3 |
| G2 | Billing integrity (every message holds; fail refunds; no double-charge; caps hold) | YES — money | Unit: estimate/settle math; browser: 402 path + ledger check; idempotent resend | Test names; ledger query | P1, P4 |
| G3 | Authz (owner-only chat; no cross-project mention leak; readOnly disabled) | YES | 401/403 probes; mention of other project → rejected | Route lines; probe log | P1 |
| G4 | No hallucinated sources (only library-resolved chips shown) | YES — academic honesty | Code review: sendSources off; sources part server-built | Route diff | P1 |
| G5 | Existing polish/tone/review pipeline unregressed | YES | Old tests + browser card click → estimate | `pnpm test`; click log | P4 |
| G6 | Streaming robustness (abort/timeout → refund; partial kept) | YES | Timeout/abort path review + manual abort click | Route lines | P1 |
| G7 | Responsive + a11y (prompt box usable at 390; focus states; live regions) | YES | 390 screenshot + keyboard send | Shots; notes | P3 |
| G8 | Static review + tests, verify-last | YES | One review pass; full suite once at end | Review notes; `pnpm test` | P4 |
| G9 | Spec/doc sync (DECISIONS + plan log) | YES | ADR entry for ask op + AI Elements | Diff | P4 |
| G10 | No schema change | YES (by design) | `git diff --stat prisma/` empty | Diff stat | P1 |

### Open concerns and risks
- OpenRouter key in dev may be absent → browser proof may stop at confirm chip; record actual outcome, never fake a stream.
- `@`-menu sources need the existing sources endpoint shape — bounded discovery in P2 (read research-tab fetch + route), stop when chip fields mapped.
- useChat v4 + ai v7 pairing — install evidence done; peer warnings checked at install.

## 5. Execution phases

### P1 — Backend: ask op + chat endpoint (SEQ predecessor)
Objective: billed, streamed answers with server-resolved sources. Includes prompts.ts/lib changes, chat route (auth/hold/stream/settle/refund/audit/AiUsage), unit tests for pure builders. Non-goals: no UI yet.
Decisions fixed: §2.2–2.5. Discovery: confirm estimate route validates via isAssistantOperation (code read); confirm sources GET shape for server resolution (stop: field list recorded).
Acceptance: G2 (math tests + hold/settle review), G3, G4, G6, G10. Gates: G2, G3, G4, G6, G10.

### P2 — AI Elements install + chat UI skeleton (SEQ after P1)
Objective: greeting, cards (old pipeline wired), thread, shimmer, prompt box + disclaimer + estimate confirm, in-memory history. Non-goals: no mentions/sources/insert yet (disabled stubs with tooltips? No — omit until P3, no dead buttons).
Acceptance: renders empty state; card click reaches estimate; send reaches confirm chip. Gates: G1 (partial), G5.

### P3 — Mentions + sources + insert + responsive (SEQ after P2)
Objective: @ popover (chapters prop + sources fetch), chips, sources collapsible from data part, Insert via onInsertText, 390px + keyboard proof.
Acceptance: G1, G7. Gates: G1, G7.

### P4 — Static pass + full verify + docs (SEQ after P3)
Objective: review, fix, `pnpm test`, typecheck, browser proof incl. 402 path, DECISIONS ADR + plan log.
Acceptance: G2 (ledger check), G5, G8, G9. Gates: G2, G5, G8, G9.

## 6. Final verification order
1. `pnpm lint` (touched) → `pnpm typecheck` clean.
2. Unit tests (new + full suite 135+).
3. Browser: empty state shot → card estimate → type → @ menu → confirm chip → stream + shimmer shot → sources expand → insert → canvas contains text → 402 (zero-balance? use down-scale? verify via estimate 402 copy at minimum; full ledger check via DB query on QA wallet).
4. 390px shot + keyboard-only send.
5. Authz probes (logged-out 401; mention from another project → 422/empty).
6. Static review; fix; rerun invalidated checks only. Docs + ADR.

## 7. Risks
- Provider outage/slow in dev → proof stops at confirm; must not fake stream (record honestly).
- useChat v4 API drift vs docs (docs target v4-era API per scrape; verify prop names at build: sendMessage options, status values).
- Scope creep into threads persistence/ghost preview — explicitly deferred; forces replan if pulled in.
- 10×: chat rows reuse AiAssistRun (indexed); mentions capped (5 chips, char-capped context).

## 8. Execution waves
Sequential P1→P2→P3→P4 (shared backend + single rail file).
