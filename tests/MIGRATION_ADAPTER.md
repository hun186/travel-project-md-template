# Scoped migration adapter sandbox
16 PASS, 0 FAIL; previous migration suite 39 PASS. Actual format engine/parser and scoped adapter against simulated Drive metadata, lock and storage; mock digest in isolated JS, SHA-256 in CI. No actual DriveApp, permissions, deployment or version upgrade execution.

- Actual transaction through scoped Drive-like adapter: PASS
- Apply approval cannot authorize rollback: PASS
- Rollback approval cannot authorize apply: PASS
- Approval bound to project and migration identity: PASS
- Moved target refused: PASS
- Renamed or trashed target refused: PASS
- Wrong journal parent refused: PASS
- Out-of-scope ID and legacy journal writes refused: PASS
- Maintenance lost blocks all writes: PASS
- Folder move and duplicate IDs rejected: PASS
- Patch preview is non-writing and exact: PASS
- Customized rule blocks preview: PASS
- Pending or incomplete MR census blocks: PASS
- Minor or downgrade forbidden: PASS
- Research data cannot be a rule target: PASS
- Installed version or commit mismatch denied: PASS
