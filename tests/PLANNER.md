# Structured planner sandbox
Executed in isolated JS: 23 PASS, 0 FAIL. Tests exercise actual planner and approval verifier with a mock equality digest, not real GD catalog, owner identity, Apps Script or semantic judgment. No live deployment.

| Test | Result |
|---|---|
| Plan construction is deterministic and read-only | PASS |
| Formal IDs skip active and retired IDs; cross-file TMP resolved | PASS |
| Old branch rebases on current snapshot | PASS |
| Partial, unstable or stale catalog rejected | PASS |
| Missing complete ID registry rejected | PASS |
| Wrong project rejected | PASS |
| Unsealed or changed bundle rejected | PASS |
| Conflicting or duplicate READY entries blocked | PASS |
| Merged bundle not planned again | PASS |
| Unverified dependency rejected | PASS |
| Verified dependency TMP reference resolved | PASS |
| Wrong TMP namespace and duplicate operations blocked | PASS |
| Unknown and embedded TMP references fail closed | PASS |
| Different fields preserve concurrent update | PASS |
| Same-field conflict blocks entire proposal | PASS |
| Already applied field produces no-op | PASS |
| Unknown path and delete operation denied | PASS |
| Markdown injection and ambiguous tables rejected | PASS |
| Exact duplicate payload requires review | PASS |
| Same table add followed by update preserves row | PASS |
| Approval envelope verifies exact proposal and plan | PASS |
| Unapproved proposal cannot become executable plan | PASS |
| Tampered approval or plan rejected | PASS |
