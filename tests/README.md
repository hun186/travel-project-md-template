# Sandbox protocol verification

2026-12-02 isolated JavaScript runtime: 27 PASS, 0 FAIL; 20 deterministic interleavings. The legacy negative control passes when expected data loss is reproduced. Reproduce: `node tests/branch_protocol_sandbox.cjs` (Node.js 18+, no packages/network/credentials).

This is a reference model, not execution of Markdown instructions or a Google Drive API implementation. Interleavings are deterministic, not real concurrent threads. The external exclusive grant is assumed, not a real lock. Semantic decisions are modeled as explicit inputs, not AI quality tests; exact dedup is illustrative. Record writes are grouped in the model, not per-file Drive transactions. Live connector behavior, ACL, actual file readbacks, old-agent bypass, real multi-file crash boundaries and cross-platform E2E remain unverified. No production data used; do not mark live validation PASS.

| Test | Result |
|---|---|
| Legacy lost update (negative control) | PASS |
| All 20 two-writer submission interleavings | PASS |
| No exclusivity, submit only | PASS |
| Second merger denied by simulated external grant | PASS |
| Distinct formal IDs in both merge orders | PASS |
| Same bundle, different MR, idempotent | PASS |
| Exact duplicate is a no-op with receipt | PASS |
| Distinct observation dates retained | PASS |
| Stale base, disjoint fields merge | PASS |
| Same field conflict blocks entire batch | PASS |
| Same proposed value no-op | PASS |
| Unsealed bundle rejected | PASS |
| Sealed bundle cannot be overwritten | PASS |
| Missing and cyclic dependencies blocked | PASS |
| Dependency resolves temporary reference | PASS |
| Unresolved temporary reference blocked | PASS |
| Opposing evidence coexists | PASS |
| Explicit semantic/authority gate blocks batch | PASS |
| Unknown base and wrong project blocked | PASS |
| Superseded pending bundle not replayed | PASS |
| Replacement of merged bundle requires rebase | PASS |
| Crash at each of five durable boundaries | PASS |
| IN_PROGRESS blocks next MR | PASS |
| CLEAN before receipt, no double revision | PASS |
| Unexpected external write during recovery preserved | PASS |
| Receipt pending journal blocks next merge | PASS |
| Pure read and branch submit do not advance revision | PASS |
