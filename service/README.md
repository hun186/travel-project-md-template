# Optional Level 3 prototype — not deployed
Same tested JS core, with an untested Google Apps Script V8 adapter. Executes trusted pre-reviewed plans under one script lock with allowed existing Main file IDs, durable journal, exact readback, per-bundle receipt and retry. Does NOT select or approve MR, run an LLM, accept agent calls, create files, or expose a public endpoint. Owner-only manual editor entry is the implemented scope. Level 2 SUBMIT_ONLY remains default.
## Mandatory isolation gate
Separate identities: service owner alone can edit Main context/, journal and merge-history; agents read Main and write only private branch/MR inbox. Do not share owner credential or inherited edit rights; audit parent/group ACL, other scripts, CLI/sync, old sessions. One Apps Script project is the only writer including recovery. Script lock cannot stop direct Drive edits or other scripts. isolationVerified is operator assertion, not proof. If identity isolation is impossible do not enable ENFORCED_SERVICE. No web app, triggers or anonymous access.
## Disposable setup (not executed)
1. Create isolated test workspace with initialized branch-v1 project and existing text Markdown targets. Stop old writers. Use owner-only approval folder/plan JSON file and service-owned receipt folder (existing merge-history). Pre-provision unique receipt-<bundleId>.md containing exactly the reserved marker; verify no historical receipt for same bundle via complete census. Never replay a Level 2 merged bundle. Slots are not verified receipts. Pre-provision slots/new domain files only in controlled maintenance, not concurrently with service; creation is out of prototype scope.
2. Copy core.js and apps-script/Adapter.gs into one Apps Script V8 project. Use config.example.json for MEMORY_SERVICE_CONFIG script property with real IDs privately. Verify each parent/target ID and permission, approved plan and script owner, before setting enabled/isolationVerified. Archive completed old journal privately; initialize context/sync-journal.md with exact IDLE text below. Never reset pending work. Set project.md merge_mode ENFORCED_SERVICE only in controlled maintenance after isolation verified. Do not enable in production before disposable tests, real lock tests, permission bypass tests, response-loss tests and format compatibility.
3. Trusted owner completes QUEUE/MERGE Gate, confirms older receipts, resolves TMP IDs and dependencies, reviews full plan against exact current project and files. Use plan.example.json; do not directly execute agent-written MR as approval. Run mergeApprovedPlan in script editor as owner. Core compares base and file content under lock, rejects stale input. If uncertain run recoverPendingMerge; never replace pending journal. Check resulting Main/receipt. Do not log raw plan/journal. Do not edit config, plan, folder or slot while execution active.
4. Receipt is Markdown header plus JSON (projectId,bundleId,mrId,batchId,baseRevision,resultRevision,planDigest,targets,mapping,outcome). QUEUE recognizes format, verifies identity/history, ignores reserved slots; unknown format fails closed. Journal header plus JSON IDLE/PENDING/COMPLETED; pending contains full approved plan. Never run old Level 2 SYNC against service-mode project.
5. Automatic MR approval/selection, remote authenticated invocation, new file creation, service migration tooling and production deployment remain backlog. Lock scope is a single script, storage not multi-file atomic; timeout or failure requires recovery before new merge. Real connector behavior is not established.
## Exact initial text (terminal newline required)
Journal:
```
# Service merge journal v1
{"state":"IDLE"}
```
Receipt slot:
```
# Reserved service receipt — not merged
```
## Sandbox
Run `node tests/service_core_sandbox.cjs`. Same core executed with mock storage/lock; no real Apps Script, GD, permission separation, external service or AI review tested. Mock digest returns canonical plan text; adapter uses SHA-256. Limit: 20 existing files, 200,000 plan characters; intentionally conservative. No real user data used.

## Structured proposal option
Install planner.js as third .gs source to enable owner-only prepareStructuredProposal and mergeApprovedProposal. See [PLANNER.md](PLANNER.md). These do not perform automatic MR discovery or approval; the old manual trusted plan entry remains. No deployment.

## Integrated structured execution
Copy orchestrator.js as fourth .gs file when using the structured option. Fresh owner-verified planner input and unchanged approval are checked under the same core lock before starting a new journal; untouched registry bytes also checked. See PLANNER.md. Run `node tests/integration_sandbox.cjs`. Real catalog collection/ACL still unimplemented; manual plan path unchanged. No service deployment.

## Optional live-catalog prototype
Install catalog.js as fifth .gs source. [CATALOG.md](CATALOG.md) describes strict structured MR files, read-only scanner, configured roots and conservative limits. Default disabled; no deployment.

## Optional bounded batch
Install batch.js as sixth .gs source; see [BATCH.md](BATCH.md). Preview selects READY candidates, execution requires exact owner-approved fresh proposal per candidate. No automatic semantic approval; static approvals usually stale after first merge. Default disabled.

## Optional semantic review
Install review.js as seventh .gs source. [REVIEW.md](REVIEW.md) and [REVIEW_PROMPT.md](REVIEW_PROMPT.md): provider-neutral advisory packet and validated response; no provider call, no automatic approval or execution authority. Default disabled.

## Optional conditional evidence append
Install auto_merge.js as eighth .gs source. [AUTO_MERGE.md](AUTO_MERGE.md): explicit owner policy + per-MR trusted attestation + advisory review + lock-time verification. No unattended batch, actual model or deployment. Default disabled.

## Optional API reviewer
Install provider.js as ninth .gs source; [PROVIDER.md](PROVIDER.md) describes fixed endpoints, explicit per-packet export consent, key storage and advisory output. Manual no-key path remains. Default disabled; no live calls or deployment.

## Optional integrated review batch
Install smart_batch.js as tenth .gs source; see [SMART_BATCH.md](SMART_BATCH.md). Exact review cache, durable reservation, bounded calls, manual attestation and conditional execution. Disabled by default; not deployed.

## Release readiness
[RELEASE_GATE.md](RELEASE_GATE.md) records fixed authorization/configuration/cache issues and remaining P0 live deployment blockers. No production readiness claim.
