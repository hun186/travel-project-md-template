# Deployment sandbox
21 PASS, 0 FAIL. Shared actual planner parser, candidate preflight mock storage, offline package manifest tests. CI additionally runs actual package CLI and syntax check. No live Apps Script, Drive, ACL or migration.

- Empty table: PASS
- Populated and retired IDs: PASS
- Legacy placeholder read-only: PASS
- Mixed real row and placeholder: PASS
- Partial placeholder: PASS
- Multiple tables and pipe: PASS
- Non-ID header: PASS
- Cross-table prefix alias: PASS
- Numeric ID alias: PASS
- Incomplete registry: PASS
- Disabled candidate no mutation: PASS
- Role alias: PASS
- Pending journal: PASS
- Legacy journal: PASS
- Mixed Main: PASS
- Folder scope failure: PASS
- Live catalog failed: PASS
- Base package no external scope: PASS
- Opt-in API scope: PASS
- Missing source refused: PASS
- Enabled config refused: PASS
