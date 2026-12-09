# Old Tab · Codex evidence pack

## 1. Live demo and release links

Stage at review: first half of Slice 0, documentation only. Public repo: [pending URL]. Pages lab: [pending URL]. Runnable release: [pending tag and URL]. Release verification: [pending Actions run].

## 2. Rubric-to-evidence index

| Judging area | Evidence to inspect | Current state |
|---|---|---|
| Lifecycle coverage and depth · 30 | Discovery comparison, approved architecture, implementation commits, review findings, release run | Discovery and planning summarized below |
| Codex capability use and fit · 25 | Structured proposals, verifier rejection and verified repair | Contract specified |
| Model and reasoning discipline · 20 | Stage ledger, selection rationale, observed escalations and outcomes | Attribution fields pending |
| Working result and craft · 15 | Release URL, cold-load walkthrough, CLI/browser byte parity | Acceptance criteria specified |
| Problem and originality · 10 | Successful save losing a user value across versions; two independent domains and a deliberate clear | Hand-checked cases in [SPEC.md](../SPEC.md) |

## 3. Lifecycle timeline and commits

| Stage | Decision and outcome | Commit or associated record | Screenshot or transcript |
|---|---|---|---|
| 0 · Discovery | Compared Old Tab, Last Cent, Skipped Check and Second Import with Flakehunt. Selected Old Tab for a visible storage failure and a bounded independent verification oracle. ECC product-lens and deep-research informed the comparison. | [fill associated commit if one exists, otherwise use chat reference] | [fill path under docs/evidence/] |
| 1 · Planning | Approved Node 24 ESM workspaces, shared verifier, Order and Billing adapters, four failure classes, bounded repair loop and four Pages views. Follow-up decision locks the Git root to D:\oldtab and browser CI to Chromium desktop/mobile. | [fill planning record or associated commit] | [fill path under docs/evidence/] |
| Slice 0a · Specification | Authored the documentation contract and initial evidence ledger using ECC contract-first and delivery-gate guidance. Review pending. | [fill documentation commit] | [fill path under docs/evidence/] |
| Slice 0b · Mechanical scaffolding | Scheduled after document review | [pending] | [pending] |

## 4. Model and effort ledger

| Stage | Actual model ID | Actual reasoning effort | Why and outcome | Usage / source |
|---|---|---|---|---|
| 0 discovery | [fill exact ID] | [fill actual] | Compare feasibility, prior art and judging criteria | [fill screenshot or run reference] |
| 1 planning | [fill exact ID] | [fill actual] | Resolve adapter, oracle and evidence boundaries | [fill screenshot or run reference] |
| Slice 0a specification | [fill exact ID] | [confirm actual; high requested] | Hand-check field presence, intentional clears and repair acceptance | [fill run reference] |
| Slice 0b scaffolding | [pending actual ID] | [pending actual; low planned] | Record model switch and outcome after running mechanical gates | [pending] |

For new entries include command or chat reference, input/output commits, effective configuration, measured usage when available, and a short outcome. Use “unavailable” for metadata the runtime did not expose.

## 5. Baseline, rejected repair, and accepted repair

Pending capture. Record contract and baseline SHA-256, each proposal’s origin and digest, the rejected deliberate-clear witness, accepted patch, and final full-suite counts. Link curated artifacts under docs/evidence. Preserve attempt order.

## 6. Browser/CLI parity and Pages proof

Pending implementation. Link canonical CLI and browser reports for two domains × three policies and the custom Unicode input. Record full-byte comparison, both digests, Chromium desktop/mobile jobs, Pages base path, deployed commit and timed walkthrough.

## 7. Review findings and resolutions

Pending review. For each finding record severity, affected contract, review evidence, fixing commit and independent rerun. Include unresolved issues in the release decision.

## 8. Reproduction commands and declared bounds

Today, inspect the worked examples in [SPEC.md](../SPEC.md) and use the documentation checks in [AGENTS.md](../AGENTS.md). After release, insert the exact checkout tag, install/audit/replay commands, artifact paths, expected exit codes and digests from that release. Report exclusions, fixture dimensions and incomplete runs explicitly.
