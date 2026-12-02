# Structured merge integration sandbox
Executed in isolated JS against fetched actual planner and updated service core/orchestrator: 20 PASS, 0 FAIL, 50 injected read/write losses. Runtime used a mock equality digest; Node/CI uses actual SHA-256. Mock storage and lock; no actual GD catalog discovery, Apps Script, ACL, concurrent threads, semantic approval or deployment. Fresh input is owner-verified assertion, not an API census; arrivals after check are not prevented by a script lock. Durable journal recovery is not a new approval. No real data used.

| Test | Result |
|---|---|
| Real planner -> approval -> locked core -> receipt | PASS |
| Approval revoked before lock preflight rejects without writes | PASS |
| Changed approved envelope rejected even with recomputed digest | PASS |
| Tampered plan denied before any writes | PASS |
| MR content changed after approval | PASS |
| MR state no longer READY | PASS |
| Partial refreshed catalog fails closed | PASS |
| New catalog entry invalidates approved proposal | PASS |
| Stale project before lock gate | PASS |
| Target changed before execution | PASS |
| Untouched ID registry file changed before execution | PASS |
| Changed retired ID registry rejected | PASS |
| Busy lock skips fresh gate, no writes | PASS |
| Completed replay works without reapplying fresh proposal | PASS |
| Every lost write response recovers same approved transaction | PASS |
| Every read response loss retries safely | PASS |
| Explicit recovery does not require fresh catalog for durable plan | PASS |
| Failure reading refreshed catalog never creates journal | PASS |
| Competing merge invocation while writes active stays BUSY | PASS |
| No-op structured update produces receipt without revision change | PASS |
