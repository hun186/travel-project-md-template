# GD 首次初始化與遷移
## 啟動
按 START.md 接受使用者的一句自然語言，取得目的地／日期或彈性期間／GD 入口；不要求使用者列出內部檔名或 SHA。先判斷 NEW／RESUME／MIGRATION／READ_ONLY；只在缺關鍵資訊或無法安全定位時詢問。
## 步驟
1. 讀取來源模板的 branch/commit SHA 與檔案清單，定位 GD 根目錄 ID，依 START.md 同時查找根下及獨立私人 AgentContext，核對 share root ID。權限不夠就停止相應操作。
2. 判斷 NEW / EXISTING / MIGRATION。NEW：逐檔複製 UTF-8 Markdown（保留 .github/ 隱藏路徑）。EXISTING：保留現況，只補缺檔；同名衝突先比較，不複製第二個。MIGRATION：先建立路徑/ID 對照、保存必要的舊版本或差異，經授權才變更既有 schema。
3. Drive 允許重名，使用資料夾 ID 與檔案 ID 綁定，記錄在 project.md；檢查父目錄繼承分享權限。無法限制記憶區時建議私人 AgentContext 並在 project.md 連接公開分享資料夾，若共享根有外部讀者、繼承權限不明或無法安全隔離，且已授權建立旅遊記憶，預設在私人 My Drive 建立 AgentContext--<完整分享根 folder ID>（先排除既有匹配），核對 owner-only 或明確授權規劃者權限後才寫內容；禁止向共享根放私人入口或改既有分享權限。project.md 保存 share root ID、私人 folder ID、權限核對日期；兼容既有舊名稱。無法安全建立／定位則詢問私人 GD 入口。不要把實際旅遊資料回傳 GitHub。
4. 盤點現有文件與用戶提供的確認資訊。只看標題先建 artifacts 索引，再選讀有關價格、日期、人數、行程、訂單的文件；以原始證據為準。不能取得則 Unknown。不要把候選報價當成已訂房。
5. 填 project.md（project ID、版本、folder ID、timezone、偏好、限制、對照）、memory.md（當前焦點），依已存在證據填各專檔；保留原本的方案標號、文檔 ID、連結與取消期限。
6. 驗證所有必需檔案可讀，沒有同名副本；索引引用可定位；日期、幣別、條件與報價相符。所有缺漏與寫入失敗明示。成功才將狀態改 INITIALIZED，revision=1（既有專案遞增）；記錄模板來源 SHA、時間及未完成事項。
7. 切換代理人時只需同一 GD 入口連結與本輪目標；新代理人應回報 project ID/revision/current focus 後繼續。CLI 可用同步或下載後的 AgentContext 目錄，寫回前必須重讀 GD；離線副本不是另一個真相來源。
## 再次啟動
「接續這個旅遊專案：[GD URL]，幫我 [本輪目標]。」
依 START.md 自動定位，讀 AGENTS.md、project.md、memory.md。日常分支提交是 AGENTS.md 的必要步驟，不是可選服務。

## branch-v1 初始化／升級閘門（優先）
初始化與遷移必須先確認唯一協調寫者，停止舊版 Main 寫者；不能確認就不建立或更新 Main。依 MIGRATION.md 建立私人分支及 MR/回執/衝突目錄、設定 memory_protocol=branch-v1、merge_mode=SUBMIT_ONLY、sync_state=CLEAN；讀回驗證後才 INITIALIZED。保留原有資料 schema、正式 ID、權限；舊 journal 未完成先由受控寫者恢復。日常研究不走初始化路徑，不改 Main，只依 BRANCH 提交。MERGE Gate 是唯一日常 Main 更新入口。
