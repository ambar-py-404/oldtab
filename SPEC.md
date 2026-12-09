# Old Tab specification

## 1. Problem and 15-second acceptance

A customer edits a recipient in an older browser tab. The new server returns 200, yet the order loses instructions the old client could never express. Old Tab runs the actual client serializer and update handler over a finite contract and reports the first storage invariant they violate. The judge must see their own words disappear within 15 seconds of opening the release URL, with at most two clicks after typing. The request, status and storage diff must come from the same execution.

## 2. Order and Billing fixtures

These worked examples are the minimum regression corpus. Each cell contains a complete JSON value. For Order use path `/orders/1`; for Billing use `/billing-profiles/1`. Every request uses method `PUT`, headers `{"content-type":"application/json","x-client-version":"<client>"}` with the Client column substituted, and exactly the body shown. Every listed outcome returns status 200. The resource key is in the URL. Optional fields absent from the seed are absent from storage. All values are synthetic.

| Case | Client | Before | Request body | Failing after | Required after |
|---|---|---|---|---|---|
| Order-omit | v1 | `{"recipient":"Ada","deliveryInstructions":"Use side door"}` | `{"recipient":"Bea"}` | `{"recipient":"Bea"}` | `{"recipient":"Bea","deliveryInstructions":"Use side door"}` |
| Order-nested | v1 | `{"shippingAddress":{"street":"Oak","gateCode":"G7"}}` | `{"shippingAddress":{"street":"Elm"}}` | `{"shippingAddress":{"street":"Elm"}}` | `{"shippingAddress":{"street":"Elm","gateCode":"G7"}}` |
| Order-default | v1 | `{"recipient":"Ada","deliveryPreference":"scheduled"}` | `{"recipient":"Bea","deliveryPreference":"standard"}` | `{"recipient":"Bea","deliveryPreference":"standard"}` | `{"recipient":"Bea","deliveryPreference":"scheduled"}` |
| Order-clear-empty | v2 | `{"deliveryInstructions":"Use side door"}` | `{"deliveryInstructions":""}` | `{"deliveryInstructions":"Use side door"}` | `{"deliveryInstructions":""}` |
| Order-clear-null | v2 | `{"deliveryInstructions":"Use side door"}` | `{"deliveryInstructions":null}` | `{"deliveryInstructions":"Use side door"}` | `{"deliveryInstructions":null}` |
| Billing-omit | v1 | `{"billingName":"Ada","invoiceEmail":"billing@example.test"}` | `{"billingName":"Bea"}` | `{"billingName":"Bea"}` | `{"billingName":"Bea","invoiceEmail":"billing@example.test"}` |
| Billing-nested | v1 | `{"billingAddress":{"street":"Oak","taxId":"TEST-7"}}` | `{"billingAddress":{"street":"Elm"}}` | `{"billingAddress":{"street":"Elm"}}` | `{"billingAddress":{"street":"Elm","taxId":"TEST-7"}}` |
| Billing-default | v1 | `{"billingName":"Ada","statementDelivery":"email"}` | `{"billingName":"Bea","statementDelivery":"paper"}` | `{"billingName":"Bea","statementDelivery":"paper"}` | `{"billingName":"Bea","statementDelivery":"email"}` |
| Billing-clear-empty | v2 | `{"invoiceEmail":"billing@example.test"}` | `{"invoiceEmail":""}` | `{"invoiceEmail":"billing@example.test"}` | `{"invoiceEmail":""}` |
| Billing-clear-null | v2 | `{"invoiceEmail":"billing@example.test"}` | `{"invoiceEmail":null}` | `{"invoiceEmail":"billing@example.test"}` | `{"invoiceEmail":null}` |

The first three rows for each domain use the baseline policy. The two clear rows use the naive repair. For omission and default cases the sole edit is Ada → Bea. For nested cases the sole edit is Oak → Elm. Each clear case edits only the displayed leaf. Compare the entire final record to the required result. This catches silent extra writes and handlers that preserve every old value by ignoring the requested edit.

## 3. Version and edit semantics

The v2 server accepts v1 and v2 writes. The v1 client can edit the name and street. Its manifest declares the instruction/email and gateCode/taxId paths unknown. When a preference is present in the domain fixture, the old serializer synthesizes its legacy default on name saves regardless of storage. The legacy UI cannot edit that preference. The v2 client can write each field, including deliberately selecting the old default. The oracle receives the semantic edit. The handler receives only request-visible information, the stored record and the server version.

The suite declares ordered, finite sets of seeds, client projections, edits and compatible pairs. For each seed in the table include its listed edit and a fresh-client control on the same seed. A v2 name or street save submits only edited leaves; a v2 explicit preference change submits that preference even when it equals the old default. Include v2 writes of both old defaults and v2 clears to both empty representations. Deduplicate identical case inputs. A case whose existing value equals the intended value is a separate no-op control. Enumerate only applicable combinations, record excluded tuples and reasons, and refuse an empty suite or duplicate case IDs.

## 4. Public adapter and CLI contracts

`packages/core` exports audit(contract, adapter) and replay(contract, adapter, caseId), both returning promises. An adapter provides read(record, clientVersion), serialize(view, edit, clientVersion) and apply({record, request, serverVersion}). Apply returns {status, record}. The request carries method, path, headers and body. Run actual application code with injected deterministic storage and fresh JSON inputs per case. Reject invalid JSON values, thrown exceptions, mutated inputs and invalid adapter outputs as execution errors. The separately authored contract computes the expected record by applying the declared edit to the seed. It never imports the candidate policy.

The Node 24 CLI accepts compiled ESM modules with a default adapter export, resolves native paths through file URLs, and supports:

- `oldtab audit --adapter <module.mjs> --contract <file.json> --format text|json`
- `oldtab replay --adapter <module.mjs> --contract <file.json> --case <id> --format text|json`
- `oldtab repair --adapter <module.mjs> --contract <file.json> --out <new-directory>`

Text is the default. JSON mode emits one document to stdout, diagnostics to stderr. Exit 0 for pass, 1 for a completed failing audit/replay or exhausted valid proposals, and 2 for input, protocol or execution errors. Repair-enabled adapters expose the baseline policy and a factory that returns a handler bound to the candidate policy. The bundled demonstration adapter routes both resources and its contract covers both domains.

## 5. Case enumeration, invariants, and witness ordering

Visit every applicable tuple. Assert expected status, intended writes, and preservation of every remaining path. Record all failed predicates. Classify omission by an absent top-level request key, nested wipe by an included parent missing the protected child, stale default by a synthesized legacy value, and deliberate clear by a present v2 empty or null value. Preserve unclassified status or storage failures in the report. The smallest witness per class and overall minimizes, in sequence, semantic edit count, changed storage leaf count, canonical request UTF-8 length, case ID, invariant ID. Count an added or deleted subtree by its terminal leaves, with empty containers counting as one. Arrays are atomic edit leaves. Compare strings by UTF-16 code units. Rank all failures after enumeration. Report enumerated, executed, passed, failed and excluded counts. Never report an incomplete run as passed.

## 6. Canonical evidence and replay

Witness payload v1 contains format version, domain, case ID, contract digest, client/server version, semantic edit, method/path/headers/body, response status, before record, after record and invariant ID, JSON Pointer, expected and actual observations. Each observation is either {"present":false} or {"present":true,"value":…}. Keep missing keys absent in the raw request and records. Escape JSON Pointer tokens per RFC 6901.

For every digest, start with the identified JSON payload excluding its enclosing digest. Validate the RFC 8785 input domain before information is lost: reject duplicate names at text ingress, malformed Unicode including lone surrogates, nonfinite numbers, and non-JSON JS values. Use IEEE 754 binary64 numbers and reject unsafe integers at Old Tab input boundaries. Preserve Unicode strings without normalization. Recursively sort object keys by unsigned UTF-16 code units on unescaped names, retain array order, and serialize strings and numbers per JCS/ECMAScript (including negative zero as 0). Emit no whitespace, BOM or trailing newline. Hash those UTF-8 bytes using Web Crypto SHA-256 and encode 64 lowercase hexadecimal digits. Never hash pretty-printed output. [RFC 8785](https://www.rfc-editor.org/rfc/rfc8785.html)

Hash the validated contract document, each witness payload, and each proposal separately. The bundle manifest contains format version, contract digest, canonical report digest, witness digests sorted by case ID then invariant ID, and proposal digests in attempt order. Hash the manifest and put its digest in the outer envelope. Exclude times, host paths, model details and commit metadata from deterministic payloads. Record them in a separate provenance manifest. Replay must regenerate evidence from inputs. The regression snippet must call public replay and assert the intended storage outcome, so it fails against the broken handler and passes against the verified one.

## 7. Repair policy and acceptance

A repair candidate replaces entries in one shared policy for the bundled routes. The four baseline entries are missing=drop, objects=replace, legacyDefaults=apply, explicitEmpty=write. Missing governs omitted top-level keys; objects governs provided nested maps; legacyDefaults applies only to declared v1 synthesized paths; explicitEmpty governs supplied empty strings and nulls. Evaluate legacy path eligibility before applying writes. Retain omitted fields when configured; merge supplied nested leaves when configured. Ignoring an explicit empty leaves its stored value intact. The naive policy uses retain, mergeLeaves, skipImplicit, ignore respectively. The reference uses write for the last entry. Keep reference outcomes independent from implementation.

Use this closed output schema with `codex exec --sandbox read-only --json --output-schema <schema> --output-last-message <candidate>`. Pass argv directly and record actual settings. The CLI independently validates the final JSON.

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": [
    "schemaVersion",
    "baselineSha256",
    "ops"
  ],
  "properties": {
    "schemaVersion": {
      "type": "string",
      "enum": [
        "oldtab-repair/1"
      ]
    },
    "baselineSha256": {
      "type": "string",
      "pattern": "^[0-9a-f]{64}$"
    },
    "ops": {
      "type": "array",
      "minItems": 1,
      "maxItems": 4,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": [
          "op",
          "path",
          "value"
        ],
        "properties": {
          "op": {
            "type": "string",
            "enum": [
              "replace"
            ]
          },
          "path": {
            "type": "string",
            "enum": [
              "/missing",
              "/objects",
              "/legacyDefaults",
              "/explicitEmpty"
            ]
          },
          "value": {
            "type": "string",
            "enum": [
              "drop",
              "retain",
              "replace",
              "mergeLeaves",
              "apply",
              "skipImplicit",
              "ignore",
              "write"
            ]
          }
        }
      }
    }
  }
}
```

Allow each path only its corresponding pair of values in the order given here: /missing {drop, retain}, /objects {replace, mergeLeaves}, /legacyDefaults {apply, skipImplicit}, /explicitEmpty {ignore, write}. Require the current baseline digest and unique paths. Apply operations to a fresh baseline copy each attempt. Validate before execution. A repeated valid policy reuses its observed counterexample only after rerunning the audit. Invalid output or timeout records a tooling failure (exit 2). A valid failing candidate records its smallest witness and supplies it to the next attempt. Bound the loop to three invocations, 120 seconds each, and at most one escalation on the third. Verify every executable candidate against the complete contract, including both domains for the published suite. Accept exactly zero failures and zero execution errors.

Persist baseline, proposals, canonical reports, rejected witnesses, accepted patch if one passes, and provenance in a new run directory. Mark partial runs incomplete. A scripted negative control must always demonstrate the deliberate-clear regression. Label authorship accurately if the live model does not propose that control. CI replays recorded candidates offline.

## 8. Workbench views

Deploy a responsive React/Vite workbench with four hash routes under the repository Pages base. Bundle fonts and evidence locally. A worker imports the released core and handlers. Across routes, persist the selected run and make the active domain, candidate and result visible. Distinguish a custom one-case replay from the frozen suite.

| View | Primary composition and acceptance |
|---|---|
| Live Skew Lab (#/lab, default) | Two editorial panels for Today’s Tab v2 and Yesterday’s Tab v1. Type and save the note, then save the preloaded recipient edit from v1. Keep 200 OK beside a struck-through removed value. Expand exact request and storage diff. Repair replay begins with the identical pre-save record. |
| Failure Matrix (#/matrix) | Domain switch above four selectable class rows. Each row shows candidate, executed count and textual verdict. Selecting a failure opens its minimum witness. Running both domains recomputes all cells. |
| CEGIS Repair Studio (#/repair) | Compare the candidate policy changes side by side. Verify both live. Pin the rejected clear witness beside the accepted complete-suite result. Show candidate origin and allow inspection of the offending leaf. |
| Evidence Vault (#/evidence) | Display bundle digest, copyable regression snippet, downloadable canonical bytes, and recorded CLI versus freshly computed browser digest for the identical contract and policy. Show mismatch explicitly and disable any verified badge on incomplete runs. |

Use the 60/30/10 composition target on desktop and mobile: ink canvas (#101214), charcoal panels (#202428), accent and status treatment for the remaining emphasis. Use warm off-white text, amber primary controls, labeled red removals and green passes. Use locally bundled Geist for editorial type and IBM Plex Mono for payloads and hashes. Keep the judge’s actions and the verdict above the fold on desktop. Stack the source and resulting diff in reading order on mobile. Use persistent navigation, visible keyboard focus, polite live result announcements and 120–180 ms transitions triggered by the actual result. Respect reduced motion. Reserve detailed JSON for inspection after the storage change is visible.

## 9. Verification, release gates, and scope limits

Run Node checks on Windows and Linux. Test production Pages assets in Playwright Chromium at 1440×900 and 390×844. Compare downloaded canonical report bytes and SHA-256 with a real CLI invocation for both domains and baseline, naive and verified policies plus a Unicode custom case. Test hash-route refresh, keyboard access, blocked third-party requests, repair replay and evidence export. Use readiness signals and DOM assertions with zero fixed sleeps. Record a timed cold-load walkthrough for the 15-second target. Release only the verified build, then smoke-test the deployed URL and link the tag and CI run in the pack.

Coverage is exhaustive within the declared finite suite. Adapter determinism and accurate declarations of legacy write capabilities are integration requirements. An ambiguous legacy request lacking sufficient intent information must be identified as outside the declared contract.
