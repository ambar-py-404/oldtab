# Old Tab · Codex evidence pack

## 1. Live demo and release links

At review, Slice 4 completes the four-view production workbench and verifies canonical evidence on desktop and mobile Chromium. The published Pages URL, release tag, and Actions run are pending.

## 2. Rubric-to-evidence index

| Judging area | Evidence to inspect | Current state |
|---|---|---|
| Lifecycle coverage and depth · 30 | Discovery comparison, approved architecture, implementation commits, review findings, release run | Discovery and planning summarized below |
| Codex capability use and fit · 25 | Structured proposals, verifier rejection and verified repair | Live Codex acceptance, scripted deliberate-clear rejection, and offline replay recorded |
| Model and reasoning discipline · 20 | Stage ledger, selection rationale, observed escalations and outcomes | Requested implementation settings and TDD checkpoints recorded below |
| Working result and craft · 15 | Release URL, cold-load walkthrough, CLI/browser byte parity | Local production workbench, two-click flow, and Vault downloads verified |
| Problem and originality · 10 | Successful save losing a user value across versions; two independent domains and a deliberate clear | Hand-checked cases in [SPEC.md](../SPEC.md) |

## 3. Lifecycle timeline and commits

| Stage | Decision and outcome | Commit or associated record | Screenshot or transcript |
|---|---|---|---|
| 0 · Discovery | Compared Old Tab, Last Cent, Skipped Check and Second Import with Flakehunt. Selected Old Tab for a visible storage failure and a bounded independent verification oracle. ECC product-lens and deep-research informed the comparison. | [fill associated commit if one exists, otherwise use chat reference] | [fill path under docs/evidence/] |
| 1 · Planning | Approved Node 24 ESM workspaces, shared verifier, Order and Billing adapters, four failure classes, bounded repair loop and four Pages views. Follow-up decision locks the Git root to D:\oldtab and browser CI to Chromium desktop/mobile. | [fill planning record or associated commit] | [fill path under docs/evidence/] |
| Slice 0a · Contract lock | Locked the specification, repository rules, README and initial evidence ledger. ECC contract-first and delivery-gate informed the documentation. | `fa66464` | [fill path under docs/evidence/] |
| Slice 0b · Mechanical scaffolding | Created five strict TypeScript ESM workspaces and a single root npm lockfile. Verified installation, typechecking, compilation and ESM imports on Windows. | `6f5e72c` | Commands and exit codes below |
| Slice 1 · Order omission and repair replay | Implemented the shared verifier, Order fixture, CLI audit and replay, and the Live Skew Lab. Verified the same custom instruction in browser and CLI. | RED `e2aef8a`, GREEN `b517c2a` | [Synthetic Order omission witness](evidence/slice-1-order-omit-witness.json) |
| Slice 2 · Two-domain Failure Matrix | Added both frozen suites, the three shared policies, eight hand-checked smallest witnesses and an interactive matrix with CLI/browser parity. | RED `b0d694f`, GREEN `295077a` | [Hand-checked goldens](../packages/fixtures/test/skew-goldens.json) and [scripted rejection](evidence/slice-2-naive-clear-rejection.json) |
| Slice 3 · Bounded repair and Studio | Verified a live Codex proposal after scripted repair tests passed. Bundled the accepted proposal for offline browser replay. | RED `c7555ad`, GREEN `0609ba1` | [Live repair bundle](evidence/slice-3/bundle.json) |
| Slice 4 · Evidence Vault and workbench | Added canonical evidence export, explicit CLI/browser parity, an executable replay snippet, and the production Pages checks. | RED `34e4d42`, GREEN in this implementation commit | [Committed CLI digests](evidence/slice-4/cli-digests.json) · [Vault tests](../tests/e2e/specs/vault.spec.mjs) |

## 4. Model and effort ledger

| Stage | Actual model ID | Actual reasoning effort | Why and outcome | Usage / source |
|---|---|---|---|---|
| 0 discovery | [fill exact ID] | [fill actual] | Compare feasibility, prior art and judging criteria | [fill screenshot or run reference] |
| 1 planning | [fill exact ID] | [fill actual] | Resolve adapter, oracle and evidence boundaries | [fill screenshot or run reference] |
| Slice 0a specification | [fill exact ID] | [confirm actual; high requested] | Hand-check field presence, intentional clears and repair acceptance | [fill run reference] |
| Slice 0b scaffolding | unavailable | unavailable (low requested) | Deliberately switched the requested effort from high for semantic specification to low for bounded workspace scaffolding. All five workspaces typechecked and compiled. | Slice 0b workspace scaffolding chat. Input `fa66464`, output `6f5e72c`. Usage unavailable. |
| Slice 1 implementation | unavailable | unavailable (medium requested) | Requested medium effort for the shared verifier, adapter, CLI and browser interfaces. Applied the installed ECC TDD workflow, from failing acceptance tests through GREEN and coverage. | Slice 1 implementation chat. Input `6f5e72c`, RED `e2aef8a`, output `b517c2a`. Usage unavailable. |
| Slice 2 implementation | unavailable | unavailable (medium requested) | Used ECC TDD for both domains, witness pins and the responsive matrix. | Input `b517c2a`, RED `b0d694f`, output `295077a`. Usage unavailable. |
| Slice 3 implementation | unavailable | unavailable (medium requested) | Used ECC TDD to exercise rejection, witness feedback, bounded attempts, and process failures before capturing live output. | Input `295077a`, RED `c7555ad`, output `0609ba1`. Usage unavailable. |
| Slice 3 live capture | `gpt-6.2-sol` via CLI argv | medium via CLI config | Accepted attempt 1 with 20 passes. Codex CLI `0.177.0-alpha.2.1` ran read-only with a 120-second process limit. | 27,343 input tokens and 139 output tokens. Zero cached input and reasoning output tokens reported. [Capture provenance](evidence/slice-3/provenance.json) |
| Slice 4 implementation | unavailable | unavailable (medium requested) | Used ECC TDD for bundle digests, mismatch and incomplete states, browser export, and the two-click flow. | Input `0609ba1`, RED `34e4d42`, output this implementation commit. Usage unavailable. |
| UI craft pass | `gpt-6.3-astra` | medium requested, effective effort unavailable | Refined all four views while preserving worker verification and the existing accessibility contracts. The two-click Unicode loss appeared above the fold at 1280 × 800. A mobile check confirmed that the canonical viewer bytes matched the download digest. | Input `9223a05`, output this UI commit. Windows Node 24.21.0, `npm run verify` exited 0 with typecheck, production build, 48 Node and 22 desktop/mobile Chromium tests passing. Usage unavailable. |
| Pre-CI release audit | unavailable | high requested, effective setting unavailable | Applied the installed ECC code-reviewer and security-reviewer workflows to the changes from `4bf7dee` through `b04c48b`. Added permanent Node and production-browser regressions. | Input `b04c48b`, output the commit introducing the pre-CI verdict in Section 7. Usage unavailable. |
| Custom Sandbox and studio craft | `gpt-6.2-sol` | medium requested, effective effort unavailable | Added offline custom-schema verification, portable evidence and reduced-motion interaction refinements. | Input `59e5b74`, output the commit introducing the Custom Sandbox entry in Section 6. Usage unavailable. |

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

### Slice 3 live Codex repair

The live `oldtab repair` command exited 0 on its first attempt. Codex chose `retain`, `mergeLeaves`, and `skipImplicit`. The resulting `explicitEmpty=write` policy honored both v2 clear forms in both domains. The suite executed 20 cases with 20 passes, 10 declared exclusions, and zero execution errors. [Codex input](evidence/slice-3/attempt-1-input.json) · [Accepted proposal](evidence/slice-3/accepted-patch.json) · [Canonical report](evidence/slice-3/accepted-report.json)

The scripted control used `explicitEmpty=ignore` and failed all four deliberate clears. Its smallest clear witness is `Order-clear-empty`. The v2 request wrote `""` to `/deliveryInstructions` and returned HTTP 200. Storage kept `"Use side door"`. Codex passed on its first proposal. The scripted integration test exercises rejection and passes the exact witness into the next attempt. [Scripted proposal](evidence/slice-3/scripted-control-proposal.json) · [Rejected witness](evidence/slice-3/scripted-control-witness.json) · [Rejection report](evidence/slice-3/scripted-control-report.json)

| Slice 3 evidence | SHA-256 |
|---|---|
| Accepted Codex proposal | `2c186a342ccd96fe4ce671fec55dedf5bc7b6f697b07857b325a13934ea1d338` |
| Accepted canonical report | `96d7c89eab5911dfbc1b52ee556092a9afee69a7c3536c8cb4c57b481dbf3b33` |
| Deliberate-clear witness | `092da1ce0cbdbf039f7c35dffb4b2fa59fc882b972ea43d3b66ba01642966b33` |
| Bundle manifest | `ee142f1f679661bf3282286476e007a2183473f1ab5297292d5d14e8f4d906f6` |

[Bundle manifest](evidence/slice-3/bundle.json) · [Baseline policy](evidence/slice-3/baseline.json) · [Baseline report](evidence/slice-3/baseline-report.json)

## 6. Browser/CLI parity and Pages proof

The Playwright tests ran the production build under `/oldtab/` at 1440 × 900 and 390 × 844. Each browser reproduced HTTP 200 with a lost custom Unicode instruction, replayed the original record with the scripted repair, and matched the CLI’s canonical JSON bytes and SHA-256 for each policy. The loss appeared within 15 seconds from local navigation in both projects. The tests also covered all four hash routes, keyboard navigation, and the absence of third-party requests. [Browser parity tests](../tests/e2e/specs/lab.spec.mjs)

Slice 2 compared all six domain/policy combinations with real CLI runs on each Chromium project. The downloaded canonical bytes were identical, and each browser SHA-256 matched the independent Node digest. The browser suite also exercised both-domain runs, row selection with mouse and keyboard, pinned witness IDs and pointers, per-class counts, and the mobile viewport layout. [Matrix parity tests](../tests/e2e/specs/matrix.spec.mjs)

Slice 3 replays the recorded proposals against the frozen two-domain suite in a browser worker. The Studio checks the recorded report digests. Evidence Vault exports the accepted browser report bytes. [Studio acceptance test](../tests/e2e/specs/repair.spec.mjs)

Slice 4 generates the selected canonical envelope in a browser worker. The manifest binds the contract digest, report, policy, sorted witnesses, and proposal order. The digest pins separately identify the Git fixture revision. The Vault compares committed CLI and fresh browser digests for the same contract and policy. A custom input displays the absence of a committed digest. Tests also compare its Unicode report bytes and SHA-256 with a real CLI replay. [Digest pins](evidence/slice-4/cli-digests.json) · [Custom replay test](../tests/e2e/specs/lab.spec.mjs)

| Frozen repair evidence | SHA-256 |
|---|---|
| Manifest and displayed bundle digest | `315bea0e6b2acb4246f0d20d6e5b183154352c813f4f89e0003ade57ff9a726a` |
| Canonical download bytes | `5cc5bc0c89baad466700c387ab5c03d51ea7705fc89812b6f85456dcfb5e930c` |
| Accepted CLI and browser report | `96d7c89eab5911dfbc1b52ee556092a9afee69a7c3536c8cb4c57b481dbf3b33` |

The `/oldtab/` build ships local Geist and IBM Plex Mono files and a `.nojekyll` marker. Playwright runs the production assets at 1440 × 900 and 390 × 844. The judge-flow test also uses a 1280 × 800 desktop viewport and checks the textarea, legacy save button, and loss result above the fold. Linux CI, the published URL, and the deployed source revision are pending.

### Custom Sandbox and studio craft

The fifth workbench view runs the public core verifier in a local browser worker with no API keys or backend. The editable inputs are a stored JSON object, a legacy payload, optional synthesized enum defaults, and an optional v2 empty-string or null clear at a JSON Pointer. The Sandbox models four update behaviors and treats arrays as whole values. Its canonical report, SHA-256, Node test and Vault handoff all derive from the same execution. The Sandbox models storage behavior from user input and performs no network requests to a user's API.

The design pass applies the Blueprint Vellum Night palette and shared hairlines. Strike and replacement, bounded summary counter motion, pointer-origin ink fill and pressed mode feedback use CSS transforms and opacity with reduced-motion support.

On Windows with Node v24.21.0, `npm run verify` exited 0. Typecheck and the production build passed with 61 Node tests and 32 Chromium tests (16 desktop and 16 mobile). Under `/oldtab/`, the new tests use 1280 × 800 and 360 × 800 viewports and independently hash downloaded custom report bytes in Node. They execute the generated Node snippet, verify Vault parity with the custom run, check invalid JSON and both deliberate clear values, and enforce zero horizontal overflow, third-party requests and browser errors. [Production Sandbox tests](../tests/e2e/specs/sandbox.spec.mjs)

## 7. Review findings and resolutions

The release review of `4bf7dee` found four P1 blockers and six P2 engineering findings. The tests-only RED checkpoint is `217015a`. The remediation used gpt-6.2-sol and the installed ECC TDD workflow with medium reasoning requested. The effective effort setting and usage were unavailable to verify.

| Finding | Review evidence and regression fix |
|---|---|
| 1 · P1 · Evidence integrity | A report with missing execution data could be bundled, and changes to caller-owned data could invalidate a previously hashed report. Bundle creation now snapshots all inputs and rechecks captured execution, every predicate and ranking. Parity recomputes the envelope before accepting the recorded pin. [Core evidence regression tests](../packages/core/test/evidence.test.mjs) |
| 2 · P1 · Baseline consistency | A changed but valid baseline or divergent default export could misrepresent the starting behavior. Repair checks the pinned baseline digest and requires canonical agreement with the policy factory before proposing. [Repair regressions](../packages/cli/test/repair.test.mjs) |
| 3 · P1 · Nested witnesses | A missing or replaced map collapsed multiple failed predicates into one. The oracle traverses terminal leaves, emits separate intended-write and preservation evidence, and keeps arrays atomic. [Core oracle regressions](../packages/core/test/core.test.mjs) |
| 4 · P1 · Copied regression policy | The naive clear witness's copied test silently ran the reference for an unknown selector. The snippet exposes the offending policy and rejects unknown selectors. Both domains' exported tests fail with naive and pass with repair. [Vault regressions](../tests/e2e/specs/vault.spec.mjs) |
| 5 · P2 · Unsaved draft isolation | Legacy save staged the unsaved v2 draft. It now operates on committed storage, and repair replays the original before-record. The parity test saves one Unicode instruction and leaves a different draft unsaved. [Lab regression](../tests/e2e/specs/lab.spec.mjs) |
| 6 · P2 · Worker ordering | A late Studio result could replace a newer Matrix evidence selection. Requests have run IDs and user actions select the Vault scope. The regression sends the older Studio result last. [Worker ordering regression](../tests/e2e/specs/vault.spec.mjs) |
| 7 · P2 · Native clone compatibility | Proxy inputs failed native cloning. The verifier passes detached JSON and checks input state after execution. The clone regression and existing caught-mutation controls run together. Snapshot comparison observes changes still present at the boundary. [Core adapter regressions](../packages/core/test/core.test.mjs) |
| 8 · P2 · Repair limits | The proposer timeout targeted only the direct child and the size cap followed a whole-file read. Cleanup targets the process tree, and candidate reads stop at 64 KiB plus one byte to detect overflow. Tests cover descendant cleanup and both byte limits. [Repair limit regressions](../packages/cli/test/repair.test.mjs) |
| 9 · P2 · JSON stdout | Adapter import and execution logs shared canonical stdout. JSON-mode adapters run with their output descriptors connected to stderr. The integration test exercises console logging, stream writes and a direct descriptor write. [CLI stdout regression](../packages/cli/test/cli.test.mjs) |
| 10 · P2 · Release assertions | The Matrix suite now checks all six committed digest pins and match verdicts alongside real CLI bytes. Offline repair replay now reads and validates the full published baseline and scripted-control reports, baseline policy and run provenance. [Matrix pins](../tests/e2e/specs/matrix.spec.mjs) · [Offline capture](../packages/cli/test/released-repair.test.mjs) |

On the pre-fix build, the RED run exposed seven Node failures and four desktop Chromium failures. The helper-process and oversized-file controls already passed on the Windows runner. On Windows with Node v24.21.0, the remediation passed `npm run verify` with exit 0, including typecheck, production build, 48 Node tests, and 22 Playwright Chromium tests (11 desktop and 11 mobile). The Node coverage gate exited 0 with 96.98% lines, 87.63% branches, and 97.14% functions. The current Matrix pins and the published repair artifacts replayed without changing the recorded evidence. The remediation is recorded in the commit that introduces this Section 7 update. README and release-link updates are tracked for the release step.

### Pre-CI release audit of `b04c48b`

The ECC code-reviewer and security-reviewer workflows covered the changes since `4bf7dee`, including the verifier, repair boundary, worker handoff, four-view UI and release tests. Review found 0 P0, 1 P1 and 3 P2 findings.

| Priority | Observed failure | Resolution and regression |
|---|---|---|
| P1 | Starting another Lab or Matrix run left its previous bundle available to download. Both Chromium projects reproduced the stale download before the fix. | Starting a run invalidates evidence for its scope. The workbench tracks concurrent jobs by ID, and late replies update their originating scope. Tests hold real worker commands, change policy and view, then release older jobs in reverse order and inspect the downloaded Billing witness. [Worker races and keyboard checks](../tests/e2e/specs/workbench.spec.mjs) |
| P2 | The oracle detected the loss of a whole top-level object but marked its protected descendants as unclassified. | Classification now checks whether the request contained the top-level field. Four-level examples distinguish omission, nested wipe and ignored intended writes, including atomic arrays and an empty object. [Oracle regressions](../packages/core/test/core.test.mjs) |
| P2 | The frozen report pins could match two internally consistent envelopes with different proposal histories. | All six Matrix scopes and the captured Studio scope now have independent manifest pins. The six manifests were reconstructed from local CLI reports and the Studio manifest from committed repair artifacts. The original three-field API still supports report-only parity. [Release pins](evidence/slice-4/cli-digests.json) · [Bundle controls](../packages/core/test/evidence.test.mjs) |
| P2 | An unrelated IPC notification consumed the JSON CLI worker’s first reply slot. A background timer could keep a completed audit alive. | The worker tags its reply, flushes diagnostics and exits after sending it. The regression checks canonical stdout, each import and execution diagnostic, the failure exit code and completion before the adapter timer fires. [CLI regression](../packages/cli/test/cli.test.mjs) |

The core tests use reserved names as ordinary own JSON keys. They cover escaped and empty pointer tokens, ZWJ emoji, Devanagari combining marks, Hebrew, surrogate pairs and nested signed zero. All six content or digest mutations returned `mismatch`. Recursive member reordering preserved parity, and later mutations of all five caller inputs left the bundle bytes intact. A separate control changes proposal history while keeping report parity. [Core cases](../packages/core/test/core.test.mjs) · [Evidence controls](../packages/core/test/evidence.test.mjs)

The repair tests use the same valid proposal padded to 65,536 and 65,537 bytes. They check empty, truncated, concatenated and invalid UTF-8 output, unexpected proposal and operation fields, and a stale second proposal after a verified rejection. The browser checks operate all four views by keyboard at 1280 × 800 and 360 × 800, including the expanded evidence viewer. The production fixture fails on third-party requests, browser console errors and uncaught page errors. [Repair tests](../packages/cli/test/repair.test.mjs) · [Browser fixture](../tests/e2e/production-fixture.mjs)

**Pre-CI verdict: approved on Windows.** All four findings have regression coverage. On Node v24.21.0, `npm run verify` exited 0 with typecheck, the production build, 61 Node tests and 30 Chromium tests (15 desktop, 15 mobile). All four views passed the keyboard, viewport and network/error checks. On the first full run the mobile six-scope parity test exceeded its 30-second budget during concurrent audit work. The standalone full run passed that test in 21.7 seconds with the same assertions, timeout and zero automatic retries.

The compiled core, fixtures and CLI coverage gate exited 0 at 97.16% lines, 88.46% branches and 97.20% functions. The browser run supplies behavioral coverage separately. `npm audit --audit-level=high` reported zero known dependency vulnerabilities. ECC security lint scanned 35 files and flagged computed property access, variable filesystem paths, the sticky JSON tokenizer and public token comparisons. Review found no additional actionable P0–P2 issue from those warnings. Linux CI, a deployed-revision check and the public Pages smoke test remain release gates.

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

### Slice 3 local verification

- At RED checkpoint `c7555ad`, 11 Node tests failed at the missing repair command and desktop Chromium failed at the missing Verify policies button.
- All 11 scripted Node tests passed before the live capture. They cover invalid JSON, stale digests, policy bounds, duplicate paths, timeouts, child process errors, naive rejection with witness feedback, fresh baseline application, and bounded exhaustion.
- The offline release test audits the captured Codex proposal and scripted control against the frozen suite. Compiled Node coverage was 97.59% lines, 88.73% branches, and 97.35% functions.
- On Windows with Node 24, `npm run verify` exited 0. Typecheck and production build passed, along with 35 Node tests and 10 desktop/mobile Chromium tests. The Studio replay exported bytes identical to the captured CLI report.

Build with `npm run build` and export the frozen repair contract from the repository root. Use a new output directory for each run. On Windows, `OLDTAB_CODEX_EXECUTABLE` accepts an absolute path to the native Codex executable.

```powershell
node --input-type=module -e "import {writeFileSync} from 'node:fs'; import {canonicalize} from '@oldtab/core'; import {bundledSuite} from '@oldtab/fixtures'; writeFileSync(process.argv[1], canonicalize(bundledSuite));" bundled-contract.json
node packages/cli/bin/oldtab.mjs repair --adapter packages/fixtures/dist/baseline.js --contract bundled-contract.json --out repair-run
```

### Slice 4 local verification

- At RED checkpoint `34e4d42`, three Node checks failed at the missing bundle API. Two desktop Chromium tests failed at the missing CLI parity and custom-input evidence states.
- The Vault tests download canonical evidence, copy both digests, execute the copied public `replay` test with the repaired and baseline policies, and inject a mismatched CLI pin. The shared network gate fails any request outside the local `/oldtab/` production base. The tests cover local font loading, direct hash refresh, visible focus, keyboard navigation, and reduced motion.
- On Windows with Node 24, `npx playwright install chromium` and `npm run verify` exited 0. Typecheck and production build passed, along with 38 Node tests and 16 desktop/mobile Chromium tests. Compiled Node coverage was 97.73% lines, 89.32% branches, and 97.64% functions.
- Preview with `npm run preview --workspace @oldtab/demo` after building. The Pages artifact root is `apps/demo/dist/oldtab`.

Inspect the worked examples in [SPEC.md](../SPEC.md) and use the documentation checks in [AGENTS.md](../AGENTS.md). After release, record the checkout tag, acceptance commands, artifact paths, exit codes, and digests.
