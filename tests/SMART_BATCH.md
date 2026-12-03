# Smart review batch sandbox
23 PASS, 0 FAIL in isolated JS. Actual planner/review/provider with mock HTTP, storage and digest; batch callbacks simulate conditional merge, tested separately by auto_merge_sandbox. No live Drive, Apps Script, model, actual cost or ACL testing.

| Test | Result |
|---|---|
| Real provider result reserved then persisted; exact cache avoids repeated call | PASS |
| No call budget never reserves or sends | PASS |
| Provider consent rejection does not reserve | PASS |
| Lost reservation write acknowledgement prevents transmission and retry | PASS |
| Unknown network outcome remains reserved, no automatic retry | PASS |
| Lost completed write acknowledgement is recoverable by exact cache | PASS |
| Changed consent before reservation stops transmission | PASS |
| Changed context after transmission leaves uncertain slot | PASS |
| Tampered cache result denied | PASS |
| Changed provider or consent cannot reuse slot | PASS |
| Duplicate concurrent send sees reserved slot | PASS |
| High-risk or missing export clearance rejected before send | PASS |
| Batch call budget bounded and independent of merge budget | PASS |
| Cached review can merge without external call budget | PASS |
| Missing attestation does not authorize writes | PASS |
| High-risk changes bypass reviewer and go manual | PASS |
| Review uncertainty stops whole batch | PASS |
| Non-PASS review remains manual | PASS |
| Lost merge response stops subsequent candidates | PASS |
| Receipt missing on next scan prevents further calls | PASS |
| Priority does not bypass dependency state | PASS |
| Execution receipt mismatch stops | PASS |
| Incomplete catalog cannot start calls | PASS |
