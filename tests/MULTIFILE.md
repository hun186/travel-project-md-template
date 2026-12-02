# Multi-file sandbox verification

Executed in isolated JavaScript runtime: **20 PASS, 0 FAIL**, 1680 three-agent submission interleavings; 12 modeled crash boundaries. Run: `node tests/multifile_protocol_sandbox.cjs` (Node 18+, no dependencies or credentials).

| Scenario | Result |
|---|---|
| Three agents: all 1680 submission interleavings | PASS |
| Every per-file write/readback crash boundary recovers once | PASS |
| Reader refuses IN_PROGRESS even after first file is written | PASS |
| Reader detects merge between two file reads | PASS |
| Stable CLEAN snapshot is accepted | PASS |
| No-op preserves revision but changes batch identity | PASS |
| External legacy bypass detected through file versions | PASS |
| Negative control: cooperative protocol cannot prevent direct legacy write | PASS |
| Unknown write outcome is not blindly repeated | PASS |
| New file created then response lost: recover same planned identity | PASS |
| New file identity ambiguity stops recovery | PASS |
| Previously verified file changed before next write: stop | PASS |
| Not-yet-written file changed: preserve external value | PASS |
| Receipt written with lost response: recover without duplicate | PASS |
| Receipt mismatch fails closed | PASS |
| External change after verified receipt stops completion | PASS |
| No grant cannot resume a partial transaction | PASS |
| Pending receipt prevents another merge despite CLEAN | PASS |
| Temporary IDs remain unique across successive bundles of same branch | PASS |
| Ambiguous sibling replacement cannot select one silently | PASS |

Scope: in-memory deterministic reference model; not actual Drive operations, threads, ACL enforcement, cryptographic UUID testing, semantic AI checks, or deployment. Individual modeled file writes and readbacks are separated; partial writes within a single API call, list visibility, actual API response loss and connector behavior remain unverified. Planned new-file ID is a model abstraction; real connector may only support discovery by unique request token/metadata and must stop on ambiguity. External authorization is assumed, not implemented. Legacy bypass negative control demonstrates a limitation, not prevention. Version checks detect observed concurrent changes but cannot prove that an earlier out-of-band edit was authorized. No live GD validation marked PASS.
