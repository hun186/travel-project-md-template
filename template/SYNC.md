# SYNC — Main 合併者專用寫入與恢復
只有 MERGE.md Gate 授權的唯一合併者可執行；一般研究代理人只走 BRANCH.md。沒有可確認的排他安排即停止，不因 revision 或 lock 檔推定排他。Main 不是跨檔原子交易；讀者遇 IN_PROGRESS 不讀混合狀態。
1. 確認 Main、檔案 ID/版本、CLEAN、既有回執、bundle ID；有未完成 journal 先恢復。形成完整合併計畫（base/result revision、目標 ID、預期原值、預定新值、TMP 映射、回執內容、必要恢復資料），禁止秘密及未授權內容。
2. 在私人 context/sync-journal.md 記錄 pending batch 與上述計畫並讀回；將 project sync_state=IN_PROGRESS、last_batch_id 指向 batch 並讀回，再寫其他 Main。若任一步失敗不開始目標寫入。僅唯一合併者可改 journal。
3. 逐檔寫入、讀回核對 ID/內容及引用；更新 journal 進度。新增檔以唯一可驗證 ID、預期不存在及計畫識別，結果未知先查找，不盲重試。更新 memory/索引與 schema（如適用）；再核對全部目標。所有實質變更成功後 project revision=base+1（no-op 保持）、last_batch_id、last_updated、sync_state=CLEAN；讀回。
4. 依計畫建立/核對唯一回執，按 bundle ID 查重；回執確認後標 journal COMPLETED 並讀回。不完整則回報部分失敗；不得宣稱完整合併。未確認回執不刪分支。
## 中斷恢復
只有有效唯一合併者可恢復。若 journal pending 而 project 未標 IN_PROGRESS，先核對 Main 及原值，再決定繼續或安全取消；若已 IN_PROGRESS，按實際讀回比對 base/plan，已套用不重放，未套用可續，意外值停止保留衝突，不覆寫他人變更。若 project 已 CLEAN 且 last_batch_id 相符，驗證結果及補回執/完成 journal，不再遞增 revision。no-op 同樣記 batch ID；重試須冪等。若已 CLEAN 但 journal 未完成，不接受新合併直到恢復結束。不得自動回滾後續更新。若無排他或工具無法原地更新，保留分支及差異，回報待處理。

## 逐檔故障邊界補強
每次目標寫入前核對 project batch/revision/state、目標 ID 與預期 base/plan、已驗證目標是否仍相符；不一致停止。寫入結果未知（含 API 已成功但回應遺失）時先依原 ID 讀回，等於 plan 則補記進度，等於 base 才在權限及排他仍有效時重試，其他值停止。新增檔以計畫中預分配 ID（工具支援時）或唯一 request token 與父 folder ID 查找；沒有可靠唯一結果不得重試建立，同名不算證據。任何標記、回執寫入或讀回失敗均按實際狀態恢復；回執核對 bundle、project、result revision 與映射，衝突不得改寫。完成 journal 前再次核對 Main 與回執；未完成 journal 即使 Main CLEAN 亦禁止下一筆合併。讀者依 BRANCH 驗證快照。上述檢查不是強制 CAS/鎖，不能阻止不遵守協議的外部寫者。

## Service 模式
ENFORCED_SERVICE 時本文件的手動寫入步驟不可用；所有 Main 更新交單一服務，普通代理人不得改 journal/receipt。Service journal '# Service merge journal v1' 後為 JSON：IDLE/PENDING/COMPLETED；PENDING 含 approved plan，由服務恢復，不手動清除。部署與切換須停用其他寫者；未驗證仍 SUBMIT_ONLY。
