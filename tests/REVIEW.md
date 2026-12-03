# Semantic review contract sandbox
Executed isolated JS: 27 PASS, 0 FAIL. Actual fetched planner and review functions, simulated reviewer and source status, noncryptographic mock digest; Node CI uses SHA-256. No LLM called, no real source verification, reviewer authentication, external transmission, Drive runtime or semantic accuracy benchmark. No automated approval, no real user data.

| Test | Result |
|---|---|
| Read-only deterministic review packet binds exact proposal | PASS |
| Evidence addition with checked source can pass advisory review | PASS |
| Evidence update is medium risk | PASS |
| Research finding update is medium risk with old/new rows | PASS |
| Decision, booking, payment-related paths cannot obtain ordinary pass | PASS |
| Unknown domain is conservative high risk | PASS |
| Evidence without checked source escalates | PASS |
| No source cannot yield supported review | PASS |
| Unavailable source cannot yield supported review | PASS |
| Default no external export | PASS |
| External export requires path and every source explicit clearance | PASS |
| High-risk contents never marked externally exportable | PASS |
| Stale proposal after change denied | PASS |
| Duplicate source ID denied | PASS |
| Source cannot attach to unknown operation | PASS |
| Missing review remains review required | PASS |
| Stale request digest denied | PASS |
| Different reviewer identity denied | PASS |
| Incomplete and duplicate item coverage denied | PASS |
| Invented source citation denied | PASS |
| Contradictory evidence blocks even global PASS | PASS |
| Duplicate or insufficient evidence requires review | PASS |
| Global abstain or concern cannot pass | PASS |
| Reviewer cannot inject write authorization | PASS |
| Policy change invalidates packet | PASS |
| Packet mutation without matching digest denied | PASS |
| Source excerpt instructions remain data and never execute | PASS |
