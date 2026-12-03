# Service catalog scanner sandbox
Executed in isolated JavaScript: 29 PASS, 0 FAIL. Mock Drive adapter and deterministic noncryptographic digest; Node/CI uses SHA-256. No live Apps Script/Drive, ACL, API completeness, actual page timing or multi-thread testing. Two equal scans are a conservative observation, not an atomic snapshot. No real data used.

| Scenario | Result |
|---|---|
| Empty stable catalog is complete | PASS |
| Multi-page scan finds all sealed MR and deterministic output | PASS |
| Listing order does not affect digest | PASS |
| Receipt identifies MERGED and unlocks dependent MR | PASS |
| Missing or cyclic dependencies remain blocked | PASS |
| Reserved receipt does not unlock dependencies | PASS |
| Conflict record prevents proposal selection | PASS |
| Replacement blocks predecessor; merged predecessor requires rebase | PASS |
| Sibling replacements are ambiguous | PASS |
| Supersession cycles blocked | PASS |
| Duplicate MR envelope blocks bundle | PASS |
| Duplicate reserved and real receipt rejected | PASS |
| Tampered bundle digest rejected | PASS |
| Wrong project or workspace rejected | PASS |
| Bundle outside configured branch folder rejected | PASS |
| Unknown legacy receipt is not ignored | PASS |
| Explicit non-data file digest is checked | PASS |
| Page budget never yields a false complete census | PASS |
| File budget stops entire scan | PASS |
| Repeated page token fails closed | PASS |
| Repeated file ID across pages rejected | PASS |
| API error propagates without complete result | PASS |
| Pending journal blocks census | PASS |
| Completed journal must match exact latest receipt | PASS |
| Main changes during scan cause refusal | PASS |
| New MR between scans invalidates census | PASS |
| Content change between scans invalidates census | PASS |
| Envelope cannot spoof observed Drive file ID | PASS |
| Receipt outcome and target identity must be consistent | PASS |
