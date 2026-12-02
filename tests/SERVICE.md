# Service core sandbox
Executed in isolated JavaScript: 24 PASS, 0 FAIL; 55 fault-injection cases (7 normal writes, 36 normal reads, 5 no-op write losses). Same core as service/core.js. Mock lock/storage; actual Apps Script runtime, Drive API, permission enforcement, semantics, deployment and real concurrent execution not verified. Initial test harness underestimated write points; corrected to seven and reran before committing.

| Test | Result |
|---|---|
| Approved plan commits exact target files and receipt | PASS |
| Busy lock never writes | PASS |
| Competing invocation denied at every write | PASS |
| Disabled service does not write | PASS |
| Wrong project rejected | PASS |
| Unapproved and reserved paths rejected | PASS |
| Substituted file ID rejected | PASS |
| Duplicate target rejected | PASS |
| Stale project rejected | PASS |
| Stale target rejected before journal | PASS |
| SUBMIT_ONLY cannot use service | PASS |
| Successful replay idempotent | PASS |
| Same bundle changed plan rejected | PASS |
| No-op receipt preserves revision | PASS |
| Failure before and after every write recovers exactly once | PASS |
| Failure at every read recovers exactly once | PASS |
| Pending journal blocks a different plan; explicit recovery works | PASS |
| Unexpected external edit during recovery preserved | PASS |
| Corrupted receipt prevents completion | PASS |
| Corrupted journal not automatically reset | PASS |
| Old receipt replay after later legitimate merge | PASS |
| Receipt slot cannot alias target | PASS |
| Bad readback stops with durable pending journal | PASS |
| No-op failure after each write recovers without increment | PASS |
