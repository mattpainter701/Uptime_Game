# NetOps Tower — Game Enhancement Plan v3 (Mass Upgrade)

**Status:** Proposed roadmap · **Date:** 2026-07-05 · **Scope:** Whole-game upgrade — architecture refactor, mechanics, gameplay loop, visuals, audio, UX, performance, and content.

This plan picks up where SPEC.md's 13-sprint roadmap left off (development has continued through sprint ~21). It is grounded in the current state of the codebase, not aspirational features from the spec, and is organized as: **(A) current-state assessment → (B) refactor foundation → (C) upgrade workstreams → (D) phased delivery roadmap**.

---

## A. Current-State Assessment

### What exists and works today

| System | Location | State |
|--------|----------|-------|
| Mock CLI core (parser, VFS, modes, registry) | `client/src/mock-cli/` | Solid, tested (unit + fuzz tests) |
| Vendor CLIs: Cisco, Fortinet, Aruba, Dell | `client/src/lib/mock*Cli.ts` | All four implemented + tested |
| Ticket engine + ~49 templates | `client/src/lib/ticketEngine.ts`, `ticketTemplateData.ts` | Working, tier/category matrix |
| Career progression, prestige, reputation, daily challenges | `client/src/lib/careerProgression.ts` etc. | Implemented + tested |
| Shop / economy / inventory / desk customization | `client/src/lib/shopData.ts`, gameStore | Implemented |
| 3D office: floors, elevator, NPCs, weather, day/night, ambient sound | `client/src/components/scene/` | Implemented, low-poly primitives |
| Terminal (xterm.js), themes incl. retro-green, config editor, diff viewer | `client/src/components/terminal/` | Implemented |
| EVE-NG backend: labs, nodes, console proxy, snapshots, uptime, validation | `server/app/` | Implemented + pytest suite |
| Advanced labs (BGP, MPLS/VPN, SD-WAN), Protocol Decoder mini-game | recent sprints | Implemented |
| CI (pytest, vitest, tsc, build, perf budgets), Docker Compose, Playwright e2e | `.github/workflows/`, root | Working |

### Debt and friction that block the next tier of quality

1. **`gameStore.ts` is a 2,287-line monolith.** Player, tickets, uptime, movement, floors, inventory, NPCs, weather, sound, shop, prestige, tutorial, sandbox, and session state all live in one Zustand store. Every new mechanic makes it worse; selectors over-subscribe and cause needless React re-renders (a real cost with an R3F canvas mounted).
2. **Duplicated components.** Two divergent `NodeConfigEditor.tsx` files (`components/game/` vs `components/terminal/`) with different props and behavior; `ConfigEditor.tsx` overlaps both. Similar drift risk exists between `LabSessionHistory` and `SessionHistoryPanel`.
3. **No save-schema versioning.** Saves are raw JSON of store state; any state-shape change silently corrupts or drops player progress. There is `exportSave`/`importSave` but no migration path.
4. **Visuals are placeholder-grade.** Every mesh is hand-built from Three.js primitives inline in components (`Office.tsx` is 800 lines of boxes). No post-processing, no instancing, no baked lighting, no character animation beyond simple transforms. `lodManager.ts` exists but coverage is partial.
5. **Content pipeline is code-bound.** Tickets, shop items, and scenarios are TypeScript literals. Adding content requires a code change, blocks non-dev contribution, and prevents runtime loading/community packs (a SPEC v2 goal).
6. **Game feel is thin.** No SFX feedback on actions, no juice (transitions, particles, screen effects), timer/HUD updates are utilitarian, results screens are static.
7. **Lint is non-blocking in CI** (`|| true`) and there is no frontend coverage gate.

---

## B. Phase 0 — Refactor Foundation (do first, everything else builds on it)

> Goal: pay down the debt that makes every subsequent feature more expensive. No player-visible changes except stability.

### B1. Store decomposition
Split `gameStore.ts` into domain slices using Zustand's slice pattern, keeping a single persisted root so saves stay one document:

- `playerSlice` — player, XP/credits/reputation, career, prestige
- `ticketSlice` — available/active tickets, timer, hints, results
- `worldSlice` — floor, movement, elevator, NPCs, interactive objects, weather, time-of-day
- `economySlice` — inventory, shop state, desk customization, boosts
- `sessionSlice` — session state/history, tutorial, sandbox, save metadata
- `labSlice` — (merge existing `labStore` responsibilities where they overlap uptime/connected node)

Rules: slices communicate through actions, not by reaching into each other's state; components subscribe via narrow selectors (`useShallow`); no slice may import a React component.

### B2. Save system v2
- Introduce `saveVersion` + ordered migration functions (`migrations[from → to]`).
- Checksum + timestamp on export; graceful "save is from a newer version" handling.
- Autosave already exists on level-up — extend to ticket completion and floor change, debounced.

### B3. Component dedupe & module boundaries
- Collapse the two `NodeConfigEditor`s and `ConfigEditor` into one `components/editor/NodeConfigEditor.tsx` with a single prop contract (async `onSave`, optional `onClose`).
- Audit `game/LabSessionHistory` vs `ui/SessionHistoryPanel` — keep one.
- Establish folders: `scene/` (3D only), `ui/` (2D only), `editor/`, `terminal/`; enforce with ESLint import rules.

### B4. Content-as-data pipeline
- Move ticket templates, shop items, scenario chains, and NPC dialogue to JSON (with Zod schemas for runtime validation) under `client/src/content/`.
- Loader validates at startup in dev, at build in CI (a vitest that parses all content).
- This is the enabler for C3 (content expansion) and future community packs.

### B5. CI hardening
- Make ESLint blocking (remove `|| true`), add `vitest --coverage` with a floor (start 60%, ratchet).
- Add a Playwright smoke job (already have specs) against the built client with mocked backend.
- Add bundle-size trend comment to PRs (budgets already enforced).

**Exit criteria:** all tests green, no store file > 500 lines, one config editor, saves survive a schema change round-trip, content validated by schema in CI.

---

## C. Upgrade Workstreams

### C1. Gameplay mechanics upgrade

**C1.1 Incident Engine (headline mechanic).** Today tickets are pulled from a queue. Add a living-world layer: the tower's network has a simulated health state, and incidents *happen to it* — a core switch starts flapping, a cert expires at 2am game-time, a bad config push cascades. Mechanics:
- World network model: a graph of the tower's own infrastructure (per-floor switches, core, edge, DC on the datacenter floor — the floors already exist in the scene).
- Incident generator that mutates that graph and spawns tickets *with visible consequences*: the uptime clock (exists) dips, floor lighting flickers on the affected floor, NPCs react.
- Severity ladder: P4 nuisance → P1 outage with the whole office in "war room" mode (red lighting, alarm ambience).

**C1.2 Skill tree v2.** The SPEC's skill tree (routing/switching/security/automation/wireless) is only partially realized through certifications. Build the actual tree UI + effects: nodes grant mechanical benefits (faster validation, extra hint, config-diff tool unlock, BGP tickets unlock) — reusing the existing unlock plumbing in `careerProgression.ts`.

**C1.3 Economy rebalance.** Single tuning file (`content/economy.json`): XP curves, credit payouts per tier, SLA bonus/penalty multipliers, streak bonuses, item prices. Add a simulation test that plays 1,000 synthetic tickets and asserts progression pace stays within design bounds (e.g., L1→L3 in 2–3 hours).

**C1.4 Ticket flow depth.**
- Triage step: player reads symptoms and *chooses* a suspected category before opening the terminal; correct triage = bonus, builds diagnostic skill.
- Escalation: tickets can be escalated to an NPC senior (costs reputation, preserves streak) — gives a fail-soft path.
- Post-mortem mini-report on P1/P2 completion (pick root cause from options) for bonus XP.

**C1.5 Mini-game expansion.** Protocol Decoder (exists) becomes one of a set: subnet-calc speed round, cable-tracing puzzle in the DC floor, log-grep race. Surfaced as coffee-break diversions with small buffs as rewards.

### C2. Visual & presentation upgrade

**C2.1 Scene architecture.** Replace inline-primitive construction with a reusable asset layer:
- Extract repeated furniture/props into instanced components (`<InstancedMesh>`) — cubicle floor alone will drop hundreds of draw calls.
- Introduce a small GLTF asset pipeline (compressed with draco/meshopt, budgeted under the existing 1 MB single-asset CI cap) for hero objects: player desk, server racks, elevator. Keep low-poly style — the upgrade is silhouette + texture quality, not realism.
- Central material palette module so themes (incl. retro-green terminal aesthetic) stay consistent.

**C2.2 Lighting & post-processing.**
- Add `@react-three/postprocessing`: bloom (neon/RGB accents), vignette, subtle chromatic aberration on incident P1 mode, SMAA.
- Bake/approximate AO for static floor geometry; keep dynamic lights to a strict budget (measurable against the 60fps perf budget already in `performance-budgets.json`).
- Day/night + weather (exist) get graded LUT-style color shifts per time-of-day.

**C2.3 Character & NPC upgrade.** Replace transform-animated primitives with a shared rigged low-poly character (GLTF + animation clips: idle, walk, sit, type, celebrate, facepalm on failed ticket). NPCs reuse the rig with palette swaps.

**C2.4 Game feel / juice.**
- Reward moments: credit/XP fly-up particles to the HUD counters, level-up fullscreen flourish, streak fire effect on the ticket card.
- Terminal: CRT-style optional shader for retro themes, connect/disconnect transitions.
- Micro-interactions: elevator ding + door ease, chair sit/stand animation already exists — add camera ease-in to the monitor when opening terminal (diegetic transition into TerminalView instead of a hard view swap).

**C2.5 UI/HUD redesign.** Unify the glass-panel look into a token-based Tailwind theme; redesign HUD around the uptime clock as the centerpiece; consistent iconography (replace emoji buttons); toast system standardization (react-hot-toast is already a dependency).

### C3. Content & variety upgrade
- Grow ticket templates 49 → 100+ using the new JSON pipeline; fill thin categories (wireless, voice, datacenter per SPEC v2 sprint 12).
- Scenario chains: 3-ticket arcs with persistent lab state between tickets (snapshot/restore plumbing already exists server-side).
- Special events: "outage day," "audit week," seasonal tickets — driven by the incident engine calendar.
- NPC dialogue pass: manager/coworker/help-desk get personality-consistent dialogue trees in content JSON.

### C4. Audio upgrade
- Replace/extend `AmbientSound` with a small audio manager (howler or plain WebAudio): bus mixing (music/SFX/ambience already have volume settings), positional audio for server hum and elevator.
- SFX set: keyboard clacks while typing in terminal, ticket accept/complete/fail stingers, elevator, coffee machine, P1 alarm.
- Adaptive music: calm lo-fi baseline → tense layer added during SLA-critical tickets and P1 incidents.

### C5. Performance & quality
- FPS instrumentation overlay (dev flag) + frame-time budget assertions in the existing perf test hook.
- Instancing + LOD coverage for all floors (extend `lodManager.ts`); frustum-cull whole floors when not visible; `frameloop="demand"` when in terminal-only view.
- Code-split heavy panels (editor, replay, import wizard) with `React.lazy` to protect the 2 MB JS budget as content grows.
- Accessibility pass to finish SPEC sprint 11 items: keyboard-only navigation audit, colorblind-safe status colors (NodeStatusIndicator), reduced-motion mode that disables juice effects.

---

## D. Phased Delivery Roadmap

| Phase | Content | Depends on | Est. effort |
|-------|---------|-----------|-------------|
| **P0 Foundation** | B1–B5 (store split, save v2, dedupe, content pipeline, CI) | — | 2–3 sprints |
| **P1 Feel** | C2.4 juice, C2.5 HUD redesign, C4 SFX core, C2.2 post-processing | P0 (B1, B3) | 2 sprints |
| **P2 Living World** | C1.1 incident engine, C1.4 ticket flow depth, adaptive music layer | P0 (B1, B4) | 2–3 sprints |
| **P3 Visual Overhaul** | C2.1 asset pipeline + instancing, C2.3 characters, C5 perf coverage | P1 | 2–3 sprints |
| **P4 Depth & Content** | C1.2 skill tree, C1.3 economy rebalance, C3 content to 100+ tickets, C1.5 mini-games | P0–P2 | 2–3 sprints |
| **P5 Ship polish** | C5 accessibility, difficulty-curve tuning from telemetry panel, final balance sim | all | 1–2 sprints |

Sequencing rationale: P0 first because every workstream touches the store and content data; P1 before P3 because feel improvements are cheap and de-risk the art direction before investing in assets; the incident engine (P2) is the biggest gameplay differentiator and needs the world/store split from P0.

### Per-phase acceptance criteria
- **P0:** CI green with blocking lint + coverage floor; saves migrate across a deliberately-changed schema; largest store file < 500 lines; all content passes schema validation.
- **P1:** Ticket accept→solve→reward loop has audible+visible feedback at every step; HUD redesign shipped behind no flag; 60fps maintained (perf budget CI).
- **P2:** Incidents visibly affect the tower (lighting, uptime, NPCs); P1 incident war-room mode demoable end-to-end; escalation and triage in the ticket flow.
- **P3:** Draw calls on cubicle floor reduced ≥ 60%; rigged character with ≥ 5 animation clips; no bundle-budget regressions.
- **P4:** 100+ templates; skill tree with ≥ 15 nodes granting mechanical effects; 1,000-ticket economy simulation within design bounds.
- **P5:** Keyboard-only playthrough of first 5 tickets possible; reduced-motion honored; difficulty curve panel shows tier win rates within 40–70% band.

### Non-goals (unchanged from SPEC v2)
No multiplayer, no general-purpose simulator ambitions, no photorealism. Gameplay loop stays ahead of visual polish — hence P2 before P3.
