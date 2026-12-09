# Old Tab

**A save can return 200 OK and still erase the customer’s delivery instructions.** Old Tab will let you type an instruction in today’s tab, change the recipient from yesterday’s tab, and inspect the request that erased your words.

## What the verifier checks

Old Tab exercises a team’s actual serializer and update handler against a declared set of records and edits. The contract checks both the intended change and the values that should survive it. Order and Billing Profile examples cover omitted fields, partial nested writes, stale defaults and intentional clears. Each failure yields a replayable witness with the original request, status, before/after storage and SHA-256 digest.

## Project status

The repository is at specification review. The next slice introduces the npm workspace. The planned workbench includes the Live Skew Lab, Failure Matrix, CEGIS Repair Studio and Evidence Vault. Release acceptance requires the browser and Node CLI to produce identical canonical evidence.

## Read the project

- [Specification and worked examples](SPEC.md)
- [Contributor rules and verification commands](AGENTS.md)
- [Codex evidence pack and release status](docs/codex-evidence-pack.md)
