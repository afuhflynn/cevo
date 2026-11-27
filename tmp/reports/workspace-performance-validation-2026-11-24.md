# Workspace performance validation — 2026-11-24

## Scope

Authenticated local development workspace at `/projects/[projectId]/workspace`, using the synthetic QA project `vg773gru6d659k7vwpbg5mdh`. Measurements covered three mobile runs at 390×844 and three desktop runs at 1440×1000, reusing one authenticated browser session and opening a fresh context per repetition.

This is a local lab validation, not production Core Web Vitals or capacity evidence. No production build, 1,000-user load profile, or field telemetry was available in this milestone.

## Results

| Viewport | Repetitions | Ready-to-shell | TTFB | FCP | Transfer | Overflow | Page errors |
|---|---:|---:|---:|---:|---:|---:|---:|
| 390×844 | 3 | 2.20–2.74 s | 160–245 ms | 592–1,196 ms | ~3.48 MB | none | 0 |
| 1440×1000 | 3 | 1.95–2.00 s | 116–146 ms | 344–504 ms | ~3.48 MB | none | 0 |

The ready-to-shell value includes authenticated route navigation and a bounded hydration wait. It is not a server-only latency measurement.

## Findings and changes

1. `loadTree` depended on `activeId`, so initializing the first section recreated the callback and reloaded the tree unnecessarily. The callback now uses a functional `setActiveId` initializer and depends only on the project and URL section parameter.
2. `loadSection` depended on the mutable `sectionCache` object. Cache updates recreated the callback and retriggered its effect, producing a React maximum-update-depth loop in the browser. It now reads through a synchronized ref and uses the requested section id for offline fallback.
3. After the fix and a dev-server restart, the authenticated browser run produced no page errors, no overflow, and no update-depth warnings. Development Strict Mode still causes two tree requests per fresh context; production behavior remains unverified because the project plan defers `pnpm build`.

## Verification commands

- Authenticated Playwright: six repeated workspace navigation runs at mobile and desktop sizes.
- Authenticated Playwright: editor interaction/request probe, including autosave PUT observation.
- `pnpm typecheck`
- `pnpm exec vitest run lib/workspace-draft.test.ts lib/shared-input.test.tsx`

The broader suite remains the prior 26-file/152-test green baseline; the final full-suite run is recorded in the milestone handoff.

## Remaining performance gaps

- Production-build bundle and runtime profiling.
- Field RUM for LCP/INP/CLS and real network conditions.
- Sustained/concurrent load, memory, database-plan and recovery evidence.
- Investigation of the roughly 3.48 MB local transfer footprint before launch; the dev-server footprint includes development/runtime assets and is not a production bundle measurement.
