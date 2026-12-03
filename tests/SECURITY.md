# Scoped security regression
24 PASS, 0 FAIL in isolated JS. Actual fetched core and modified Apps Script source evaluated with mock PropertiesService; no real Apps Script/Drive, independent scan, ACL, model or security certification. CI executes Node SHA-256. Remaining release blockers: service/RELEASE_GATE.md.

| Test | Result |
|---|---|
| All distinct active role IDs accepted | PASS |
| Main control file alias rejected | PASS |
| Main target aliases a control file | PASS |
| Target aliases another target | PASS |
| Control path cannot be an ordinary target | PASS |
| Receipt root must match scanner | PASS |
| Private approval and writable slot cannot alias | PASS |
| Policy and writable slot cannot alias | PASS |
| Legacy manual plan and writable slot cannot alias | PASS |
| Across jobs shared slot rejected | PASS |
| Disabled optional sections do not require placeholder IDs | PASS |
| Enabled unconfigured slot fails closed | PASS |
| Enabled smart batch cannot bypass dependencies | PASS |
| Manual plan refuses conditional audit metadata | PASS |
| Manual plan with no conditional metadata remains available | PASS |
| Actual completed review within age and attested afterward | PASS |
| New attestation cannot refresh expired review cache | PASS |
| Attestation preceding completion rejected | PASS |
| Future or reversed completion timestamps rejected | PASS |
| Missing completion time rejected | PASS |
| Actual core cannot create fresh conditional journal without preflight | PASS |
| Failed conditional preflight writes nothing | PASS |
| Normal owner plan can still commit without conditional metadata | PASS |
| Service configuration checks actual adapter entry before use | PASS |
