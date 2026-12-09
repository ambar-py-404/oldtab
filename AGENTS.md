# Working on Old Tab

## 1. Repository map and commands

Run commands from the Git root in D:\oldtab. At kickoff run `git rev-parse --show-toplevel`, `git status --short --branch`, and `node --version`. Require the intended repository and Node major 24. Inspect existing edits before changing their files.

`SPEC.md` owns behavior and goldens. Planned workspace owners are packages/core (portable verifier), packages/fixtures (both domains and frozen contracts), packages/cli (Node entry point and repair process), apps/demo (browser workbench), and tests/e2e (production-build parity). README owns the public entry point. docs/codex-evidence-pack.md owns run provenance.

## 2. Node 24, ESM, and portability rules

Use npm workspaces, one root lockfile, strict TypeScript and explicit ESM exports. Resolve compiled relative imports with .js extensions. Use file URLs to load adapter modules on Windows. Core and fixtures may use portable Web APIs. Keep filesystem, child processes, credentials and Node built-ins in the CLI or build/test tooling. Browser code imports the public core entry point. Invoke CLIs with argv arrays and cover paths containing spaces.

## 3. Determinism and fixture ownership

Keep timestamps, machine paths and model responses outside verdict computation. Clone case inputs, detect mutation, and preserve absence, null and empty strings. Order cases explicitly and hash canonical bytes as specified. Use the checked examples to author independent expected records. Changing a golden requires a documented semantic reason and a review of both domains. Choose fixtures and the oracle before capturing a repair.

## 4. Repair boundaries and protected oracle inputs

Pin the baseline and contract digests. Give Codex read-only access and accept only the SPEC policy schema. Validate JSON, allowed path/value pairs and budgets; reject malformed output before policy application. Run valid candidates against the frozen entire suite. Never let a proposal modify the verifier, fixture corpus, expectations, serializer or coverage. A skipped check, missing artifact or partial execution cannot yield a pass. Label scripted and model-authored proposals separately.

## 5. Required checks by change type

Today’s documentation gate runs from the root in PowerShell:

```powershell
git status --short --branch
git check-ignore -q -- .ecc/probe
if ($LASTEXITCODE -ne 0) { throw 'Restore the .ecc/ ignore rule' }
$trackedEcc = git ls-files -- ':(glob)**/.ecc/**'
if ($LASTEXITCODE -ne 0 -or $trackedEcc) { throw 'Git must track zero ECC runtime files' }
git diff --check
git diff --cached --check
```

Preserve the existing `.ecc/` ignore rule, including nested runtime directories. Never force-add them. Inspect untracked Markdown directly since Git diff excludes it. Keep credentials, raw local logs and personal paths out of published evidence; curate relevant excerpts into docs/evidence with attribution.

The commands below are acceptance contracts for upcoming slices. Scaffolding must define the corresponding root scripts before their gates become runnable. An absent gate is pending.

| Change | Required commands from root |
|---|---|
| Clean install and CI | `npm ci`, `npm run typecheck`, `npm test`, `npm run build` on Windows and Linux with Node 24 |
| Core, fixture, schema or CLI | `npm run typecheck`, `npm test`, `npm run build`. Include all domain/class goldens, independent witness ranking, JCS vectors, mutation controls, exit codes and scripted repair failures. |
| UI, evidence, core or adapter affecting browser parity | After build, `npx playwright install chromium` (Linux CI: `npx playwright install --with-deps chromium`), then `npx playwright test --project=chromium-desktop --project=chromium-mobile`. The configured web server serves the built Pages subtree. |
| Release | All preceding gates, a production URL smoke test, matching deployed source revision, and an evidence-pack review. Record actual commands, exit codes and artifact links. |

Fail tests on byte or digest mismatch, unexpected browser errors, or incorrect suite counts. Use local immutable fixtures and observable UI completion. Keep CI offline during repair replay. Use zero automatic Playwright retries for release acceptance and keep a trace on failure.

## 6. Model and effort policy

| Task | Planned assignment | Reason |
|---|---|---|
| Discovery and planning already performed | Transcribe actual IDs/settings from session evidence | Retrospective attribution must be verifiable |
| Slice 0 semantic specification, independent oracle and difficult ambiguity review | gpt-6.2-astra / high | Missing and explicit writes require independent reasoning |
| Mechanical workspace scaffolding, fixture transcription, copy cleanup and evidence assembly | gpt-6.2-sol / low | Bounded changes with mechanical checks |
| Core, adapters, CLI, UI and integration tests | gpt-6.2-sol / medium | Multiple interfaces and observable behavior |
| Repair proposals | gpt-6.2-sol / medium for attempts 1–2; gpt-6.2-astra / high for attempt 3 after two verified rejections | Escalate on evidence within the fixed budget |
| Final independent review | gpt-6.2-astra / high | Review public contract, parity and release evidence |

Log actual settings, why they fit, commit and observed outcome for each run. Record any unavailable model and the actual substitution. The next mechanical scaffolding session gets its own row recording the high-to-low switch. Deterministic tests decide pass or fail.

## 7. Evidence capture, review, and release

Keep each slice reviewable with its own commit and gate results. Record historical evidence at the stage where it occurred. Preserve a genuine rejected candidate when available. Store selected synthetic witnesses, proposals and safe run excerpts under docs/evidence. Before tagging, review the release commit, execute the full Chromium desktop/mobile parity gate and smoke-test the published build. A failing or unavailable required check keeps the release pending.
