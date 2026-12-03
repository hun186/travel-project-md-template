# Release readiness — Level 3 prototype, not production ready
Manual scoped source review (not independent security scanner or live security certification).
## Remediated in this release
- Conditional audit metadata cannot enter manual plan route; core requires a trusted preflight for a new conditional journal. A callback is not authentication: only owner-controlled service code may call core. Existing durable pending recovery remains valid.
- Validate active file/folder roles globally, including approval, policy, registry, and writable review slots. Reject aliases, placeholder IDs and missing feature dependencies. This is configuration validation, not ACL verification.
- Cached review age measured from actual persisted completion timestamp, not the later attestation timestamp; require monotonic times and attestation after completion. Owner must protect review-slot integrity. Strict boolean catalog flags in smart batch.
## Remaining P0 release gates
1. Actual GD permissions: service-only writer, agent cannot change Main/journal/receipts/approval or script, inherited/group ACL checked. Test with genuinely separate identity and old session. No deployment if isolation unproven.
2. Actual Apps Script runtime: installation, lock contention, continuation token behavior, timeout, journal and receipt recovery. Test disposable project only. No production data or automatic migration.
3. Template compatibility: structured planner supports one strict Markdown table per registered file; legacy installed travel evidence templates may contain an all-em-dash placeholder row. Planner rejects it. Do not silently edit it or old historical rows; controlled setup can remove verified empty placeholder before baseline snapshot, preserving backup and evidence. Other unsupported tables, multiple tables, long/escaped cells and dynamic domains stay manual. Verify actual ID registry before enabling. Legacy Level 2 MR/receipts need explicit compatibility migration; do not mix formats.
4. Full actual adapter E2E (not only mocked module callbacks), provider compatibility, semantic and adversarial review benchmark. External API consent and per-MR trusted attestation remain mandatory. No claim of unattended authorization.
5. Offline deployment package and restricted reversible migration engines exist; live adapter and runtime validation remain pending. Default SUBMIT_ONLY with no service, no API keys and unchanged short prompts remains supported by the documented protocol; cross-platform live tests not executed.
## Operational rule
Ordinary agent never enables service, migrates Main, changes ACL, calls a private owner-only entry or repairs a pending journal. Only explicitly authorized owner maintenance may enable optional Level 3 after validation. Uncertain results stop; preserve all existing IDs and records. Do not downgrade with pending journal. No public endpoint, triggers or automatic deployment.

Level 3C-2: offline package and read-only parser preflight added; actual historical data conversion, live ACL/runtime/lock tests and reversible migration remain open.

Level 3C-3A: restricted offline placeholder migration plan and sandbox apply/rollback engine. Actual GD adapter, broader legacy/version migration, runtime and ACL gates remain open.

3C-3B first increment: separate rollback approval, scoped simulated Drive adapter and patch-rule preview. Live Drive binding, complete manifest census, version upgrade executor and actual ACL/runtime validation still blocked.

3C-3B-2: fixed-set patch rule transaction engine, independent rollback and guarded data snapshots in sandbox. Add/remove/customized rules blocked. Live adapter, independently verified manifests/census/ACL, full migration and actual runtime remain open.

3C-3B-3: offline committed manifest CLI and bounded recursive simulated workspace census wired to actual rule transaction. Only empty operational history accepted; live GD adapter, actual ACL/runtime and historical compatibility remain open.

Release candidate documentation: service/ACCEPTANCE.md separates documented Level 2 usage, sandbox-tested Level 3 prototypes, and live acceptance evidence. Workspace approval now binds layout and exact coverage; old sessions must re-read installed version before writes. No claim of real permission isolation or live migration.

Feature freeze: default Level 2 delivery and optional Level 3 sandbox candidate separated in DELIVERY.md. Restricted owner-reconciled merged legacy history accepted as immutable guards, not automatic history parser or live migration. Real ACL, cross-platform tests, non-merged legacy history, live migration remain open.
