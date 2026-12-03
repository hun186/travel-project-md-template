# Workspace upgrade sandbox
19 PASS, 0 FAIL (4 new layout binding tests); rule transaction 41 PASS. Actual assembler, recursive census and rule transaction with simulated Drive metadata and storage, mock digest; CI SHA-256. No live GD, ACL or history migration.

- Pinned manifests sorted and version extracted: PASS
- Duplicate manifest path refused: PASS
- Recursive multi-page census includes historical context: PASS
- Partial page and repeated token rejected: PASS
- Duplicate names or identity rejected: PASS
- Moved file metadata rejected: PASS
- Unsupported binary file blocks rather than omits: PASS
- Unknown branch draft blocks upgrade: PASS
- Unknown receipt history blocks conservative upgrade: PASS
- Changed non-rule template blocks: PASS
- Missing template file blocks: PASS
- Custom rule blocked by real engine: PASS
- Full assembled transaction and rollback with real engine: PASS
- New file after preview stops transaction: PASS
- Guarded static file change blocks actual engine: PASS
- Approval digest binds exact workspace layout: PASS
- Altered layout cannot reuse approval: PASS
- Omitted data guard cannot be hidden by unchanged layout: PASS
- Rebound layout still requires new approval: PASS
