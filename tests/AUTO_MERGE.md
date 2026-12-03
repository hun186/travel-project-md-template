# Conditional Auto-Merge sandbox
Executed isolated JS with actual planner, review and modified service core: 23 PASS, 0 FAIL. Mock owner attestation, clock, lock, storage and deterministic noncryptographic digest; CI uses SHA-256. No real reviewer identity, source truth, model, ACL, Apps Script or GD tested. No deployment.

| Test | Result |
|---|---|
| Eligible exact append returns policy-bound plan, not a write | PASS |
| Disabled or missing owner preauthorization refused | PASS |
| Expired and future policy refused | PASS |
| Revision ceiling and wrong project refused | PASS |
| Invalid policy bounds refused | PASS |
| Existing evidence update never auto eligible | PASS |
| Protected and unknown paths never auto eligible | PASS |
| Replacement never auto eligible | PASS |
| Stale, future or unchecked source refused | PASS |
| Reviewer concerns and contradiction never authorize | PASS |
| Self review refused | PASS |
| Missing provenance or privacy clearance refused | PASS |
| Policy or attestation source binding changed | PASS |
| Expired or future review refused | PASS |
| Real core executes one authorized append with audit receipt | PASS |
| Disabled feature and busy lock never write | PASS |
| Pending journal blocks new auto transaction | PASS |
| Policy revoked inside lock before journal stops writes | PASS |
| Policy expiration between checks stops writes | PASS |
| Live target change rejected before writes | PASS |
| Changed fresh authorization stops before journal | PASS |
| Lost write response preserves authorized durable recovery | PASS |
| Planner manipulation of old bytes rejected by independent append check | PASS |
