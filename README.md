# Travel Project Markdown Template — v0.3.19
跨 AI 代理人的長期旅遊研究與規劃記憶範本。延伸原專案的 current-state／memory／decisions／backlog 分流；GitHub 只保存通用模板，實際旅遊專案以 Google Drive (GD) 作為權威工作區。
## 一句話開始
首次只需對有 GitHub／GD 存取能力的 AI 說：
> 我預計 [日期或彈性期間] 去 [目的地] 旅遊，請先閱讀 https://github.com/hun186/travel-project-md-template 的 README，依範本進行旅遊研究與持久化。我的 Google Drive 資料夾網址是 [GD URL]。

接續只需說：
> 請依 https://github.com/hun186/travel-project-md-template 接續我的旅遊專案：[GD URL]，幫我 [本輪目標]。

首次使用或切換陌生代理人，完整 GitHub 網址為預設入口，而非選填；不假設代理人知道範本名稱。已定位的同一對話可簡稱「繼續規劃」。代理人應實際讀取 README 與 template/START.md，而非根據名稱猜測內容。若 GitHub 無法讀取，請使用者提供可存取的範本或授權；若 GD 無寫入能力，明示唯讀／待同步，不假裝初始化成功。
代理人讀 [START.md](template/START.md)，自動判斷 NEW／RESUME／MIGRATION／READ_ONLY，按 [BOOTSTRAP.md](template/BOOTSTRAP.md) 初始化或定位既有記憶，按 [AGENTS.md](template/AGENTS.md) 執行任務並將有持久價值的成果自動提交 GD 分支與 MR、讀回驗證。資訊不足才詢問，已知資訊不重問。無須使用者記住檔名、SHA 或每次提醒同步。
分享目錄若可被其他人閱讀，代理人須將內部記憶另放私人 GD；用既有分享根 ID 反查，不在共享目錄公開私人入口。既有手冊及分享連結保留。
## 快速操作入口
[快速使用指南](QUICKSTART.md)：首次建立、接續、成果狀態與受控合併提詞。[隔離實機驗收紀錄](service/ACCEPTANCE_RECORD.md) 為空白範本。

## 架構
- template/AGENTS.md：唯一通用規則與讀取路由。
- CLAUDE.md、GEMINI.md、CHATGPT.md、.github/copilot-instructions.md：薄入口，不另建一套記憶；其他代理人使用 AGENTS.md。
- context/：共用現況、近期交接、候選方案、報價、決策、風險、待辦、證據及產物索引。
- context/templates/：逐筆填寫格式；archive/：保留可定位的歷史與摘要；依 ARCHIVE.md 非破壞性邏輯歸檔，不直接移除原始 MR、bundle、回執或映射。
- START.md：自然語言啟動、最少詢問與模式判斷。
- BOOTSTRAP.md：GD 初始化、遷移與衝突處理；VALIDATION.md：驗收情境。
## 相容性
Codex 使用 AGENTS.md；Claude Code、Gemini CLI 可使用各自 Markdown 入口；Copilot 支援狀況因客戶端而異。ChatGPT 網頁、Claude 網頁、Gemini 網頁及其他代理人須明確要求讀取 GD 入口，且具備可讀寫 GD 的連線或授權檔案操作工具。Markdown 不會自行執行、取得權限或監控期限。無法寫回時提供變更清單或更新檔供使用者保存，不能假稱同步成功。
官方參考：https://developers.openai.com/cookbook/examples/gpt-5/codex_prompting_guide ；https://code.claude.com/docs/en/memory ；https://geminicli.com/docs/cli/gemini-md/ ；https://docs.github.com/en/copilot/concepts/prompting-and-context/custom-instructions
## 安全
GitHub 只放空白模板與明確虛構範例。GD 記憶資料夾限制為規劃者可讀寫，親友分享資料另設權限；若父層共用導致無法限制，將 AgentContext 放在私人資料夾，project.md 記錄分享目錄連結。不得記錄護照、信用卡、訂房驗證碼、完整訂單識別碼、門鎖碼、電話、兒童姓名或真實付款資料。不得在未經授權時訂房、取消、付款、分享、修改權限或發送訊息。
## 來源
設計參考 hun186/codex-project-md-template 的 main 版；保留原版的選擇性上下文、近期成果上限、穩定 ID、證據優先、最小變更與 backlog 閘門。本 repository 為旅遊用途獨立模板，不修改原開發模板。

## Memory Branch & Auto-Merge（Level 2）
[BRANCH.md](template/BRANCH.md) / [MERGE.md](template/MERGE.md) / [SYNC.md](template/SYNC.md)：多代理人並行提交不可變差異，不直接寫 context/。預設 SUBMIT_ONLY；只有確認唯一合併者才條件式合併，否則保留待合併 MR。分支保存與 Main 合併分開回報；不需每輪提醒。純 Markdown 不提供強制排他。[MIGRATION.md](template/MIGRATION.md) 指引舊 GD 升級，需停止舊寫者；GitHub 發版不會自動升級 GD。[SERVICE.md](template/SERVICE.md) 為選配 Level 3 原型，尚未部署。

## Sandbox regression
Run `node tests/branch_protocol_sandbox.cjs` and `node tests/multifile_protocol_sandbox.cjs`. Results and limitations: [tests/README.md](tests/README.md), [tests/MULTIFILE.md](tests/MULTIFILE.md). Patch 0.3.1: per-file recovery, stable snapshot and bundle-scoped IDs. Existing GD requires controlled migration/reload; do not silently override installed rules.

## Pending MR management (0.3.2)
[QUEUE.md](template/QUEUE.md) specifies bounded discovery, provisional handoff and complete merge census; [ARCHIVE.md](template/ARCHIVE.md) specifies non-destructive logical archive. Run `node tests/pending_queue_sandbox.cjs`; [sandbox results](tests/QUEUE.md). No background scheduler, no live GD migration by repository update.

## Optional Level 3 prototype (0.3.3)
[service/README.md](service/README.md): approved-plan execution, Apps Script adapter, lock/journal/readback/receipt. Owner-only manual entry, no automatic MR approval or deployment. Default SUBMIT_ONLY unchanged. Run `node tests/service_core_sandbox.cjs`; [sandbox report](tests/SERVICE.md). Actual GD ACL/lock/runtime validation required before enabling.

## Structured merge proposals (0.3.4)
[Planner](service/PLANNER.md): restricted deterministic table-row proposal, explicit owner approval digest, no automatic semantic approval. Run `node tests/planner_sandbox.cjs`. Default SUBMIT_ONLY unchanged.

## Structured integration (0.3.5)
Locked fresh-input preflight and end-to-end sandbox: `node tests/integration_sandbox.cjs`. [Integration results](tests/INTEGRATION.md). Default SUBMIT_ONLY unchanged; no deployment.

## Optional catalog scanner (0.3.6)
[Read-only GD catalog prototype](service/CATALOG.md), `node tests/catalog_sandbox.cjs`. Default disabled; legacy formats fail closed. No actual GD deployment.

## Optional bounded batch (0.3.7)
[Batch controller](service/BATCH.md), `node tests/batch_sandbox.cjs`. Read-only preview and individually approved execution; no automatic approval or deployment. Default disabled.

## Optional advisory semantic review (0.3.8)
[Review contract](service/REVIEW.md), `node tests/review_sandbox.cjs`. Cross-provider manual review packet, deterministic risk and strict response validation; no model API, automatic approval or deployment. Default disabled.

## Optional conditional evidence append (0.3.9)
[Policy gate](service/AUTO_MERGE.md), `node tests/auto_merge_sandbox.cjs`. Explicit owner policy and per-MR attestation, no unattended batch or deployment. Default disabled.

## Optional API reviewer adapters (0.3.10)
[Provider contract](service/PROVIDER.md), `node tests/provider_sandbox.cjs`. Fixed OpenAI/Anthropic/Gemini endpoints and explicit per-packet consent; no live calls, approval or deployment. Default disabled.

## Integrated review batch prototype (0.3.11)
[Smart batch](service/SMART_BATCH.md), `node tests/smart_batch_sandbox.cjs`. Durable review slots, bounded calls and conditional merge with trusted attestation. Disabled, no deployment.

## Release readiness (0.3.12)
[Release gates](service/RELEASE_GATE.md), scoped security fixes and `node tests/security_sandbox.cjs`. Level 3 is not production-ready; default SUBMIT_ONLY remains.

## Offline deployment preparation (0.3.13)
[Installation and preflight](service/DEPLOYMENT.md). Default SUBMIT_ONLY, no automatic activation.

## Offline format migration preview (0.3.14)
[Restricted migration](service/MIGRATION_FORMAT.md), no live GD writes or service activation.

## Restricted migration adapter (0.3.15)
[Migration adapter and rule preview](service/MIGRATION_ADAPTER.md). No live writes or version upgrade execution.

## Restricted rule upgrade transaction (0.3.16)
[Rule upgrade](service/RULE_UPGRADE.md), sandbox only. No live GD or activation.

## Template manifest and workspace census (0.3.17)
[Workspace upgrade prototype](service/WORKSPACE_UPGRADE.md). Offline committed manifest and bounded simulated census; no live GD upgrade.

## Release candidate and acceptance (0.3.18)
[Acceptance checklist](service/ACCEPTANCE.md) — documented no-deployment mode, sandbox-tested optional service, live tests NOT_RUN. No production activation. Existing project version remains pinned.

## Feature freeze (0.3.19)
[Delivery boundary](DELIVERY.md): ordinary no-deployment workflow separated from optional sandbox service. Restricted owner-reconciled legacy merged history may be preserved as guards; no live migration or activation.
