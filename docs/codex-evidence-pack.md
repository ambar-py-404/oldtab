# Old Tab · Codex evidence pack

## 1. Live demo and release links

At review, Slice 2 covers all four failure classes in Order and Billing Profile and matches CLI and Chromium on Windows. The public repository URL, Pages URL, release tag and Actions run are pending.

## 2. Rubric-to-evidence index

| Judging area | Evidence to inspect | Current state |
|---|---|---|
| Lifecycle coverage and depth · 30 | Discovery comparison, approved architecture, implementation commits, review findings, release run | Discovery and planning summarized below |
| Codex capability use and fit · 25 | Structured proposals, verifier rejection and verified repair | Scripted naive rejection and passing reference recorded |
| Model and reasoning discipline · 20 | Stage ledger, selection rationale, observed escalations and outcomes | Requested implementation settings and TDD checkpoints recorded below |
| Working result and craft · 15 | Release URL, cold-load walkthrough, CLI/browser byte parity | Local parity for both domains across three policies and the custom Unicode replay |
| Problem and originality · 10 | Successful save losing a user value across versions; two independent domains and a deliberate clear | Hand-checked cases in [SPEC.md](../SPEC.md) |

## 3. Lifecycle timeline and commits

| Stage | Decision and outcome | Commit or associated record | Screenshot or transcript |
|---|---|---|---|
| 0 · Discovery | Compared Old Tab, Last Cent, Skipped Check and Second Import with Flakehunt. Selected Old Tab for a visible storage failure and a bounded independent verification oracle. ECC product-lens and deep-research informed the comparison. | [fill associated commit if one exists, otherwise use chat reference] | [fill path under docs/evidence/] |
| 1 · Planning | Approved Node 24 ESM workspaces, shared verifier, Order and Billing adapters, four failure classes, bounded repair loop and four Pages views. Follow-up decision locks the Git root to D:\oldtab and browser CI to Chromium desktop/mobile. | [fill planning record or associated commit] | [fill path under docs/evidence/] |
| Slice 0a · Contract lock | Locked the specification, repository rules, README and initial evidence ledger. ECC contract-first and delivery-gate informed the documentation. | `fa66464` | [fill path under docs/evidence/] |
| Slice 0b · Mechanical scaffolding | Created five strict TypeScript ESM workspaces and a single root npm lockfile. Verified installation, typechecking, compilation and ESM imports on Windows. | `6f5e72c` | Commands and exit codes below |
| Slice 1 · Order omission and repair replay | Implemented the shared verifier, Order fixture, CLI audit and replay, and the Live Skew Lab. Verified the same custom instruction in browser and CLI. | RED `e2aef8a`, GREEN `b517c2a` | [Synthetic Order omission witness](evidence/slice-1-order-omit-witness.json) |
| Slice 2 · Two-domain Failure Matrix | Added both frozen suites, the three shared policies, eight hand-checked smallest witnesses and an interactive matrix with CLI/browser parity. | RED `b0d694f`, GREEN in this implementation commit | [Hand-checked goldens](../packages/fixtures/test/skew-goldens.json) and [scripted rejection](evidence/slice-2-naive-clear-rejection.json) |

## 4. Model and effort ledger

| Stage | Actual model ID | Actual reasoning effort | Why and outcome | Usage / source |
|---|---|---|---|---|
| 0 discovery | [fill exact ID] | [fill actual] | Compare feasibility, prior art and judging criteria | [fill screenshot or run reference] |
| 1 planning | [fill exact ID] | [fill actual] | Resolve adapter, oracle and evidence boundaries | [fill screenshot or run reference] |
| Slice 0a specification | [fill exact ID] | [confirm actual; high requested] | Hand-check field presence, intentional clears and repair acceptance | [fill run reference] |
| Slice 0b scaffolding | unavailable | unavailable (low requested) | Deliberately switched the requested effort from high for semantic specification to low for bounded workspace scaffolding. All five workspaces typechecked and compiled. | Slice 0b workspace scaffolding chat. Input `fa66464`, output `6f5e72c`. Usage unavailable. |
| Slice 1 implementation | unavailable | unavailable (medium requested) | Requested medium effort for the shared verifier, adapter, CLI and browser interfaces. Applied the installed ECC TDD workflow, from failing acceptance tests through GREEN and coverage. | Slice 1 implementation chat. Input `6f5e72c`, RED `e2aef8a`, output `b517c2a`. Usage unavailable. |
| Slice 2 implementation | unavailable | unavailable (medium requested) | Kept the requested medium effort for contract transcription, shared policy behavior, independent witness pins and the responsive matrix. Used the installed ECC TDD workflow. | Slice 2 implementation chat. Input `b517c2a`, RED `b0d694f`, output this implementation commit. Usage unavailable. |

For new entries include command or chat reference, input/output commits, effective configuration, measured usage when available, and a short outcome. Use “unavailable” for metadata the runtime did not expose.

## 5. Baseline, rejected repair, and accepted repair

The frozen Order omission suite includes `Order-omit` and its fresh-client control. The baseline executed both cases with 1 pass and 1 failure. The scripted repair executed both cases with 2 passes and zero failures or execution errors. The older client sent the same request in both policies. See the [synthetic failure witness](evidence/slice-1-order-omit-witness.json).

| Slice 1 payload | SHA-256 |
|---|---|
| Order contract | `ae3277caa6d1ffd3fa7d705af30115c8ce6467f893a9ab5f6db2daf3e79e3b03` |
| Baseline report | `a2630eeaeb5fb5a21ae191c70724a967873820e9b5a34a1212b9067d47db9d28` |
| Omission witness payload | `a799af98d84100efd2f52a887db0ff100bad281a2f47e819ae49832c1834ef0d` |
| Repaired report | `e7869d9f5fca792394d1db2d980da3d50e1e747768ea4879bd421dafbe77b578` |

### Slice 2 two-domain suite

Each domain contributes 10 executable cases and 5 declared exclusions. Fresh-client controls, explicit selection of the old preference, and a separate no-op cover legitimate writes. Each already-v2 clear is exercised once per policy. The locked corpus includes both empty-string and null clears. Separate test-only adapters cover ignored writes, HTTP rejection, broad overwrites and execution errors. The eight minimum witnesses and two additional null witnesses are pinned independently of the adapter and checked against the hand-worked requests and storage. [Hand-checked goldens](../packages/fixtures/test/skew-goldens.json)

The combined contract SHA-256 is `333c6aab33e214ed36d05f048c66535e8ef2e7a1bcfaf49a93b187b77877ef61`. The naive policy fixes the six original clobbers and fails all four deliberate clears. The scripted reference passes every executable case. The captured artifact contains the rejected witnesses and the per-domain report digests for all three policies. [Scripted rejection and report digests](evidence/slice-2-naive-clear-rejection.json)

| Policy | Executed | Passed | Failed | Errors | Excluded | Combined report SHA-256 |
|---|---:|---:|---:|---:|---:|---|
| Baseline | 20 | 14 | 6 | 0 | 10 | `d72fcfdf13381c7b0d0a10fc51f8fa0b53bba362e2caee1ae9967b2462fa1d1d` |
| Naive empty-value trap | 20 | 16 | 4 | 0 | 10 | `942b03c3b3a54a8159ab98a361e9bdca262f5262e0f14e790098ebfdebf4896c` |
| Verified reference | 20 | 20 | 0 | 0 | 10 | `96d7c89eab5911dfbc1b52ee556092a9afee69a7c3536c8cb4c57b481dbf3b33` |

Model-authored repair runs and proposal provenance are pending.

## 6. Browser/CLI parity and Pages proof

The Playwright tests ran the production build under `/oldtab/` at 1440 × 900 and 390 × 844. Each browser reproduced HTTP 200 with a lost custom Unicode instruction, replayed the original record with the scripted repair, and matched the CLI’s canonical JSON bytes and SHA-256 for each policy. The loss appeared within 15 seconds from local navigation in both projects. The tests also covered all four hash routes, keyboard navigation, and the absence of third-party requests. [Browser parity tests](../tests/e2e/specs/lab.spec.mjs)

Slice 2 compared all six domain/policy combinations with real CLI runs on each Chromium project. The downloaded canonical bytes were identical, and each browser SHA-256 matched the independent Node digest. The browser suite also exercised both-domain runs, row selection with mouse and keyboard, pinned witness IDs and pointers, per-class counts, and the mobile viewport layout. [Matrix parity tests](../tests/e2e/specs/matrix.spec.mjs)

Linux CI, the published URL, and the deployed source revision are pending.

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

### Slice 2 local verification

- At RED checkpoint `b0d694f`, `node --test packages/fixtures/test/skew.test.mjs` exited 1 with 7 expected failures at the missing fixtures. `npx playwright test matrix.spec.mjs --project=chromium-desktop` exited 1 with 2 expected failures at the missing domain selector.
- On Windows with Node `v24.21.0`, `npx playwright install chromium` and `npm run verify` exited 0. The final run passed typecheck, production build, 23 Node tests and 8 Chromium tests across desktop and mobile.
- Node coverage of compiled core, fixtures and CLI was 98.12% lines, 91.98% branches and 98.89% functions. The same Node coverage command cleared the 80% thresholds for all three metrics.

Run a Billing Profile replay against the scripted naive policy from the repository root. The JSON report contains the deliberate-clear witness and the command exits 1.

```text
node packages/cli/bin/oldtab.mjs replay --adapter packages/fixtures/dist/naive.js --contract packages/fixtures/src/billing-suite.json --case Billing-clear-null --format json
```

Inspect the worked examples in [SPEC.md](../SPEC.md) and use the documentation checks in [AGENTS.md](../AGENTS.md). After release, record the checkout tag, remaining acceptance commands, artifact paths, exit codes, and digests.
