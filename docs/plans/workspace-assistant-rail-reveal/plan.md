# Workspace assistant rail — focused reveal and distraction cleanup

Plan profile: light — XS/S

## Plan Gate

- **Branch:** EXEMPT — this is an isolated workspace UI refinement with no product-roadmap file or project-config.json present.
- **Roadmap:** EXEMPT — no roadmap artifact; scope is the user's explicit workspace-only request.
- **Milestone:** EXEMPT — no milestone; this is a follow-up slice on the existing workspace implementation and prior workspace rework plan.
- **Scope brief:** inline — remove non-essential assistant empty/history/review messaging, make the open-panel control an `X`, remove the persistent rail when closed, and provide one intentional top-bar action after Export to reopen the assistant.
- **Scenarios:** inline — (1) assistant open: top bar shows Export then an accessible assistant close `X`; (2) assistant close: the entire assistant rail/strip/header disappears and the editor expands without a leftover icon rail or placeholder; (3) assistant reopen: top-bar action restores the assistant with the current section/context; (4) assistant empty state: no History empty copy and no persistent AI-draft disclaimer compete with the chat; (5) mobile/tablet: the same open/reopen semantics work through the existing right-side sheet.
- **Product decisions:** remove History empty-state copy and the always-visible AI-draft disclaimer from the chat presentation; preserve the underlying run/history and explicit accept/discard behavior; show a single top-bar `Ask Cevo` action only while the assistant is closed; remove the top-bar assistant action while open and place the `X` at the assistant container's top-right; do not add a floating bubble or new assistant workflow.
- **Project skeleton:** existing Next.js 16 App Router, Tailwind v4 tokens, shadcn primitives, Lucide icons; likely owners are `components/workspace/assistant-tab.tsx` and `components/workspace/workspace-client.tsx`; exact edit sites remain an execution discovery obligation.
- **Commands:** `pnpm lint`, `pnpm typecheck`, `pnpm test`, plus authenticated browser screenshots at desktop and mobile widths; no database or migration commands expected.
- **Evidence plan:** screenshot comparison using the supplied references, DOM/accessibility inspection of open and closed states, grep/inspection proving the removed copy is not rendered in the assistant panel, and workspace regression tests.
- **Human approval:** APPROVED — user approved the plan in-session before implementation.
- **Gate status:** READY — implementation completed within the approved workspace-only boundary.

## 1. Outcome and boundaries

**Outcome:** The Cevo workspace assistant becomes a quiet, intentional tool: closed by default or closable without leaving a persistent remnant, reopened from one clear top-bar action, and free of distracting empty-state/history disclaimers.

**In scope:**

- Remove the visible `History / No runs yet...` presentation from the assistant chat UI when there are no runs; do not delete or change stored history, pagination, or run loading.
- Remove the always-present `AI draft: review every change. Nothing applies on its own.` presentation from the chat UI; preserve the actual explicit accept/discard safeguards and any contextual warning shown during a real draft/review state.
- Replace the open desktop rail's top-bar/rail toggle affordance with an `X` close icon, with an accessible label and tooltip.
- When the assistant is closed, remove its rail/tab strip/header/placeholder surface entirely and allow the editor layout to reclaim the space.
- Add one intentional assistant reveal action immediately after Export in the workspace top bar. The plan recommends a compact button labeled `Ask Cevo` on wider screens and icon-plus-tooltip on narrow screens, using the existing sparkle identity and clear accessible naming.
- Preserve the existing assistant context, AI estimate/confirm/stream/diff/accept/discard flow, credit accounting, and mobile sheet behavior.
- Keep the change limited to the workspace page and its assistant presentation.

**Non-goals:**

- No AI prompt/model/provider changes.
- No history data deletion or API changes.
- No redesign of research, files, review, export, document tree, or editor toolbar surfaces.
- No floating assistant bubble, persistent bottom-right launcher, or new chat mode; those add visual competition and are not required by the supplied screenshots.

**Assumptions:** The screenshot pair represents the intended closed/open desktop states. The existing `rightOpen`, `rightTab`, `mobileRailOpen`, and `AssistantTab` state model remains sufficient; if execution finds that a shared rail strip is structurally required by research/files/review/export, the executor must preserve those surfaces while removing only the assistant-specific remnant.

**Compatibility/rollback:** UI-only and reversible by reverting the touched workspace components. Any API, database, AI prompt, credit, or non-workspace route change is out of scope and requires re-planning.

**Not yet specified:** Exact button copy and whether the top-bar action uses icon-only or icon-plus-label at each breakpoint. Execution should compare the existing top-bar width constraints and settle this within the recommended `Ask Cevo` responsive pattern; it must not introduce a second launcher.

## 2. Important technical decisions

1. **One top-bar reveal action after Export.** Choice: `Ask Cevo` with the existing sparkle icon, compact outline treatment, and tooltip/accessible label only while the assistant is closed; alternative: floating bottom-corner launcher or persistent rail icon. Trade-off: slightly more top-bar width, but stronger discoverability and no canvas obstruction. Reversible: yes. Owner: `workspace-client.tsx`.
2. **Open-state close action is owned by the assistant container.** Choice: one `X` at the assistant panel header's top-right, with `Close assistant` semantics, while the top bar shows no assistant action; alternative: top-bar close or generic panel glyph. Trade-off: the close control is visually tied to the thing it closes and the top bar stays calm. Reversible: yes. Owner: workspace shell.
3. **Closed state removes all assistant remnants.** Choice: no rail strip, placeholder, or assistant header remains after close; alternative: retain a thin rail icon. Trade-off: reopen is only via top bar, but the canvas gains clean space and matches the request. Reversible: yes. Owner: workspace shell layout.
4. **Remove distracting copy, preserve safety behavior.** Choice: remove only empty/history and always-on disclaimer copy; retain real draft review controls and explicit application semantics. Alternative: remove the whole review/history area. Trade-off: slightly less explanatory copy, but no loss of data integrity or user control. Reversible: yes. Owner: `assistant-tab.tsx`.

## 3. Areas and owners to touch

- `components/workspace/workspace-client.tsx` — top-bar reveal action, desktop close control, closed/open layout behavior, and mobile sheet trigger semantics.
- `components/workspace/assistant-tab.tsx` — remove the two distracting static/empty messages while preserving assistant runs, suggestions, and explicit acceptance behavior.
- `components/workspace/editor-canvas.tsx` / `components/workspace/editor-menubar.tsx` — inspect only; update only if the current editor panel-toggle callback or menu label becomes misleading after the shell change.
- `docs/DECISIONS.md` — record the focused interaction decision if the implementation changes the prior “slim rail” decision.
- Workspace tests and browser evidence — add or update assertions for open/closed states, copy removal, and accessible controls.
- No API, Prisma, AI prompt, billing, or export owners should be touched.

## Quality Gates & Concerns Checklist

| # | Gate / concern | Applies? (YES/NO + one-line why) | How it will be verified | Evidence expected (command, test name, report path, file:line) | Owner phase |
| --- | --- | --- | --- | --- | --- |
| G1 | Screenshot fidelity to supplied open/closed references | YES — the request is visual and state-specific | Authenticated screenshots at desktop and mobile widths compared with the two supplied references | Render screenshots + comparison notes | P1 |
| G2 | Closed state has no assistant remnants | YES — explicit user requirement | Toggle assistant closed, inspect DOM/layout, confirm canvas reclaim and no assistant strip/header/placeholder | Browser evidence and component assertion | P1 |
| G3 | Open/close control semantics are clear and accessible | YES — controls change and need keyboard/screen-reader affordances | Keyboard focus/click sweep; inspect accessible names, tooltip, `aria-expanded`/state | Accessibility notes + test assertion | P1 |
| G4 | Distracting copy is absent without removing safety behavior | YES — copy removal must not weaken explicit review/acceptance | Render empty state and active draft state; inspect accept/discard and draft state behavior | Assistant UI test + grep/DOM evidence | P1 |
| G5 | Existing assistant context and persistence remain intact | YES — assistant backend behavior is preserved | Existing assistant tests plus open assistant after section changes and verify current section context remains | `pnpm test`, focused assistant/workspace tests | P1 |
| G6 | Responsive behavior remains usable | YES — desktop rail and mobile sheet have different owners | Browser checks at 390px, 768px, 1280px, and 1440px; no horizontal overflow | Screenshot set + responsive notes | P1 |
| G7 | No unrelated scope or contract changes | YES — workspace-only request | Review diff for route/API/Prisma/AI/billing changes | `git diff --stat`, touched-file review | P1 |
| G8 | Static and full verification | YES — UI behavior change | Run lint/typecheck, then full tests after static review | Command output and final report | P1 |
| G9 | New AI feature/model/prompt work | NO — no model call, prompt, retrieval, or AI behavior changes planned | Confirm no AI implementation or prompt files changed | Diff inspection | P1 |
| G10 | Data migration/rollback | NO — no persisted schema or API contract changes planned | Confirm no Prisma/migration/API changes | Diff inspection | P1 |

### Open concerns and risks

- The current shell uses both a desktop right rail and a mobile right sheet; execution must verify that removing the closed-state rail does not strand research/files/review/export access. Settle by tracing `rightTab`, `railBody`, and the mobile sheet before editing; stop and re-plan only if those surfaces require a separate persistent launcher.
- The existing prior workspace plan approved a slim rail. This request intentionally supersedes that local UI choice for the assistant closed state; record the narrower exception in `docs/DECISIONS.md` if implementation proceeds.
- The supplied screenshots are local references, not a runnable acceptance environment. Use them for visual direction, then prove behavior in the authenticated workspace at the listed viewports.

## 4. Execution phases

### P1 — Assistant presentation and shell interaction cleanup

**Objective and boundary:** implement the focused workspace-only interaction change: remove distracting assistant copy, make the open-state control an `X`, remove closed-state remnants, and add the single post-Export reveal action. No backend or AI logic changes.

**Decisions already fixed:** G1–G8; Tiptap/editor content, autosave, assistant runs, credits, and explicit draft acceptance remain unchanged.

**Areas/owners:** `workspace-client.tsx`, `assistant-tab.tsx`, with bounded inspection of `editor-canvas.tsx` and `editor-menubar.tsx`; tests and `docs/DECISIONS.md` only if required by the final diff.

**Discovery before edit:** trace all `rightOpen`/`mobileRailOpen`/`rightTab` consumers and confirm whether non-assistant rail tabs remain reachable when closed. Stop and revise the plan if the shell cannot satisfy “no remnants” without changing unrelated navigation.

**Implementation output:** a clean closed editor state; an open assistant with a single, obvious `X`; a single top-bar `Ask Cevo` reveal action after Export; assistant chat without the two distracting static messages; preserved active draft safeguards.

**Acceptance/quality gates:** G1, G2, G3, G4, G5, G6, G7.

**Dependency metadata:** SEQ — one shared shell owns the state and must be verified as a whole.

## 5. Final verification order

1. Review the final diff for the workspace-only boundary and confirm no AI/data/API changes.
2. Run static checks: `pnpm lint` and `pnpm typecheck`.
3. Perform one whole-change static UI review, including accessibility names, focus order, empty/active/error states, and responsive layout.
4. Run the full affected test suite once with `pnpm test`; add focused assertions during P1 if existing coverage does not prove the new state transitions.
5. Run authenticated browser proof at 390px, 768px, 1280px, and 1440px: open assistant, close with `X`, verify no remnants, reopen from post-Export action, verify empty assistant copy is gone, and verify an active draft still shows explicit review controls.
6. Reconcile implementation, tests, documentation, and the decision record; if the final diff reveals a contract or route change, stop and re-plan.

## 6. Risks and execution concerns

- **Discoverability risk:** removing the rail entirely makes the top-bar action the only entry point. Mitigation: use `Ask Cevo` text on desktop, a recognizable sparkle icon with tooltip/accessible name on narrow widths, and keep its position immediately after Export.
- **State risk:** a close action could accidentally reset the assistant. The assistant should remain mounted or preserve its existing state according to current behavior unless the current shell proves unmounting is required; no conversation/history data should be lost merely by hiding the panel.
- **Responsive risk:** the mobile sheet currently has a decorative `X` in the title. Replace it with one real close control, not two competing controls.
- **10× growth:** the top bar can accumulate more actions as the workspace grows. Keep the assistant reveal as one labeled action and do not add another rail-specific launcher; if the top bar becomes crowded, the next change belongs in a documented action-group decision.
- **Named regression proof:** the workspace state test should fail if closing leaves an assistant surface, if the reveal control is missing, or if the active draft loses explicit accept/discard controls.

## 7. Execution waves

Sequential — shared state and shell ownership require one implementation and verification wave.

## Self-Review

Self-review: completed manually because the dedicated `$why-review` tool is unavailable in this environment. The plan was checked for: workspace-only scope, preservation of AI safety behavior, explicit responsive/open/closed scenarios, no-new-AI boundary, user-visible accessibility gates, and verify-last ordering. No findings requiring a plan change remain.

## Validation Summary

**Validated:** 2026-11-24

### Applicability

- **Branch:** EXEMPT
- **Plan Gate:** READY
- **Human approval:** APPROVED

### Confirmed decisions

- Use one post-Export assistant action: `Ask Cevo` when closed and an icon-only `X` when open.
- Remove closed-state assistant remnants and preserve the underlying assistant run/history and explicit review controls.
- Keep the change limited to the workspace shell and assistant presentation.

### Verification evidence

- `pnpm typecheck` passed.
- `pnpm test` passed: 23 files, 143 tests.
- `git diff --check` passed.
- Protected workspace route returned `307` to authentication from the local dev server; no server error was observed.
- Rendered-copy scan found no `No runs yet`, `AI draft: review every change`, or `Nothing applies on its own` text in the assistant/workspace components.
