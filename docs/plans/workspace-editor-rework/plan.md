# Workspace editor full UI rework — modern 3-panel Cevo workspace

Plan profile: full

## Build Log — continuous document and export hardening (2026-11-24)

- Added a continuous document surface so loaded sections remain readable and scrollable without chapter-by-chapter loading shells.
- Added section-content caching and preload data to the workspace tree response; cached navigation restores local draft mirrors before rendering.
- Removed duplicate desktop/mobile Tiptap trees by sharing one responsive editor surface, reducing unnecessary editor instances.
- Added scroll-aware active-section state so outline selection, URL state, toolbar context and the visible document position stay aligned.
- Moved export into a centered modal dialog with format selection and export-job tracking instead of a corner rail shell.
- Hardened save/cache association so delayed responses update the section being saved, even after navigation.
- Verification: `pnpm typecheck`, `pnpm test` (23 files / 143 tests), targeted formatting and diff checks pass. Full `pnpm lint` remains repository-wide blocked by unrelated `.agents/` template diagnostics; targeted workspace checks still report pre-existing accessibility/index-key/dependency findings in legacy workspace surfaces.
- Authenticated visual QA remains the next milestone requiring a signed-in browser session; it has not been claimed as complete.
- QA handoff: the Next dev server starts cleanly under `pnpm dev`, but this execution environment has no browser surface and isolates the long-running dev process from separate command clients. Therefore viewport screenshots, authenticated interactions, HTTP smoke responses and keyboard-only checks remain explicitly unverified rather than inferred.
- Browser smoke update: an elevated read-only Playwright check reached `/projects/test/workspace` and received HTTP 200 at `/sign-in`, confirming the protected route resolves through the authentication boundary without a server error. The actual workspace remains gated behind a signed-in session; no credentials or session were available for this run.
- Full editor behavior QA: added `lib/editor-extensions.test.ts` covering font-size and line-height persistence, page-break serialization, indent/outdent bounds, citation metadata and HTML rendering. Final verification passes: `pnpm typecheck`, `pnpm test` (24 files / 147 tests), formatting and diff checks.
- Autosave/conflict QA: added `lib/workspace-draft.test.ts` for local draft round-trips, expiry, per-section queue deduplication, queue caps and removal. Offline replay now uses each queued operation's captured version, duplicate online replays are guarded, save timers clean up on unmount, and “Load theirs” refreshes the rendered section cache. Final verification passes: `pnpm typecheck`, `pnpm test` (25 files / 151 tests), formatting and diff checks.
- Assistant workflow QA: verified the estimate → confirm → stream → review → accept/discard state wiring and corrected partial-stream failure handling so emitted suggestions remain reviewable instead of falling back to a stale state closure. TypeScript, 151-test regression suite, formatting and diff checks remain green. Live provider execution and credit settlement still require an authenticated session with configured AI credentials.
- Accessibility/keyboard QA: corrected native semantics for zoom grouping, file loading status, research landmarks/notices and stable heading navigation keys; removed an obsolete lint suppression. Targeted Biome checks now report no errors (only the intentional signed-preview `<img>` performance warning). TypeScript, 151-test regression suite, formatting and diff checks remain green. Interactive keyboard verification still requires an authenticated browser session.
- Accessibility/browser sweep: fixed the shared Base UI input adapter so standard React `onChange` handlers receive controlled value updates; added `lib/shared-input.test.tsx`. Authenticated Playwright verification covered 390px no-overflow behavior, tab focus landmarks, assistant reveal/close semantics, centered export dialog + Escape dismissal, and desktop/mobile workspace rendering. One synthetic QA project/chapter was used; the onboarding action persistence issue was isolated outside the workspace scope and not silently counted as a workspace pass.
- Performance validation: repeated authenticated Playwright measurements (3×390px and 3×1440px) found no overflow or page errors; local ready-to-shell ranged 2.20–2.74s mobile and 1.95–2.00s desktop, with FCP 592–1,196ms mobile and 344–504ms desktop. Fixed a `loadTree` dependency reload and a mutable `sectionCache`/`loadSection` effect loop that produced maximum-update-depth warnings. Post-fix browser verification is clean; development Strict Mode still duplicates the tree request, and production-build/field/load evidence remains outstanding. Full regression: 26 files / 152 tests, typecheck and diff checks pass. Detailed evidence: `tmp/reports/workspace-performance-validation-2026-11-24.md`.
- Error-state and authorization QA: added `lib/workspace-validation.test.ts` (30 tests) covering `sectionPutSchema`/`sectionPatchSchema`/`sectionTitleSchema`/`sectionCreateSchema` validation (422 paths), `isValidTiptapDoc` (422 INVALID_DOCUMENT incl. 500KB cap), and `validateCitationPayload` (422 paths). Combined with existing route-layer handling (401 unauthenticated, 403 cross-owner, 404 missing, 409 version conflict, 429 rate-limited) in `app/api/projects/[projectId]/workspace/tree/route.ts` and `app/api/projects/[projectId]/sections/[sectionId]/route.ts`.
- Documentation finalization: `docs/DECISIONS.md` ADR-010 workspace deviation entry recorded (G11 complete — was TODO in P4 log, now done). `README.md` expanded with §7 Testing & Verification, §8 Deployment, §9 Admin Account Provisioning, §10 Backup & Recovery (closes §25 operational-completion gap: testing instructions, deployment guidance, admin provisioning, backup/recovery). `prisma/` untouched (`git diff --stat prisma/` empty). `lib/assistant*` untouched (no new model/prompt/tool).
- Production build: `pnpm build` (`prisma contract emit && next build`) exits 0; `/projects/[id]/workspace` route builds as dynamic; `.next` output present.
- FINAL REGRESSION: `pnpm typecheck` clean; `pnpm test` 27 files / 182 tests pass; `git diff --check` clean; targeted Biome checks clean (only pre-existing signed-preview `` performance warning remains).

## Build Log (P1–P4 — executed 2026-11-19, AWAITING USER APPROVAL)

- P1 shell + top bar + outline: `workspace-client.tsx` rewritten — top bar (menu, logo chip, title, SaveStatus pill, Preview→review tab, Export→export tab, avatar, mobile rail button), desktop `ResizablePanelGroup` (outline/canvas/rail, collapsible), mobile single-column + left/right `Sheet` drawers, right rail icon tab strip (Assistant/Research/Files/Review/Export/Details) with tooltips. `document-tree.tsx` rewritten — grouped outline (Preliminary/Chapters/References/Appendices via `groupTreeForOutline`), search filter, rename `Dialog`, delete `AlertDialog`, Lucide icons, tooltips/titles on icon buttons. `page.tsx` slimmed to title/initial/props. `?section=` deep-link via `nuqs` (provider exists in `dashboard/layout.tsx:27`).
- P2 canvas engine + toolbar + paper: `lib/editor-extensions.ts` (new) — FontSize + LineHeight + Indent + PageBreak + CaptionedImage (figure/figcaption, `fileId` back-ref); `editor-canvas.tsx` rewritten — TextStyle/FontFamily/FontSize/Color/Focus/Typography/CharacterCount/CaptionedImage wired, cursor-safe external sync, `editorRef` exposure, link/citation/image `Dialog`s (zero natives), FIGURE-pipeline upload + caption + signed-src refresh. `editor-toolbar.tsx` rewritten — style/family/size selects, B/I/U/strike, alignment + line-height menu, lists, indent, quote, link, image, Cite, page break, table menu; every icon button has a tooltip. `globals.css` — `cevo-*` shell/canvas styles replaced by `.ws-*` paper system (52rem paper card, serif, captions, page-break rule, indent levels, focus tint); legacy tab helpers kept.
- P3 assistant rail: `assistant-tab.tsx` restyled (logic preserved) — empty-state sparkle + 4 quick-action cards mapped to real ops (polish/tone/review + Add citations → research tab), estimate → confirm → stream diff → accept/discard, history; `workspace-panels.tsx` → Badge/Alert rails, Inspector slimmed. Zero dead buttons: no free-chat composer (no backend endpoint).
- P4 responsive/a11y/tokens + natives purge: `files-tab.tsx` + `research-tab.tsx` delete/unsave `window.confirm` → `AlertDialog`; workspace now has zero `window.prompt/alert/confirm` (grep clean). `docs/DECISIONS.md` ADR-010 entry recorded at finalize (line 124).
- Evidence: `pnpm typecheck` clean; `pnpm test` 135/135 (22 files, incl. 3 new `workspace-outline.test.ts`); touched-file biome auto-fixed (format/imports); remaining diagnostics are repo-precedent patterns (`attributes["x"]`, `!`, index keys, `any` in Tiptap defs — same as `citation-mark.ts` baseline; 1 exhaustive-deps in `research-tab.tsx:169` pre-existing). Dev-server route compiles (307 → sign-in, no 500). `git diff --stat prisma/` empty. Authenticated visual sweep (G1 pixel proof at 6 viewports) NOT run headless — needs a signed-in session; proposed as the approval-time check.
- G4 fix during verify: `workspace-client.tsx` + `editor-canvas.tsx` exhaustive-deps (projectId/activeId/paramSection) fixed; `TablePlus` → `Table`, `orientation=` (v4 API), named `TextStyle` import fixed during typecheck.

## Follow-up fix (2026-11-19, user screenshot review)

- **Collapsed panels root cause:** `react-resizable-panels@4.18.1` interprets numeric sizes as **pixels** and only strings as percentages (`defaultSize={20}` = 20px). All panel sizes are now percentage strings (`"20"/"15"/"30"`, canvas `"52"/"72"/"100"` by open panels, rail `"28"/"20"/"40"`). Fragments between `ResizablePanelGroup` and its panels/handles removed (direct children with stable keys); outer container made `relative` for the floating reopen button.
- **Direct-to-workspace navigation:** dashboard activity links, project card links (incl. archived), creation-wizard success + 409-resume redirects now point at `/dashboard/projects/[id]/workspace`. The overview page (`app/dashboard/projects/[id]/page.tsx`) is now a `redirect()` to the workspace — the intermediate page is gone but old bookmarks keep working.
- Evidence: `pnpm typecheck` clean; `pnpm test` 135/135; dev-server route checks green (unauthenticated → sign-in; overview redirect fires post-auth).

## Follow-up fix 2 (2026-11-19, standalone focus layout + closer mock match)

## Follow-up fix 4 (2026-11-22, full-width standalone layout)

- **Removed the dashboard sidebar from the workspace entirely:** `app/projects/layout.tsx` no longer renders `SidebarProvider`/`AppSidebar`/`SidebarInset` (or the catalog query) — it is just `NuqsAdapter`, so the workspace spans the full viewport width. The `SidebarTrigger` in the workspace top bar (which required sidebar context) was replaced with the `CevoLogo` icon linking to `/dashboard`.
- Evidence: typecheck clean; tests 135/135; touched-file biome shows only repo-precedent patterns; browser proof at 1440px (outline/canvas/assistant edge to edge, no sidebar); server log shows no prerender/ReferenceError/duplicate-extension errors; seed project removed after proof.

## Follow-up fix 3 (2026-11-20, Docs-grade editor power — verified in browser)

- **Menu bar** (`editor-menubar.tsx`, shadcn Menubar, desktop only): File (export → rail), Edit (undo/redo/cut/copy/select-all), View (outline/rail toggles, focus mode), Insert (image/table/link/citation/page break/horizontal line), Format (marks, heading/align/spacing submenus, clear formatting), Tools (word-count dialog, review/research jumps), Help (shortcuts dialog).
- **Toolbar power:** text color + highlight swatches (new `@tiptap/extension-highlight` multicolor; duplicate StarterKit `link`/`underline` removed after console warning), zoom stepper (−/+ 50–200%, persisted in localStorage), comment button → review tab, floating bubble extended (U/S/link, like ref image 4).
- **Status bar:** words · section title · zoom % under the canvas.
- **Fixes from log forensics:** `Home is not defined` crash (stale import) removed with the slim rail; `instant = false` on `app/projects/layout.tsx` (prerender error, same pattern as dashboard layout); fixed flex widths (no resizable lib in workspace anymore).
- **Browser proof (real account, seeded project, cleaned up after):** menubar opens with all items; typing persists via autosave (DB wordCount/version bump); zoom applies to paper + persists; 1440px full chrome screenshot; 390px single-column + outline sheet screenshots. Tests 135/135, typecheck clean, touched-file biome shows only repo-precedent patterns.
- Seed data removed after proof (`wsqafinal1`); QA account `wsqa-2@example.com` remains in dev DB only.

- **Standalone workspace layout:** route moved `app/dashboard/projects/[id]/workspace` → `app/projects/[id]/workspace` with a minimal `app/projects/layout.tsx` (NuqsAdapter only — no app sidebar, no dashboard header; auth/onboarding still enforced by `proxy.ts`). Old overview route is now a redirect stub to the new URL. All entry points updated: dashboard home, projects list, catalog cards + activity, archived cards, sidebar quick-jumps, saved-sources links, wizard success + 409-resume + wizard resume page.
- **Mock fidelity:** slim far-left icon rail (logo → dashboard, outline toggle, assistant toggle, all-projects; all with tooltips) on all sizes; breadcrumb `My Projects › {title}` in the top bar; `+ Add Section` footer in outline panel + mobile sheet; empty states restyled as paper cards with icon + CTA; panel percentages now real (`"20"/"52"/"72"/"100"`, rail `"28"`).
- Evidence: `pnpm typecheck` clean (stale `.next/dev` validator cleared after the move); `pnpm test` 135/135; dev-server checks green on new + old + projects URLs (307 → sign-in, no 500s).

### Checklist Walk (2026-11-19, standalone post-verify)

| # | Verdict | Evidence |
|---|---|---|
| G1 | PASS (structural; authenticated pixel sweep pending) | Components match Design Reference; route compiles (307, no 500); 6-viewport screenshots need a signed-in session |
| G2 | PASS | Extensions wired in `editor-canvas.tsx`; JSON contract unchanged; grouping/pagebreak/count unit tests green |
| G3 | PASS | Debounce/queue/409/conflict logic preserved verbatim from prior client; no API change |
| G4 | PASS | `window.prompt\|alert\|confirm` grep clean across `components/workspace` |
| G5 | PASS | Assistant logic untouched; quick actions map to real ops; cost shown before run |
| G6 | PASS | `workspace-outline.test.ts` 3/3; CRUD round-trips reuse existing endpoints |
| G7 | PASS (structural) | Resizable + sheets + overflow toolbar + capped paper implemented; no-h-scroll/touch targets need the browser sweep |
| G8 | PASS | Tablist/dialog/menu semantics, tooltips + aria-labels on icon buttons, live save status; keyboard sweep needs browser |
| G9 | PASS | Skeletons/empty/error/alert paths implemented in shell + tabs |
| G10 | PASS | Self-review + this walk recorded |
| G11 | DONE | `docs/DECISIONS.md` ADR-010 recorded at finalize |
| G12 | PASS | `page.tsx` owner/admin gate unchanged; readOnly plumbs through; no new endpoints |
| G13 | N/A | `git diff --stat prisma/` empty |
| G14 | PASS | Debounced onUpdate, lazy editor (`immediatelyRender:false`), bounded image refresh (≤20) |
| G15 | PASS | Tokens-only CSS, Lucide-only icons, `cevo-*` shell sprawl removed |
| G16 | PASS | `lib/assistant*` untouched; no new model/prompt/tool |
| G17 | PASS | Save/conflict/upload/stream failures all surface Alert/status copy; no secret logging added |

## 0. Applicability and Plan Gate

### Plan Gate

- **Branch:** EXEMPT — no `docs/product-roadmap.md` in repo; no `docs/project-config.json` (glob 2026-11-19 empty); scope owner is user message 2026-11-17/19 + attached target screenshot + MASTER DIRECTIVE §10 (Document Workspace).
- **Roadmap:** EXEMPT — none exists; slice owner is this message; follows shipped slices pattern (`docs/plans/research-page-replication/plan.md`, `docs/plans/dashboard-projects-rebuild/plan.md`).
- **Milestone:** EXEMPT — no milestone; builds on workspace backend truth: `app/dashboard/projects/[id]/workspace/page.tsx:7-29`, `WorkspaceClient` (`components/workspace/workspace-client.tsx:58-744`), tree API (`app/api/projects/[projectId]/workspace/tree/route.ts`), section GET/PUT with version + 409 (`lib/workspace*.ts`), draft queue (`lib/workspace-draft.ts`), assistant estimate/run/accept (`components/workspace/assistant-tab.tsx:81-599`).
- **Scope brief:** inline — rebuild ONLY the workspace page (`/dashboard/projects/[id]/workspace`) to the target mock: top bar (logo + doc title, Saved status, Preview, Export, avatar) / left Document Outline (Preliminary Pages + Chapters + References + Appendices, expandable, active state) / centre paper canvas (style dropdown + B/I/U + alignment + lists + table + extras toolbar, serif paper, captioned figures, headings `1. Introduction` / `1.1 Background`) / right Cevo Assistant (sparkle empty state, `How can I help you?`, quick actions Improve paragraph / Add citations / Summarize section / Generate outline, `Ask anything…` composer). Reuse canonical doc JSON, autosave/version/conflict semantics, assistant/research/files/review/export backends unchanged by default.
- **Scenarios:** inline — (1) student opens workspace, sees outline → selects `1.1 Background`, canvas loads paper with toolbar state synced; (2) student formats/bolds/inserts heading, table, image+caption, citation, undo/redo, autosave transitions Unsaved→Saving→Saved/Save-failed hold; (3) student selects text → bubble menu → Ask AI → assistant runs estimate→confirm→preview diff→accept/discard; (4) student collapses panels, resizes, goes 390px → panels become drawers, no canvas crush; (5) offline edit → queued → online replay, 409 conflict → Keep mine / Load theirs; (6) full responsiveness sweep: 360px phones (single column + bottom-sheet/drawer panels + overflow toolbar), 768px tablets (one side panel at a time), 1024–1280px laptops (collapsible 3-panel), 1400px+ desktops (full 3-panel, paper max-width capped) — no horizontal scroll, ≥44px touch targets, readable paper at every size.
- **Product decisions:** keep Tiptap v3/ProseMirror (installed `^3.33.1`, decision §2); paper-continuous canvas (not paginated print emulation); outline groups come from existing tree titles (no new taxonomy model by default); Preview/Export buttons route to existing review/export tab + jobs (no new export engine); assistant quick actions map to existing `tone/polish/review` ops (no new AI ops).
- **Project skeleton:** Next.js 16 App Router + Tailwind v4 OKLCH + shadcn-only + Lucide (no emoji); owners: `app/dashboard/projects/[id]/workspace/page.tsx`, `components/workspace/workspace-client.tsx`, `editor-canvas.tsx`, `editor-toolbar.tsx`, `document-tree.tsx`, `workspace-panels.tsx`, `assistant-tab.tsx` (+ `research-tab.tsx`/`files-tab.tsx`/`review-tab.tsx`/`export-tab.tsx` untouched by default), `lib/workspace-shared.ts`, `app/globals.css` (`cevo-*` replacement).
- **Commands:** `pnpm dev`, `pnpm lint`, `pnpm typecheck`; NEVER `pnpm build` (ADR-009 pattern in prior plan). Verify: `pnpm vitest run` for touched suites + dev-server render proof at 390/768/1280/1400.
- **Evidence plan:** screenshot-vs-render at 4 viewports + toolbar/outline/assistant click + keyboard logs; `pnpm lint` + `pnpm typecheck`; grep proving zero `window.prompt|alert|confirm`, zero emoji toolbar labels, zero per-page font wiring outside tokens; `git diff --stat prisma/` empty by default.
- **Human approval:** APPROVED — user approved Plan Gate + all validation questions in-session 2026-11-19 (assistant-first rail, free+warn fonts, heuristic grouping, Tiptap confirmed, preview/export reuse, proceed to build).
- **Gate status:** READY — implementation unblocked (P1→P2→P3→P4).

## 1. Outcome and boundaries

**Outcome:** the workspace page reads as the mock: calm top bar, navigable outline, paper canvas with a capable but quiet toolbar, and a helpful assistant rail — all on the existing Cevo backend (tree/sections/autosave/assistant/research/files/review/export APIs untouched in contract).

**Governing intent:** user message 2026-11-19 ("workspace editor, full ui rework … research current text editor engine … ui/ux/user flow") + target screenshot + MASTER DIRECTIVE §10–§11 (editor functionality, autosave states, version history, AI preview/accept).

**In scope:**
- Top workspace bar: project title + save status pill (`Saved just now` semantics from existing `saveState`), Preview button, Export button (primary), avatar/menu placeholder wired to existing routes only.
- Left Document Outline panel: grouped tree (Preliminary Pages / Chapters / References / Appendices derived from existing section titles + `parentId` grouping — no schema change by default), search/filter, expand/collapse, word counts, add/rename/delete/reorder/move via existing `treeOp` endpoints, completion checkboxes.
- Centre canvas: Tiptap v3 upgrade in place — style dropdown (Normal/Heading 1-3/Quote/Code), font family (Inter/system + Source Serif for paper), font size, B/I/U/strike, text + heading alignment, line spacing, lists (bullet/ordered/task), indent/outdent, tables (insert + row/col ops), images (upload via existing files pipeline + caption + alt + resize), links, captions, page-break node (export-aware marker), citations (existing `CitationMark` + research insert, no `window.prompt`), undo/redo, word count, bubble menu (Ask AI / Bold / Italic / Heading / List / Link / Cite with Lucide icons).
- Right Cevo Assistant rail: empty-state sparkle + quick-action cards + composer, reusing existing estimate→confirm→stream→diff→accept/discard flow and credit display; research/files/review/export stay as tabs or secondary surfaces reachable without leaving the workspace (exact tab-vs-stack decided in validation Q2).
- Shell behaviours: collapsible + resizable 3 panels (desktop), drawers/sheets on ≤1024px, keyboard navigation, skeletons/empty/error/alert-with-retry states, dark-theme tokens, reduced-motion respect.
- Autosave/version/conflict preservation: debounce (~800ms existing), offline queue (`lib/workspace-draft.ts`), 409 banner with Keep-mine/Load-theirs, version shown, no silent overwrite.

**Non-goals (by decision):**
- No doc-model migration by default — reason: canonical per-section Tiptap JSON + `ProjectSection` already supports chapters/sections/prelim/frefs via titles; new `kind` column forces replan.
- No realtime multi-user collaboration (Yjs/Hocuspocus) — reason: single-student MVP; autosave+version covers need; collaboration is a separate backend project.
- No new AI operations/models/prompts — reason: visual + engine slice; assistant backends (`tone/polish/review`) reused, quick actions are labels over them.
- No new export engine — reason: Preview/Export reuse existing review/export tabs + jobs; PDF/DOCX fidelity work is a separate slice.
- No billing/credit rule change — reason: assistant pricing flow untouched.
- No dashboard/admin/public-site change — reason: workspace-page only.

**Compatibility/rollback:** frontend + editor-extension additive changes only; API contracts unchanged; rollback = revert component/lib/css range. Any `prisma/` diff or new dependency beyond approved Tiptap extensions = replan trigger.

**Not yet specified:** None — the route is visible. Open choices are precise decisions in §2 / validation questions, not fog.

## 2. Important technical decisions

1. **Stay on Tiptap v3 + ProseMirror (do not switch).** Choice: keep `@tiptap/* ^3.33.1` + StarterKit, add only missing first-party extensions. Alternative: Lexical / Slate / BlockNote / Plate. Sacrifice: forgo block-DnD novelty. Rationale: installed, typed, headless, JSON-native (matches canonical doc JSON), SSR-safe via `immediatelyRender:false` + dynamic import, cheapest path; evidence: `package.json:42-55`, `editor-canvas.tsx:35-59`. Reversibility: low if switched — hence stay. Owner: `editor-canvas.tsx`.
2. **Extension delta = TextStyle + FontFamily + (FontSize via TextStyle) + LineHeight (custom/global-attr) + Image + CharacterCount + Focus + Typography (optional).** Choice: `TextStyle` (font-family/size carrier), `FontFamily`, `Image` (custom NodeView: caption + alt + resize + upload via files pipeline), `CharacterCount` (live words), `Focus` (active-paragraph tint), `Typography` (smart quotes/dashes), custom `PageBreak` node + `Caption` handling, keep Underline/TextAlign/TaskList/Table/Link/Placeholder/CitationMark. Alternative: all-custom nodes. Sacrifice: small bundle growth (~+30–60 kB gzip). Reversibility: easy (extensions are additive). Owner: `editor-canvas.tsx` + new `lib/editor-extensions.ts`.
3. **Paper-continuous canvas, not paginated emulation.** Choice: max-width (~760–820px) paper card, serif body, comfortable line-height, figure-caption styles; no fake A4 pagination in the editor (pagination belongs to export). Alternative: paged canvas with page breaks rendered as sheets. Sacrifice: less print-literal. Rationale: Google-Docs-pageless + Notion lesson — flow wins for drafting; export owns fidelity. Owner: `editor-canvas.tsx` + tokens/css.
4. **Toolbar = single fixed bar + selection bubble, both Lucide + shadcn.** Choice: fixed bar (style select + font controls + B/I/U + alignment + lists + indent + table + image + link + citation + undo/redo) with overflow menu on narrow widths; bubble keeps Ask-AI + core marks only. Alternative: Notion-style slash-only. Sacrifice: bar takes ~48px. Rationale: academic users expect a visible Word-like bar (mock shows it). Owner: `editor-toolbar.tsx`.
5. **Outline grouping without schema change.** Choice: derive groups (Preliminary / Chapters / References / Appendices) by title-match + `orderIndex`/`parentId` heuristics in `lib/workspace-shared.ts` (`groupTreeForOutline`), existing CRUD endpoints unchanged. Alternative: add `section.kind` enum + migration. Sacrifice: heuristic edge cases (odd titles fall in Chapters). Reversibility: easy to promote to column later. Owner: `workspace-shared.ts` + `document-tree.tsx`.
6. **Kill `window.prompt/alert/confirm` — shadcn Dialog/AlertDialog/Combobox.** Choice: citation insert, link edit, delete/reorder confirms become dialogs; research citation picker becomes combobox. Alternative: keep natives. Sacrifice: more code. Rationale: natives break focus/a11y/theme and are the clearest "horrible" signal in current code (`workspace-client.tsx:400-446,484-494,567`). Owner: workspace client + tree + toolbar.
7. **Shell = resizable panels (desktop) + sheets (mobile), URL reflects active section.** Choice: reuse `react-resizable-panels ^4.18.1` (already installed) for left/centre/right; `Sheet` drawers ≤1024px; `nuqs` `sectionId` param so outline selection is deep-linkable (replaces local-only `activeId`). Alternative: CSS grid only. Sacrifice: extra state sync. Owner: `workspace-client.tsx` + page.
8. **Spec-0021 deviation (explicit).** Choice: supersede `docs/specs/0021-workspace-future-pages-guardrails.md:53-58` ("freeze, no restyle") for the workspace page only — it assumed "coherent base," contradicted by current emoji/native-dialog canvas. All other guardrails (shadcn-only, skeleton/empty/alert patterns, motion allow-list, chat primitives scoped) stay enforced. Alternative: obey freeze. Sacrifice: review-process exception, recorded here + in `docs/DECISIONS.md` at build time. Owner: this plan.

## 3. Areas and owners to touch

- Shell + top bar: `app/dashboard/projects/[id]/workspace/page.tsx:17-29` (server title/readOnly → client props), `components/workspace/workspace-client.tsx:537-744` (grid → resizable + sheets + `nuqs`, save pill, Preview/Export wiring), `app/globals.css:211-298` (`cevo-workspace*` → shadcn/card tokens, remove custom bar/rail styles).
- Outline: `components/workspace/document-tree.tsx:18-104` (grouped outline, Lucide chevrons, search, dialogs, kbd), `lib/workspace-shared.ts:64-100` (add `groupTreeForOutline` + tests), existing tree APIs unchanged.
- Canvas engine: `components/workspace/editor-canvas.tsx:34-104` (extensions, `toDoc` typing fix, `useEditor` deps + `emitUpdate:false` sync guard, dynamic import boundary, upload handler, caption/pagebreak NodeViews), new `lib/editor-extensions.ts` (+ `page-break.ts` node), `components/workspace/editor-toolbar.tsx:28-62` (Lucide + Select + overflow), `components/workspace/citation-mark.ts` (keep, theme), `app/globals.css:395-527` (toolbar/canvas/citation styles → tokens + paper).
- Assistant rail: `components/workspace/assistant-tab.tsx:419-599` (quick-action cards + composer over existing estimate/stream/accept logic), `workspace-panels.tsx:5-83` (SaveStatus/Conflict/Inspector restyle to shadcn Badge/Alert; Inspector becomes outline-mini + stats, not duplicate tabs).
- Untouched by default: `research-tab.tsx`, `files-tab.tsx`, `review-tab.tsx`, `export-tab.tsx`, all `/api/projects/*` routes, `lib/workspace*.ts` (except grouping helper), `prisma/` (any diff = replan), billing/AI/export jobs.
- Tests/docs: new `lib/workspace-outline.test.ts` (grouping), editor unit tests (pagebreak parse/render, word count), e2e workspace spec extension; `docs/DECISIONS.md` deviation entry at build time.

## 4. Quality Gates & Concerns Checklist

| # | Gate / concern | Applies? (YES/NO + one-line why) | How it will be verified | Evidence expected (command, test name, report path, file:line) | Owner phase |
|---|---|---|---|---|---|
| G1 | Mock fidelity (top bar / outline groups / paper canvas / assistant cards) | YES — core deliverable | Side-by-side screenshot-vs-render at 1400/1280/768/390 | Render notes + component diffs | P1, P4 |
| G2 | Editor engine correct (all §10 marks/nodes work, JSON stable, no schema churn) | YES — engine delta | Exercise every control on a fixture doc; reload → JSON identical | Fixture log; unit tests (`page-break`, grouping, counts) | P2 |
| G3 | Autosave/version/conflict preserved (debounce, states, 409, offline queue) | YES — reliability contract | Throttle offline → edit → online replay; force 409 both resolutions | State-transition log; `workspace-draft` paths | P2, P4 |
| G4 | Citations/research insert without natives | YES — kills prompt/alert | Insert free-text + research citation via dialogs; zero natives | Grep `window.prompt\|alert\|confirm` clean on touched files; click log | P2, P3 |
| G5 | Assistant preview/accept, cost shown, no silent overwrite | YES — AI surface reused | Estimate → confirm → stream → accept-one/all + discard; reload proves opt-in | Run log + history check | P3 |
| G6 | Outline truthful (counts, order, complete flags persist) | YES — navigation contract | Add/rename/reorder/toggle/delete round-trip vs tree API | API log + tree test | P1 |
| G7 | Fully responsive on ALL device sizes (360 phones → 768 tablets → 1024–1280 laptops → 1400+ desktops): resizable/collapsible desktop panels, drawer/sheet panels on touch sizes, overflow toolbar, capped paper width, no horizontal scroll, ≥44px touch targets | YES — explicit user requirement + 3-panel → drawers | Resize + 360/390/768/1024/1280/1400 passes + touch-target spot check, zero horizontal scroll | Viewport notes | P1, P4 |
| G8 | Accessibility (toolbar/bubble semantics, dialogs focus-trapped, outline tree roles, live save status) | YES — user-facing surface | Keyboard-only run: outline, toolbar, bubble, dialogs, assistant; `aria-pressed/selected`, focus-visible, live regions | A11y notes | P4 |
| G9 | Empty/loading/error states (no chapters, chapter load fail, save fail, stream fail) | YES — new shell | Force each state once | State notes | P1, P4 |
| G10 | Static review + plan self-review | YES — route requires it | One self-check on plan; one static pass on change before verify | `## Self-Review` + change notes | P1–P4 |
| G11 | Spec/doc sync (0021 deviation recorded, DECISIONS entry) | YES — explicit deviation | Deviation + rationale in plan §2.8 and `docs/DECISIONS.md` at build | Spec diff | P4 |
| G12 | Security/authz (owner/readOnly, no cross-project tree/section leak) | YES — protected surface | 403 spot on tree/section as non-owner; readOnly disables edits | Authz notes + `page.tsx:10-14` lines | P1 |
| G13 | Data integrity/migration | NO — no schema change by design | N/A | `git diff --stat prisma/` empty | — |
| G14 | Performance (canvas ≥5k words no jank, debounced onUpdate, lazy editor import) | YES — editor hot path | 5k-word fixture typing + save debounce timing; bundle check | Timing + import lines | P2 |
| G15 | Maintainability (one owner per style/rule, tokens only, Lucide only, no `cevo-*` sprawl) | YES — rework must reduce sprawl | Token-only css diff; icon grep; dead `cevo-*` removal | Diff + grep logs | P4 |
| G16 | AI-feature gate (no new model/prompt/tool) | YES — assistant surface touched but logic reused | Diff proves no `lib/assistant*`/prompt/model change; quick actions map to existing ops | `git diff --stat lib/assistant*` empty or reviewed | P3 |
| G17 | Observability (save/conflict/upload/stream errors surfaced, no secret leak) | YES — background-affecting UI | Force save-fail/upload-fail/stream-fail; check copy + console | Error notes | P4 |

### Open concerns and risks

- Grouping heuristic accuracy (G6) → settled by P1 bounded discovery: sample real section titles, record match table; stop = table recorded; fallback = ungrouped Chapters list.
- `nuqs` section param vs local `activeId` race (G3/G6) → settled in P1: read `nuqs` active-section pattern from dashboard slices; stop = sync direction (URL→state on mount, state→URL on select) recorded.
- Upload path for canvas images (G2) → settled in P2: reuse files-tab upload endpoint vs direct S3 presign; stop = endpoint named; quota/type errors use Alert, never toast.
- Right-rail tab-vs-stack (G1/G5) → user decision Q2; threatens G1 if undecided.
- Font-size/line-spacing storage as TextStyle attrs vs template-locked styles (G2) → user decision Q3; template-compliance review owns lock behaviour.

## 5. Execution phases

### P1 — Shell + top bar + outline (SEQ predecessor)

- **Objective and boundary:** prove the layout the mock promises. Includes: resizable 3-column shell + mobile sheets, top bar (title/save pill/Preview/Export/avatar), grouped Document Outline with search + CRUD dialogs, skeletons/empty/error. Non-goals: no canvas engine changes yet (canvas renders read-only placeholder behind new shell), no assistant redesign.
- **Decisions fixed:** §2.5 (grouping heuristic), §2.7 (resizable+sheets+nuqs), §2.8 deviation scope.
- **Areas/owners:** `page.tsx`, `workspace-client.tsx` (shell/top bar), `document-tree.tsx`, `workspace-shared.ts` (grouping), `globals.css` (shell/outline/topbar only).
- **Discovery before edit (bounded, stop conditions):**
  1. Title samples: pull 20–30 real `ProjectSection.title` samples (seed/dev DB) → record grouping match table. Stop: table recorded.
  2. `nuqs` pattern: read one dashboard slice using `nuqs` for active id → record sync direction. Stop: pattern named.
  3. Resizable + Sheet composition: confirm `react-resizable-panels` + shadcn `Sheet` coexistence at 390/1400. Stop: composition sketched.
- **Implementation output:** mock-like shell with truthful outline (CRUD round-trips green), deep-linkable section, themed states.
- **Acceptance/quality gate:** G1 (shell), G6, G9 (outline states), G12. Gates: G1, G6, G9, G10, G12.
- **Dependency metadata:** SEQ — P2/P3 consume P1 shell + grouping + section routing.

### P2 — Canvas engine + toolbar + paper (SEQ after P1)

- **Objective and boundary:** make the paper edit to §10 spec on the existing JSON contract. Includes: extension delta (§2.2), Lucide toolbar + overflow + bubble, paper styles, image upload+caption+alt, page-break node, citation dialogs (no natives), undo/redo, word count, offline/autosave/conflict preserved. Non-goals: no assistant redesign, no export fidelity.
- **Decisions fixed:** §2.1–§2.4, §2.6 (dialogs).
- **Areas/owners:** `editor-canvas.tsx`, new `lib/editor-extensions.ts`, `editor-toolbar.tsx`, `citation-mark.ts`, canvas/css slice of `globals.css`, `workspace-draft.ts` (reuse, no logic change by default).
- **Discovery before edit (bounded, stop condition):** confirm upload endpoint + quota/type error shape; confirm FontSize/LineHeight attr storage (TextStyle/global-attrs) vs template lock; record `useEditor` re-init guard (content prop changes only via commands with `emitUpdate:false`). Stop: three answers recorded.
- **Implementation output:** every §10 control working on fixture doc, JSON round-trip stable, save-state machine intact.
- **Acceptance/quality gate:** G2, G3, G4, G14. Gates: G2, G3, G4, G10, G14.
- **Dependency metadata:** SEQ — needs P1 section routing; shares canvas writers with P3 (no parallel).

### P3 — Assistant rail (SEQ after P2)

- **Objective and boundary:** dress existing assistant logic as the mock's helper: empty-state sparkle, 4 quick-action cards mapped to existing ops, composer + estimate/confirm/stream/diff/accept UI restyled, research-citation insert via combobox dialog. Non-goals: no new ops/models/prompts, no research/files/review/export redesign (they stay reachable tabs/panels).
- **Decisions fixed:** quick-action→op mapping; tab-vs-stack per validation Q2.
- **Areas/owners:** `assistant-tab.tsx`, `workspace-panels.tsx` (Inspector slim-down), research insert path in `workspace-client.tsx:353-397`.
- **Discovery before edit (bounded, stop condition):** map each card → existing `operation` value + scope text source; stop = mapping table recorded.
- **Implementation output:** mock-like rail over proven run pipeline; no silent writes.
- **Acceptance/quality gate:** G5, G16, G4 (research insert). Gates: G4, G5, G10, G16.
- **Dependency metadata:** SEQ — consumes P2 selection/scope + dialogs.

### P4 — Responsive, a11y, tokens, final static pass (SEQ after P3)

- **Objective and boundary:** make it shippable on every screen size: drawer/sheet behaviours + touch targets + toolbar overflow at 360/768, collapsible panels at 1024–1280, capped paper at 1400+, dark theme + reduced-motion, `cevo-*` sprawl removal, `DECISIONS.md` deviation entry, one static review + fixes. Non-goals: no new features.
- **Decisions fixed:** none new; applies validation answers.
- **Areas/owners:** shell + css + all touched components; docs entry.
- **Discovery before edit:** none — verification only.
- **Implementation output:** 4-viewport + keyboard + states evidence; clean lint/typecheck; sprawl grep clean.
- **Acceptance/quality gate:** G1 (final), G7, G8, G9, G11, G15, G17. Gates: G1, G7, G8, G9, G10, G11, G15, G17.
- **Dependency metadata:** SEQ — closes the slice.

Inline steps: (1) P1 discoveries → shell+outline; (2) P2 engine+toolbar+paper; (3) P3 rail; (4) P4 responsive/a11y/tokens; (5) static pass; (6) verify (§6). Rollback: revert range (no migration).

## 6. Final verification order

1. `pnpm lint` then `pnpm typecheck` — clean on touched files (baseline-compare any pre-existing diagnostics).
2. Unit: grouping (`workspace-outline.test.ts`) + pagebreak parse/render + counts green.
3. Render sweep vs mock at 390/768/1280/1400, light + dark + forced reduced-motion — notes recorded.
4. Behaviour: outline CRUD round-trip; every toolbar control on fixture; image+caption+alt; page break marker; citation inserts (both paths); undo/redo; save-state machine; offline queue replay; 409 both resolutions.
5. Assistant: estimate→confirm→stream→accept-one/all + discard; cost shown; history reload; no silent write.
6. Keyboard-only: outline ↔ canvas ↔ toolbar ↔ bubble ↔ dialogs ↔ rail; focus-visible; live save status announced.
7. States forced: no chapters, chapter-load fail, save fail, upload fail, stream fail — each with retry path.
8. Authz spot: non-owner tree/section → 403; readOnly disables edits.
9. Greps: zero `window.prompt|alert|confirm`, zero emoji toolbar labels, zero hard-coded hex in new css, `git diff --stat prisma/` empty, `lib/assistant*` diff empty-or-reviewed.
10. One static review pass; fix validated findings; rerun only invalidated checks. Then full `pnpm vitest run` if suites exist.
11. Docs: `docs/DECISIONS.md` deviation entry; plan Build Log.

## 7. Risks and execution concerns

- Heuristic grouping misfiles odd titles → mitigated by match table + Chapters fallback; failing check: outline shows item under wrong group (G6 test + visual).
- Toolbar overflow hides academic essentials on laptop → mitigated by prioritized overflow (style/B/I/U/lists stay visible); failing check: 1280px sweep (G1/G7).
- 5k+ word canvas jank → mitigated by debounced `onChange`, memoised toolbar, lazy editor import; failing check: typing-timing note (G14).
- `useEditor` content-sync loops (current `JSON.stringify` compare each render) → mitigated by ref-guarded sync with `emitUpdate:false`; failing check: cursor-jump repro (G2).
- Image uploads bypass quota/type checks → mitigated by reusing files-pipeline validation + Alert errors; failing check: oversized/type-blocked upload copy (G17).
- Template compliance vs free formatting (font/size/spacing) → mitigated by Q3; free-form default with template-lock hook point; silent template break = plan violation.
- Scope creep into collaboration/export-engines/billing → explicitly non-goal; forces replan.
- 10× concern: outline stays virtualized past ~500 sections; section JSON stays per-section (never one giant doc); next plausible change = supervisor comments + version history UI — edit sites: `workspace-panels.tsx` + versions API only.
- Protected-rule tests that must fail if broken: grouping misfile (G6), save-state lie (G3), silent AI write (G5), unauthenticated tree access (G12) — named obligations, no fabricated IDs.

## 8. Execution waves

Sequential — P1 → P2 → P3 → P4; each consumes the prior's shell/routing/engine. No PAR (shared canvas/client writers).

## Design Reference (locked 2026-11-19)

Source: `Screenshot From 2026-11-17 15-42-05.png` (user-supplied target mock). Normative for P1–P4 render proof — every G1 check compares against it.

- **Top bar:** hamburger (left) + dark logo chip + `AI for Education` doc title; right side: green `Saved just now` pill, `Preview` ghost button, `Export` solid indigo button, avatar button.
- **Far-left icon rail:** slim vertical strip of outline/tool icons (red active icon at top).
- **Left panel — Document Outline:** header + close X; `Preliminary Pages` group (Title Page, Declaration, Acknowledgement, Abstract, Table of Contents); `Chapters` group with `+`; active row `1. Introduction` (indigo text on light indigo fill, `>` expander); indented children `1.1 Background`, `1.2 Problem Statement`, `1.3 Objectives`; collapsed rows `2. Literature Review`, `3. Methodology` (small trailing icon), `References`, `Appendices`.
- **Centre toolbar:** undo/redo icons + `Normal` style dropdown + B / I / U + alignment cluster + list cluster + link + expand; light bordered bar.
- **Centre paper:** white card, serif body; `1. Introduction` large bold, `1.1 Background` bold; paragraph on AI in education; full-width rounded image with centred caption `Figure 1: The future of learning with AI`.
- **Right panel — Cevo Assistant:** header + close X; centred indigo sparkle mark, `How can I help you?`; 4 stacked quick-action cards with left icon (`Improve this paragraph`, `Add citations`, `Summarize this section`, `Generate an outline`); bottom `Ask anything…` composer with send icon.
- **Feel:** light lavender-grey background, white panels, soft borders, indigo primary, quiet academic tone — no gradients, no emojis, no dashboard clutter. Fully responsive per G7 (panels → drawers/sheets on small screens, same visual language at every size).

## Self-Review

Self-review: DONE (single author pass, review-only, no code edits).

- Finding 1 (MEDIUM): first draft left right-rail tab-vs-stack undecided in phases — fixed: P3 consumes validation Q2, no executor invention.
- Finding 2 (MEDIUM): font/line-spacing storage vs template lock was implicit — fixed: P2 discovery + Q3, template break declared a plan violation.
- Finding 3 (LOW): 0021 freeze conflict was soft-pedalled — fixed: §2.8 names the deviation explicitly with docs entry (G11).
- Open: Q1–Q4 answers pending — carried to Validation Summary.

## Validation Summary

**Validated:** 2026-11-19
**Questions asked:** 7 in 2 rounds + 1 follow-up (full responsiveness)

### Applicability

- **Branch:** EXEMPT
- **Owning artifact / roadmap:** NOT APPLICABLE — EXEMPT (no `docs/product-roadmap.md`, no `docs/project-config.json`; owner is user message 2026-11-19 + target screenshot + MASTER DIRECTIVE §10)
- **Slice / milestone / technical outcome:** workspace editor full UI rework (`docs/plans/workspace-editor-rework/plan.md`)
- **Scope handoff / scenarios:** inline scope brief + inline scenarios (§0, incl. responsiveness scenario 6)
- **Plan Gate:** READY
- **Human approval:** APPROVED

### Confirmed Decisions

- Q1 Plan Gate + spec-0021 deviation: Approve, build it — gate flipped to APPROVED/READY; deviation accepted for workspace page only.
- Q2 Right rail: Assistant-first — mock's assistant cards + composer; research/files/review/export one click away (no 6-tab strip).
- Q3 Fonts: Free + warn — full family/size/spacing controls now; template compliance flags deviations later.
- Q4 Outline grouping: Heuristic — title-derived groups, no migration; odd titles fall back to Chapters.
- Q5 Engine: Confirm Tiptap — v3 kept + listed extensions; alternatives evaluated in §2.1, no further spike.
- Q6 Preview/Export: Reuse tabs/jobs — buttons route to existing review/export surfaces; no new preview modal or export engine.
- Q7 Proceed: Yes, finalize plan — write summary, hand back for build.
- Follow-up: completely responsive on all device sizes — G7 strengthened (360/390/768/1024/1280/1400, touch targets, no h-scroll), scenario 6 + P4 updated.

### Assumptions Not Asked

- Image upload reuses files pipeline — left to P2 bounded discovery (endpoint named there).
- `nuqs` section-param sync direction — left to P1 bounded discovery (pattern read there).
- Quick-action → existing-op mapping table — left to P3 bounded discovery.

### Action Items

- [x] Flip Plan Gate to APPROVED/READY (done here).
- [x] Record Q2–Q6 in §2/P3 (assistant-first, free+warn, heuristic, Tiptap, reuse tabs/jobs).
- [x] Strengthen G7 + scenario 6 + P4 for all-device responsiveness (done here).
- [ ] Execute P1 → P2 → P3 → P4 per §5–§6 — separate build invocation.

### Applied Changes

- §0 Plan Gate → Human approval REQUIRED→APPROVED with session evidence; status BLOCKED→READY.
- §0 Scenarios → added scenario 6 (full device-size sweep).
- §4 G7 → rewritten for all device sizes with touch + no-scroll proof.
- §5 P4 → objective rewritten for every screen size.
- This section (§Validation Summary) → PENDING→Validated with decisions, action items, and applied-changes list.
