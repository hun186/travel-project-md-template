# QUEUE — Pending MR 發現、接續與積壓治理 v1
適用 BRANCH/MERGE。正式狀態仍由私人 GD 原始 sealed bundle、MR、receipt、conflict、Main/journal 共同決定。沒有共享可寫 queue；catalog 是衍生視圖，不是權威，也不是鎖。純研究代理人只讀與提交自己的分支，不寫 Main 或共享索引。
## 低成本日常接續
固定先讀 project/memory（研究另讀 schema）、確認 Main 快照。按本輪目標、已知 branch/MR ID、相關未完成工項查 MR 信封與必要回執；先讀摘要及依賴，不預載全部 bundle、證據或歷史。優先本對話先前提交，其他相關 MR 以 provisional overlay 接續，標示 MR ID、base revision、證據狀態及尚未合併；不得把待合併內容當成已確認事實或使用者決策。顯示相互矛盾的相關 MR，不偷偷選一份。
初始建議每輪至多詳讀 10 個相關 bundle（使用者要求或任務必要可增加）；信封分頁可先查 100 筆或依工具上限。有限搜尋只標「已檢查範圍」及未掃完原因，不能說沒有其他 Pending、全數同步或全數合併。沒有安全 ID 或工具無法查回則回報待確認，不重建同名資料。
## 完整合併巡檢（僅唯一合併者）
1. 逐頁列舉 MR、相關封存清單、回執與衝突，核對 project/workspace/Drive ID，處理分頁 token、重複頁、錯誤、權限、排序不穩。上限或錯誤未走到終頁，視為 PARTIAL，不推論不存在回執/替代/衝突；不以部分清單啟動自動合併或歸檔。已確認 receipt 可報其正向證據但全域狀態仍未確定。列舉前後核對 Main revision/batch/journal、相關清單的 ID/版本或可驗證摘要；變動重查。兩次一致亦非原子快照；MERGE Gate 仍需逐筆重驗，無法排除影響該筆的提交或歧義時停止。
2. 依唯一 bundle ID 去重 MR 信封；同 bundle 不同 manifest、project、依賴或多個不一致回執即 CONFLICT；完整核對回執身份、正式 ID 映射、result revision、journal/歷史，不因名稱或分支自述判定。已合併回執保留永久；未核實或部分掃描狀態 UNCONFIRMED。
3. 狀態：READY（僅候選，Gate 未通過）、DEPENDENCY、CONFLICT、SUPERSEDED、REBASE_REQUIRED、MERGED（核實回執）、UNCONFIRMED。依賴須有核實的回執；缺失或循環停止。替代鏈多分叉全部阻擋，已合併的替代必須重新建立差異。若替代鏈歧義不得消除既有真實合併歷史；歷史 MERGED 與當前替代 CONFLICT 分開報告。
4. 先修復 journal；只選 READY 且無依賴阻擋的 MR；使用者明確目標與必要期限優先，其後依優先級、提交時間、bundle ID 排序；不得因優先級繞過 Gate。預設每輪最多合併 10 個 bundle，每一筆重新核對排他授權、Main、回執、替代/依賴及最新相關資料，完成後重算候選；中途變動、不完整或授權失效則停止。未處理保留，不假稱已排程或在背景續跑。不要以時間排序解語意矛盾。
5. 若工具無法安全取得完整清單與必要證據，維持 SUBMIT_ONLY；可依已知 MR 讀取 provisional overlay，不自動合併。所有判斷仍遵守 MERGE/SYNC。
## 衍生 catalog 與摘要（可選）
可在單一合併者的私有工作副本產生摘要，記載 project、observed revision/batch、查核時間、掃描範圍、COMPLETE/PARTIAL、MR/bundle/file IDs、狀態/理由、依賴與 receipt ID、下一步。預設不另存共享檔；若需持久化，建立唯一 UUID 的 immutable catalog snapshot（不可更新共享 pointer），私人 GD，非權威；不依舊 snapshot 執行合併/歸檔，使用前重新讀取來源。無需掃描歷史全文；由可驗證 ID 查回所需原件。不要因摘要省 Token 而丟失未合併證據。

## Service receipt format
僅確認啟用原型工作區：'# Reserved service receipt — not merged' 為未合併保留槽；'# Service merge receipt v1' 後為 JSON（projectId,bundleId,mrId,batchId,baseRevision,resultRevision,planDigest,targets,mapping,outcome）。核實唯一 ID、project、歷史 revision、映射及 journal；PENDING 優先恢復，未完成不得稱已合併。未知格式與不一致回執 fail closed。保留舊格式回執，不重放舊 bundle。

## 選配 service 自動巡檢
已驗證並啟用 catalog 模式才用 service/CATALOG.md 結構化格式；原型以雙輪完整巡檢驗證 MR/回執/衝突/封存 bundle，未知格式或超量停止，不假稱全數完成。既有 Level 2 Markdown 仍走原規範，未遷移不得混用。
