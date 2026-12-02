# Pending MR catalog sandbox verification

Isolated JavaScript reference-model execution: **25 PASS, 0 FAIL**; 1000 MR backlog scenario. Run `node tests/pending_queue_sandbox.cjs` (Node.js 18+).

| Test | Result |
|---|---|
| 1000 MR backlog selects bounded deterministic batch | PASS |
| Priority and focus do not bypass readiness | PASS |
| Pagination follows every page and terminal cursor | PASS |
| Pagination cap yields partial not empty or complete | PASS |
| Broken cursor and page error both fail closed | PASS |
| Partial receipt listing cannot infer pending or merge eligibility | PASS |
| Unstable census prevents selection despite complete pagination | PASS |
| Duplicate envelopes for same bundle collapse | PASS |
| Conflicting manifests for same bundle block | PASS |
| Identical receipt re-listing does not invent ambiguity | PASS |
| Conflicting receipts block merge and archival | PASS |
| Foreign project and unsealed MR are not eligible | PASS |
| Unverified receipt is not accepted as dependency evidence | PASS |
| Dependency chain advances only after actual verified receipt | PASS |
| Missing and cyclic dependencies do not enter ready queue | PASS |
| Receipt ambiguity blocks dependent MR | PASS |
| Sibling replacements block the original and both children | PASS |
| Replacement after confirmed merge must rebase | PASS |
| Conflict receipt excludes ready queue | PASS |
| Overlay is always provisional and bounded | PASS |
| Partial scan permits only explicit provisional overlay | PASS |
| Archive requires confirmed receipt, clean journal and grant | PASS |
| Logical archive retains dependency receipt and TMP map | PASS |
| Old summary is not authorization after live conflict appears | PASS |
| New replacement arriving during discovery invalidates census | PASS |

Limits: in-memory deterministic catalog, assumed listing completeness/stability and verified receipts; not actual Drive pagination, ACL, indexing, archival, token benchmark, parallel API calls, or AI semantic judgment. Priority/focus are illustrative inputs; no automatic scheduler or exclusive lock. Logical archive does not remove source data. No live GD verification.
