# Workspace upgrade sandbox
15 PASS, 0 FAIL. Actual assembler, recursive census and rule transaction with simulated Drive metadata and storage, mock digest; CI SHA-256 and actual Git manifest CLI. No live GD, ACL or history migration.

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
