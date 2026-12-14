# Old Tab

**A save can return 200 OK and still erase your delivery instructions.** In the first 15 seconds, type and save a note in Today’s Tab, then save from Yesterday’s Tab. Inspect the vanished note and replay the same request with the repair.

## Live Demo & Walkthrough


- **Live Interactive Workbench (Zero API Keys, 100% Offline in Browser):** https://ambar-py-404.github.io/oldtab/
- **67-Second Demo Walkthrough Video (`v1.0.0` Release):** https://github.com/ambar-py-404/oldtab/releases/tag/v1.0.0

| View | What to try |
|---|---|
| Live Skew Lab | Reproduce silent data loss using your own delivery instruction. |
| Failure Matrix | Compare baseline, naive and verified policies across Order and Billing Profile. |
| CEGIS Repair Studio | Inspect the verified Codex proposal and the separately labeled scripted negative control. |
| Custom Sandbox | Paste your own JSON and test update behavior in a local browser worker. |
| Evidence Vault | Compare CLI and browser digests, download canonical evidence and copy a runnable Node test. |

## Run locally

Use Node 24 and npm. The release gate runs 93 tests across Node (61), Chromium desktop (16) and Chromium mobile (16).

```sh
npm ci
npx playwright install chromium
npm run build
npm run verify
npm run preview --workspace @oldtab/demo
```

Open [the local production workbench](http://127.0.0.1:4173/oldtab/). On Linux CI, install Chromium with `npx playwright install --with-deps chromium`. Record the five-view walkthrough with `node scripts/record-demo.mjs` after building. The video appears at `artifacts/oldtab-demo.webm`.

## CLI

Build first from the repository root. Audit and replay accept custom adapters that implement the public verifier interface. Automated repair targets the pinned Order and Billing Profile policy and uses a locally authenticated Codex CLI. The browser and CI use zero AI API keys. CI replays captured proposals offline.

```sh
node packages/cli/bin/oldtab.mjs audit --adapter packages/fixtures/dist/baseline.js --contract packages/fixtures/src/order-contract.json --format json
node packages/cli/bin/oldtab.mjs replay --adapter packages/fixtures/dist/repaired.js --contract packages/fixtures/src/order-contract.json --case Order-omit --format json
node --input-type=module -e "import {writeFileSync} from 'node:fs'; import {canonicalize} from '@oldtab/core'; import {bundledSuite} from '@oldtab/fixtures'; writeFileSync('bundled-contract.json', canonicalize(bundledSuite))"
node packages/cli/bin/oldtab.mjs repair --adapter packages/fixtures/dist/baseline.js --contract bundled-contract.json --out repair-run
```

Use a new output directory for each repair. Exit code `0` means pass, `1` means a completed failure or an exhausted repair loop, and `2` means an input or execution error.

## Project documents

- [Specification and independent worked examples](SPEC.md)
- [Contributor rules and verification](AGENTS.md)
- [Codex Evidence Pack](docs/codex-evidence-pack.md)
- [Download the single-file submission PDF](docs/OldTab-Codex-Evidence-Pack.pdf)
