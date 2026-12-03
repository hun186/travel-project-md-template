# Bounded batch sandbox
Executed in isolated JS with actual fetched planner/core/orchestrator: 24 PASS, 0 FAIL. Mock catalog/state/lock/storage and deterministic noncryptographic digest; Node CI uses SHA-256. Fresh approval callback in tests simulates a trusted reviewer; not automated approval in production. No Drive/App Script runtime, ACL, threads, or deployment verified.

| Test | Result |
|---|---|
| Read-only plan mode generates ordered proposals without approval or writes | PASS |
| No approvals means no writes | PASS |
| Approved item executes actual planner, orchestrator and core | PASS |
| Approval for old catalog becomes stale after previous merge | PASS |
| Fresh approval callback can execute multiple independent bundles | PASS |
| Dependency becomes ready only after verified prior receipt | PASS |
| Dependency without receipt not selected even at highest priority | PASS |
| Attempt cap bounds proposals | PASS |
| Merge cap stops even with more fresh approvals | PASS |
| Time budget checked before scanning | PASS |
| Time budget checked again before execution | PASS |
| Incomplete catalog refuses entire batch | PASS |
| Duplicate catalog entries stop before selection | PASS |
| Wrong selected bundle identity fails closed | PASS |
| Approval for another bundle rejected | PASS |
| Invalid approval stops without writing | PASS |
| Approval revoked before execution stops batch | PASS |
| Lost write response stops entire batch and durable plan recovers | PASS |
| Pending journal on initial scan stops batch | PASS |
| Busy execution stops batch without claiming merge | PASS |
| Recovery required stops batch | PASS |
| Malformed service response not treated as success | PASS |
| Receipt disappears after first merge: no next execution | PASS |
| Invalid bounded options rejected | PASS |
