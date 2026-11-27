# Workspace editor experience — document-grade redesign

Plan profile: full

## Build Log

- **Initial slice (2026-11-24):** Export now opens as a centered, focus-managed Dialog using the existing background export jobs; the old export rail remains available only as an internal compatibility path. The workspace tree response now includes bounded section document payloads, and the client caches them so section switches can avoid a second fetch/loading shell. This is groundwork, not the final continuous-document surface.
- **Continuous surface slice (2026-11-24):** The workspace now renders cached sections in one scrollable document surface with section anchors and active-section navigation. Only the active section owns editing and the shared toolbar; surrounding sections remain visible for reading. This preserves the existing per-section save/version contract while the surface is validated against real project sizes.
- **Tooltip rule:** use tooltips for icon-only, unfamiliar, or destructive controls; do not add hover labels to visible text actions or every toolbar item. Each tooltip must supplement an accessible name rather than replace it.

## Plan Gate

- **Branch:** EXEMPT — this is an isolated workspace product slice; no `docs/product-roadmap.md` or `docs/project-config.json` is present.
- **Roadmap:** EXEMPT — scope is the user's explicit workspace request and supplied visual references.
- **Milestone:** EXEMPT — no roadmap milestone; this supersedes the earlier workspace visual pass with a document-grade experience slice.
- **Scope brief:** inline — make the workspace feel like a modern document editor inspired by the supplied Google Docs/Gemini and export-modal references: continuous document view, stable outline, responsive toolbars/menus, contextual assistant, fast section navigation, and a true centered export modal.
- **Scenarios:** inline — (1) open a project and see the document structure plus the whole available document in one scrollable canvas; (2) select a chapter/outline item and jump locally without tearing down the editor or showing a full loading state; (3) format text through responsive toolbar, menubar, selects, bubble menu, keyboard shortcuts, and editor state indicators; (4) close/open outline and assistant without leaving orphaned rails or losing context; (5) open Export and receive a centered modal with overlay, focus management, sticky actions, format/status/history controls, and responsive mobile behavior; (6) edit across sections, autosave locally/server-side, recover from network interruption, and preserve version/conflict semantics; (7) use the workspace at 360px, 768px, 1024px, 1280px, and 1440px without horizontal overflow or inaccessible controls.
- **Product decisions:** visual references are the design authority; preserve Cevo tokens and shadcn/Lucide conventions; keep Tiptap/ProseMirror as the editor engine; move from one-section-at-a-time presentation toward a document-level canvas with preloaded section content; keep canonical persistence compatible with current per-section records unless bounded discovery proves a document aggregate is necessary; export is a real modal, not a side rail; no unrelated route redesign.
- **Project skeleton:** Next.js 16 App Router, Tiptap 3, Tailwind v4, shadcn/Base UI primitives, existing `ProjectSection` records and workspace endpoints; likely owners are `workspace-client.tsx`, `editor-canvas.tsx`, `editor-toolbar.tsx`, `editor-menubar.tsx`, `document-tree.tsx`, `export-tab.tsx`, `app/globals.css`, and workspace API/lib modules.
- **Commands:** `pnpm lint`, `pnpm typecheck`, `pnpm test`, and authenticated browser/screenshot checks; run `pnpm build` only if the executor confirms the repository's current build prerequisite is available.
- **Evidence plan:** reference-image audit, architecture note, interaction/state matrix, desktop/mobile screenshot set, keyboard/focus inspection, measured section-switch and initial-load timings, autosave/conflict regression evidence, and export modal behavior proof.
- **Human approval:** REQUIRED — this is a new broad scope beyond the already-approved assistant rail patch.
- **Gate status:** BLOCKED until the user approves the document-level architecture and phased scope.

## 1. Outcome and boundaries

**Outcome:** Cevo's workspace becomes a dependable academic writing environment rather than a collection of tabbed panels: the document is continuously readable and navigable, the editor chrome behaves like a coherent system, state remains visible and truthful, and export feels like a deliberate modal workflow.

**In scope:**

- Recompose the workspace shell around a stable document editor: top bar, outline, canvas, contextual assistant, and responsive panel behavior.
- Replace section-switch teardown/loading with document-level preloading and local navigation. The preferred first implementation is one scrollable document surface backed by the existing section records, with bounded discovery to decide between one composite Tiptap document and multiple coordinated editor instances.
- Preserve per-section canonical JSON, versioning, drafts, conflict handling, and ownership unless an explicit migration is approved.
- Improve the editor chrome as a system: menubar, formatting toolbar, selects/popovers, overflow behavior, contextual bubble menu, keyboard shortcuts, active/disabled states, save status, word count, zoom, and selection state.
- Make outline navigation truthful and fast: hierarchy, active section tracking, expand/collapse, current-location highlighting, completion, search, and scroll-to-section behavior.
- Redesign assistant placement and reveal/close behavior to match the approved interaction: contextual, non-blocking, responsive, and state-preserving.
- Replace the export side-rail experience with a centered modal using the existing export jobs and APIs. Include format selection, active-job progress, retry/download states, history, errors, focus trapping, escape/outside dismissal rules, and mobile layout.
- Add consistent loading, empty, error, offline, saving, saved, conflict, and processing states without unnecessary page-level remounts or repeated loading shells.
- Validate accessibility, reduced motion, keyboard navigation, touch targets, and responsive behavior.

**Non-goals:**

- No public-site, dashboard, admin, billing, or research-page redesign.
- No real-time multi-user collaboration or Yjs/Hocuspocus adoption in this slice.
- No new AI models, prompts, providers, or credit rules.
- No silent removal of existing document content or automatic schema migration without a separate approved migration plan.
- No fake pagination guarantee in the editor; print pagination remains an export concern unless the reference audit proves a bounded preview requirement.

**Compatibility/rollback boundary:** UI and client orchestration may change, but existing section APIs, ownership rules, autosave semantics, and export job contracts remain compatible. Any Prisma migration, destructive content transform, new collaboration backend, or new external dependency is a re-plan trigger.

**Not yet specified:**

- Whether a single composite Tiptap document or coordinated per-section editors gives the best trade-off for cross-section selection, memory, autosave boundaries, and navigation. The executor must run a bounded spike against representative project sizes and stop at a documented recommendation.
- Whether the reference's paper canvas needs visible page-break previews or only continuous reading. Resolve during the visual/print discovery phase using current export output and the supplied references.
- Exact modal export information architecture (single-step format picker versus format tabs plus job history). Resolve by mapping existing export states and the reference modal before implementation.

## 2. Important technical decisions

1. **Keep Tiptap 3/ProseMirror.** Tiptap is already installed and is a headless ProseMirror-based editor with the required extension surface. Alternatives such as Lexical, Slate, or BlockNote would increase migration and document-serialization risk. Tiptap's current content commands support JSON initialization and controlled `setContent`, but repeated replacement must be guarded to avoid cursor and latency regressions. Reversible only with material migration cost. Owner: editor contract.
2. **Use a document-level reading model while preserving section persistence.** Preload section metadata/content in one bounded workspace data request or server payload, then maintain section identity, save version, and local draft boundaries. The likely MVP is a composite scroll surface that keeps section boundaries explicit and scroll-linked to the outline. Alternative is retaining one active editor and prefetching adjacent sections; that improves memory but fails the “whole document viewable” requirement. Owner: workspace data/client orchestration.
3. **Prefer responsive composition over shrinking controls.** Desktop uses outline + canvas + assistant; tablet uses one auxiliary panel at a time; mobile uses drawers/sheets and overflow menus. This follows the supplied editor references and the project's existing responsive primitives. Owner: workspace shell and toolbar.
4. **Export becomes a centered modal.** Use the existing shadcn/Base UI Dialog semantics: inert backdrop, focus management, accessible title/description, sticky footer/actions, scrollable body, and responsive adaptation. The export jobs remain background work; the modal is only the presentation and control surface. Owner: export UI.
5. **No blind “fast” claims.** Measure initial document hydration, section navigation, keystroke-to-local-update, autosave confirmation, and export modal open time using representative content. Optimize measured work at the owner rather than adding speculative caching or background complexity. Owner: performance verification.

## 3. Areas and owners to touch

- `components/workspace/workspace-client.tsx` — document orchestration, panel state, preloading, scroll/outline synchronization, stable editor lifecycle, top-bar state.
- `components/workspace/editor-canvas.tsx` and new document-surface/editor coordination code if needed — continuous content rendering, selection, editor lifecycle, focus, scroll anchors, and local update events.
- `components/workspace/editor-toolbar.tsx` and `components/workspace/editor-menubar.tsx` — coherent command groups, responsive overflow, state synchronization, keyboard affordances, and menus/selects.
- `components/workspace/document-tree.tsx` — outline navigation, active section tracking, search, expansion, and scroll-to-content behavior.
- `components/workspace/assistant-tab.tsx` and shell rail/sheet code — contextual assistant presentation only; preserve AI behavior and safeguards.
- `components/workspace/export-tab.tsx` plus existing `components/ui/dialog.tsx` — modal export presentation, job status, retry/download/history, focus and responsive states.
- `app/globals.css` — document surface, toolbar/menu/modal tokens and responsive styles, constrained by the existing design system.
- `lib/workspace.ts`, `lib/workspace-shared.ts`, related workspace API routes — only where batch/preload/scroll metadata or section-save coordination requires it.
- Workspace tests, e2e/browser evidence, and `docs/DECISIONS.md` — behavior contracts, performance evidence, and architecture decisions.
- No Prisma changes unless the bounded document-model discovery proves the existing `ProjectSection` contract cannot support the required continuous view.

## Quality Gates & Concerns Checklist

| # | Gate / concern | Applies? (YES/NO + one-line why) | How it will be verified | Evidence expected (command, test name, report path, file:line) | Owner phase |
| --- | --- | --- | --- | --- | --- |
| G1 | Visual fidelity to supplied workspace references | YES — the redesign is reference-led | Side-by-side screenshots at required desktop/mobile widths | Reference audit + screenshot set | P2/P4 |
| G2 | Continuous whole-document reading and navigation | YES — explicit requirement | Open representative project, scroll across sections, click outline targets, confirm no section teardown/full reload | Browser trace + interaction test | P2 |
| G3 | Data/persistence compatibility | YES — current content is stored per section with versioned saves | Edit multiple sections, autosave, reload, verify JSON/version/word counts and drafts | Workspace persistence tests + API evidence | P2/P4 |
| G4 | No user-visible latency regressions | YES — user explicitly rejects repeated loading and latency | Measure initial hydration, section jump, typing responsiveness, modal open; set target budgets in discovery | Timing report with representative document sizes | P2/P4 |
| G5 | Editor command/state synchronization | YES — menus, toolbars, selects, bubble actions, and active state are core | Keyboard and pointer sweep for marks, headings, alignment, lists, tables, links, citations, undo/redo, zoom | Focused editor tests + browser notes | P3 |
| G6 | Responsive layout and touch usability | YES — references and request require responsive bars/panels | Check 360/390/768/1024/1280/1440 widths, no horizontal scroll, touch targets and overflow menus | Screenshot matrix + a11y notes | P3/P4 |
| G7 | Export modal correctness and accessibility | YES — export must be a real modal | Open/close/escape/outside click, focus trap, scroll body, sticky footer, queued/processing/failed/ready states, mobile layout | Export modal tests + browser evidence | P4 |
| G8 | Truthful loading/error/offline/conflict states | YES — avoid misleading remounts and false saved states | Simulate slow/failing fetch, offline edit, 409 conflict, export failure; inspect copy and recovery actions | State matrix + regression tests | P2/P4 |
| G9 | AI safeguards remain intact | YES — assistant stays in the workspace | Confirm no silent apply, explicit accept/discard, context follows current selection/section, no model/prompt changes | Assistant regression tests + diff review | P4 |
| G10 | Security/ownership boundaries | YES — preloading more content increases blast radius | Cross-owner project/section access checks; batch endpoint must enforce the same project ownership | Authorization tests + route review | P2 |
| G11 | Accessibility and keyboard navigation | YES — dense editor chrome can easily become inaccessible | Keyboard-only traversal, focus visibility, names/roles/states, reduced motion, dialog semantics | Accessibility report + test evidence | P3/P4 |
| G12 | Performance at 10× document size | YES — whole-document rendering can grow expensive | Test representative and 10× content/section counts; inspect editor updates, memory, DOM size, and scroll stability | Performance report and threshold decision | P2/P4 |
| G13 | Public/API/data migration compatibility | YES — existing persistence and export APIs are active contracts | Diff review and contract tests; no schema/API changes without explicit decision | `git diff`, API tests, migration review | All |
| G14 | New AI feature/model/prompt work | NO — only presentation/context plumbing is planned | Confirm AI provider/prompt files are unchanged | Diff inspection | P4 |
| G15 | Collaboration backend | NO — real-time multi-user editing is explicitly deferred | Confirm no Yjs/Hocuspocus/provider work | Diff inspection | P2 |

### Open concerns and risks

- A continuous surface may require a new document aggregate or a composite editor schema. Resolve with a time-boxed spike using current section JSON, not an immediate migration. If cross-section selection or a single editor causes unacceptable save/conflict complexity, keep persistence per section and use coordinated editors.
- Preloading all content may expose too much data or hurt memory for unusually large projects. Add server ownership checks, bounded payloads, content-size thresholds, and an explicit fallback strategy before claiming whole-document support.
- Tiptap `setContent` replaces the document; careless synchronization can reset the cursor or create latency. Guard external updates by identity/version and avoid calling `setContent` on every state change.
- The current export UI is a side-rail tab and the existing export job lifecycle is asynchronous. The modal must represent queued/processing/failed/ready states without pretending the file is immediately available.
- The reference images are visual inspiration, not permission to copy proprietary assets or exact branding. Replicate interaction hierarchy and composition using Cevo tokens and existing icons.

## 4. Execution phases

### P1 — Reference, architecture, and measurement baseline

**Objective and boundary:** translate the supplied images into a workspace design specification and establish current behavior/performance baselines. No production code changes.

**Discovery:** audit all supplied screenshots; inventory current editor commands, panel states, section APIs, export states, and existing tests; measure current initial load and section switch behavior with representative data. Run the bounded composite-editor versus coordinated-editor spike if needed.

**Output:** `docs` design/interaction decision record, state matrix, reference mapping, performance budget candidates, and an explicit document-surface recommendation.

**Acceptance/gates:** G1, G2, G4, G12, G13.

**Dependency:** SEQ — all implementation phases depend on these decisions.

### P2 — Document model and continuous workspace surface

**Objective and boundary:** remove section-switch teardown from the primary writing flow while preserving canonical per-section persistence and authorization.

**Output:** preloaded document structure, stable section anchors, outline-to-scroll synchronization, local draft/version ownership, guarded save coordination, and fast recovery/error states.

**Discovery before edit:** confirm batch payload size, project ownership behavior, section ordering, empty sections, images, citations, and conflict behavior. Stop for re-planning if a schema migration is required.

**Acceptance/gates:** G2, G3, G4, G8, G10, G12, G13.

**Dependency:** SEQ after P1.

### P3 — Editor chrome and responsive interaction system

**Objective and boundary:** make menus, bars, selects, bubble actions, keyboard shortcuts, and responsive overflow feel like one coherent editor system.

**Output:** grouped menubar, responsive toolbar, state-synced controls, selection/bubble actions, stable focus/keyboard behavior, document status indicators, and responsive outline/assistant controls.

**Discovery before edit:** compare every existing control against the reference hierarchy and project primitive standard; identify duplicate actions and settle which actions are always visible versus overflowed at each breakpoint.

**Acceptance/gates:** G1, G5, G6, G11, G13.

**Dependency:** SEQ after P2.

### P4 — Export modal and final workspace polish

**Objective and boundary:** replace the export rail presentation with a real modal and complete the visual/state polish across assistant, outline, canvas, and status surfaces.

**Output:** centered accessible export modal, sticky footer/actions, format/job history states, responsive mobile modal/drawer behavior, loading/error/empty states, and screenshot-level visual refinement.

**Discovery before edit:** map existing export API responses and job polling to modal states; confirm Dialog/Drawer semantics and close behavior using the project's primitives.

**Acceptance/gates:** G1, G6, G7, G8, G9, G11, G12, G13.

**Dependency:** SEQ after P3.

## 5. Final verification order

1. Reconcile the final design decisions against the supplied screenshots and this plan; confirm no scope drift.
2. Run static checks useful to the touched code: lint/format validation and `pnpm typecheck`.
3. Perform one whole-change static review with tests deferred: state ownership, authorization, editor lifecycle, no cursor clobbering, no false saved state, no modal focus leaks, and no duplicated controls.
4. Run the full affected test suite once after the static review; add focused tests during the phase that changes each behavior.
5. Run authenticated browser verification at 360/390/768/1024/1280/1440px covering continuous scroll, outline jumps, editor actions, assistant open/close, toolbar overflow, modal export lifecycle, keyboard navigation, and failure/offline states.
6. Run performance proof on representative and 10× documents; record measured results and any fallback threshold.
7. Reconcile code, tests, docs, generated surfaces, and decision records. Any migration or API contract change must be separately approved before completion.

## 6. Risks and execution concerns

- **Document size:** a single massive ProseMirror document can increase transaction/render cost. The planned fallback is coordinated editors or bounded virtualization, not an unmeasured “load everything” implementation.
- **Cross-section edits:** one editor simplifies reading but complicates per-section autosave and conflict semantics. The data contract must remain explicit about which section owns each write.
- **State continuity:** switching sections must not reset assistant context, selection state, save status, or scroll position unexpectedly.
- **Modal export:** the export modal must not make background job processing look synchronous or hide failures behind a loading spinner.
- **Responsive chrome:** every toolbar action cannot remain visible at mobile widths. Overflow grouping must be based on task frequency and keyboard alternatives, not arbitrary hiding.
- **10× growth:** prove document-size thresholds, DOM/editor update cost, payload size, and memory before adding more preloading or rich features.
- **Next plausible change:** comments/track changes will likely touch selection, document identity, and assistant suggestions; keep editor state and document boundaries modular so those features do not require another shell rewrite.

## 7. Execution waves

Sequential — architecture, document state, editor chrome, and export presentation share the same workspace surface and verification evidence.

## Self-Review

Self-review: completed manually because the dedicated `$why-review` tool is unavailable in this environment. Checked for: document-level requirement coverage, preservation of existing per-section persistence, explicit latency/performance proof, export modal behavior, responsive/accessibility gates, AI/security boundaries, and verify-last ordering. No plan change required.

## Validation Summary

Validation: PENDING — this new full workspace scope requires user approval before implementation. No code was changed in this planning pass.
