# Old Tab · Codex evidence pack

## 1. Live demo and release links

Stage at review: Slice 1 Order omission and repair replay verified on Windows. Public repo: [pending URL]. Pages lab: [pending URL]. Runnable release: [pending tag and URL]. Release verification: [pending Actions run].

## 2. Rubric-to-evidence index

| Judging area | Evidence to inspect | Current state |
|---|---|---|
| Lifecycle coverage and depth · 30 | Discovery comparison, approved architecture, implementation commits, review findings, release run | Discovery and planning summarized below |
| Codex capability use and fit · 25 | Structured proposals, verifier rejection and verified repair | Contract specified |
| Model and reasoning discipline · 20 | Stage ledger, selection rationale, observed escalations and outcomes | Slice 0b and Slice 1 requested settings recorded below |
| Working result and craft · 15 | Release URL, cold-load walkthrough, CLI/browser byte parity | Custom Order omission and repair match on local desktop and mobile Chromium |
| Problem and originality · 10 | Successful save losing a user value across versions; two independent domains and a deliberate clear | Hand-checked cases in [SPEC.md](../SPEC.md) |

## 3. Lifecycle timeline and commits

| Stage | Decision and outcome | Commit or associated record | Screenshot or transcript |
|---|---|---|---|
| 0 · Discovery | Compared Old Tab, Last Cent, Skipped Check and Second Import with Flakehunt. Selected Old Tab for a visible storage failure and a bounded independent verification oracle. ECC product-lens and deep-research informed the comparison. | [fill associated commit if one exists, otherwise use chat reference] | [fill path under docs/evidence/] |
| 1 · Planning | Approved Node 24 ESM workspaces, shared verifier, Order and Billing adapters, four failure classes, bounded repair loop and four Pages views. Follow-up decision locks the Git root to D:\oldtab and browser CI to Chromium desktop/mobile. | [fill planning record or associated commit] | [fill path under docs/evidence/] |
| Slice 0a · Contract lock | Locked the specification, repository rules, README and initial evidence ledger. ECC contract-first and delivery-gate informed the documentation. | `fa66464` | [fill path under docs/evidence/] |
| Slice 0b · Mechanical scaffolding | Created five strict TypeScript ESM workspaces and a single root npm lockfile. Verified installation, typechecking, compilation and ESM imports on Windows. | `6f5e72c` | Commands and exit codes below |
| Slice 1 · Order omission and repair replay | Implemented the shared verifier, Order fixture, CLI audit and replay, and the Live Skew Lab. Verified the same custom instruction in browser and CLI. | RED checkpoint `e2aef8a`, GREEN in this implementation commit | [Synthetic Order omission witness](evidence/slice-1-order-omit-witness.json) |

## 4. Model and effort ledger

| Stage | Actual model ID | Actual reasoning effort | Why and outcome | Usage / source |
|---|---|---|---|---|
| 0 discovery | [fill exact ID] | [fill actual] | Compare feasibility, prior art and judging criteria | [fill screenshot or run reference] |
| 1 planning | [fill exact ID] | [fill actual] | Resolve adapter, oracle and evidence boundaries | [fill screenshot or run reference] |
| Slice 0a specification | [fill exact ID] | [confirm actual; high requested] | Hand-check field presence, intentional clears and repair acceptance | [fill run reference] |
| Slice 0b scaffolding | unavailable | unavailable (low requested) | Deliberately switched the requested effort from high for semantic specification to low for bounded workspace scaffolding. All five workspaces typechecked and compiled. | Slice 0b workspace scaffolding chat. Input `fa66464`, output `6f5e72c`. Usage unavailable. |
| Slice 1 implementation | unavailable | unavailable (medium requested) | Requested medium effort for the shared verifier, adapter, CLI and browser interfaces. Applied the installed ECC TDD workflow, from failing acceptance tests through GREEN and coverage. | Slice 1 implementation chat. Input `6f5e72c`, RED `e2aef8a`, output this implementation commit. Usage unavailable. |

For new entries include command or chat reference, input/output commits, effective configuration, measured usage when available, and a short outcome. Use “unavailable” for metadata the runtime did not expose.

## 5. Baseline, rejected repair, and accepted repair

The frozen Order omission suite includes `Order-omit` and its fresh-client control. The baseline executed both cases with 1 pass and 1 failure. The scripted repair executed both cases with 2 passes and zero failures or execution errors. The older client sent the same request in both policies. See the [synthetic failure witness](evidence/slice-1-order-omit-witness.json).

| Slice 1 payload | SHA-256 |
|---|---|
| Order contract | `ae3277caa6d1ffd3fa7d705af30115c8ce6467f893a9ab5f6db2daf3e79e3b03` |
| Baseline report | `a2630eeaeb5fb5a21ae191c70724a967873820e9b5a34a1212b9067d47db9d28` |
| Omission witness payload | `a799af98d84100efd2f52a887db0ff100bad281a2f47e819ae49832c1834ef0d` |
| Repaired report | `e7869d9f5fca792394d1db2d980da3d50e1e747768ea4879bd421dafbe77b578` |

The deliberate-clear proposal, model-authored repair runs, and complete two-domain suite are pending.

## 6. Browser/CLI parity and Pages proof

The Playwright tests ran the production build under `/oldtab/` at 1440 × 900 and 390 × 844. Each browser reproduced HTTP 200 with a lost custom Unicode instruction, replayed the original record with the scripted repair, and matched the CLI’s canonical JSON bytes and SHA-256 for each policy. The loss appeared within 15 seconds from local navigation in both projects. The tests also covered all four hash routes, keyboard navigation, and the absence of third-party requests. [Browser parity tests](../tests/e2e/specs/lab.spec.mjs)

Full release parity across both domains and all three policies, Linux CI, the published URL, and the deployed revision are pending.

## 7. Review findings and resolutions

Pending review. For each finding record severity, affected contract, review evidence, fixing commit and independent rerun. Include unresolved issues in the release decision.

## 8. Reproduction commands and declared bounds

On Windows with Node `v24.21.0` and npm `11.19.0`, `npm install` exited 0 (6 packages added, 12 audited, 0 vulnerabilities reported), `npm run typecheck` exited 0 (all five workspaces, zero errors), and `npm run verify` exited 0 (typecheck, zero Node test cases, and all five builds). Node imported the five compiled workspace entry points successfully. The only project lockfile is the root `package-lock.json`.

### Slice 1 local verification

- At the RED checkpoint (`e2aef8a`), `npm test` ran 15 Node tests against the empty workspaces, with 15 expected failures and exit 1. A follow-up RED test reproduced incorrect witness ordering when a scalar replaced an object subtree. Its GREEN result is included below.
- On Windows, `npm ci` and `npx playwright install chromium` exited 0. `npm run verify` exited 0 with zero type errors, a successful production build, 16 passing Node tests and 4 passing Playwright tests across desktop and mobile.
- Node coverage over the compiled core, fixtures and CLI was 97.29% lines, 92.10% branches and 100% functions. The coverage command used `node --test --experimental-test-coverage --test-coverage-include=packages/**/dist/*.js` with 80% thresholds for lines, branches and functions.
- The installed `oldtab` launcher returned exit 1 for the frozen baseline audit and exit 0 for the repaired audit. CLI tests also exercised exit 2 and Windows paths containing spaces and URL-sensitive characters.

Build locally with `npm run build`. Start the production preview with `npm run preview --workspace @oldtab/demo` and open `http://127.0.0.1:4173/oldtab/`. Reproduce the frozen case from the repository root with either policy.

```text
node packages/cli/bin/oldtab.mjs audit --adapter packages/fixtures/dist/baseline.js --contract packages/fixtures/src/order-contract.json --format json
node packages/cli/bin/oldtab.mjs replay --adapter packages/fixtures/dist/repaired.js --contract packages/fixtures/src/order-contract.json --case Order-omit --format json
```

Inspect the worked examples in [SPEC.md](../SPEC.md) and use the documentation checks in [AGENTS.md](../AGENTS.md). After release, record the checkout tag, remaining acceptance commands, artifact paths, exit codes, and digests.
