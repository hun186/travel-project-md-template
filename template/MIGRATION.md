# MIGRATION — 既有 GD 工作區切換至分支協議 v1
GitHub 更新不等於 GD 已升級。舊版 session 可能仍直接寫 Main；新代理人遇舊安裝版本必須提示停止舊寫者，不得以舊規則繼續直接寫 Main。未能安全升級時，僅研究並輸出可匯入差異（或在已安全建立的分支區提交），不宣稱同步。
1. 使用者安排唯一初始化/遷移寫者並暫停所有舊 session、CLI、手動及其他 Main 寫者；無法確認則延後遷移。首次初始化也需一個協調者，避免重名工作區；Drive 不提供原子建立唯一名稱。
2. 盤點 project ID、revision、檔 ID、現有規範、舊 journal；先恢復未完成舊批次或停止，備份規範與必要記錄（私人）。不覆蓋資料、不改既有 ID、分享權限、訂房或研究結論。
3. 建立私人 branches/、merge-requests/、merge-history/、conflicts/；新增 BRANCH/MERGE/SYNC/SERVICE/MIGRATION、journal（已有則保留並安全遷移），更新 README 對應的安裝規範/入口及 project 欄位：memory_protocol=branch-v1，merge_mode=SUBMIT_ONLY，sync_state=CLEAN，last_batch_id=None（若有舊歷史保留），template version/commit；保留資料 schema 與 ID。檔案按 ID 原地更新、核對所有路徑；不可用同名副本。
4. 驗證一致性、入口不再直接寫 Main、分支資料夾與 ACL；更新 revision/時間及安裝版本一次並讀回。部分失敗保持明確未完成狀態；新舊代理人均不得在遷移中寫 Main。確認舊 session 重載新規範或停止；不能技術阻斷舊代理人時明示合作式風險。
5. 後續普通研究只提交分支。需要合併時按 MERGE 設定受控工作時段；不預設自動升權。既有旅遊/研究資料不因 GitHub 發版而自動搬移。

## 小版本補強
由唯一協調寫者安裝 QUEUE.md、ARCHIVE.md 及更新的 AGENTS/BRANCH/MERGE/VALIDATION、版本資訊；不重建工作區，不清除分支、回執、映射或既有檔案 ID。未確認舊 session 已停且新版已讀回，不啟動 Main 合併。不要自動搬移或刪除任何歷史。

## 選配格式遷移預覽
GitHub service/MIGRATION_FORMAT.md 提供離線 dry-run 與沙箱交易引擎；僅 branch-v1 SUBMIT_ONLY 已核實乾淨舊 journal 的空白 ID 占位列，禁止自行執行 GD 寫入或更改安裝版本。既有專案維持原資料，實機轉接與完整版本遷移仍待驗收。

選配 3C-3B：回復須獨立核准；版本規範預覽只允許已核實舊檔完全一致的 patch 升級，不自動寫入或切換版本。見 service/MIGRATION_ADAPTER.md，實際 GD 轉接及完整版本升級尚未驗收。

選配規範 patch 交易原型（service/RULE_UPGRADE.md）：完整固定規範清單、獨立升級及回復核准、所有原始研究資料守衛、最後切換版本。新增／移除／客製衝突阻擋；一般代理人不得呼叫，尚未提供實際 GD 寫入入口。

選配工作區盤點原型（service/WORKSPACE_UPGRADE.md）：使用固定 commit 的完整模板 manifest，遞迴唯讀盤點與資料守衛。未知歷史／非規範變更阻擋，不得由一般代理人執行實際遷移。
