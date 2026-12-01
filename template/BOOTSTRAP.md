# GD 首次初始化與遷移
## 可直接交給代理人的提示
「請將 GitHub 旅遊模板指定版本的 template/ 內容複製到我指定的 Google Drive 旅遊根目錄下的 AgentContext/，並依 AGENTS.md 初始化。保留所有既有方案目錄、手冊及連結。只寫記憶模板及索引，不訂房、不取消、不付款、不改分享權限。讀回驗證並報告缺少的證據。」
## 步驟
1. 讀取來源模板的 branch/commit SHA 與檔案清單，定位 GD 根目錄 ID，列表確認是否已有 AgentContext。權限不夠就停止相應操作。
2. 判斷 NEW / EXISTING / MIGRATION。NEW：逐檔複製 UTF-8 Markdown（保留 .github/ 隱藏路徑）。EXISTING：保留現況，只補缺檔；同名衝突先比較，不複製第二個。MIGRATION：先建立路徑/ID 對照、保存必要的舊版本或差異，經授權才變更既有 schema。
3. Drive 允許重名，使用資料夾 ID 與檔案 ID 綁定，記錄在 project.md；檢查父目錄繼承分享權限。無法限制記憶區時建議私人 AgentContext 並在 project.md 連接公開分享資料夾，需授權才移動或改權限。不要把實際旅遊資料回傳 GitHub。
4. 盤點現有文件與用戶提供的確認資訊。只看標題先建 artifacts 索引，再選讀有關價格、日期、人數、行程、訂單的文件；以原始證據為準。不能取得則 Unknown。不要把候選報價當成已訂房。
5. 填 project.md（project ID、版本、folder ID、timezone、偏好、限制、對照）、memory.md（當前焦點），依已存在證據填各專檔；保留原本的方案標號、文檔 ID、連結與取消期限。
6. 驗證所有必需檔案可讀，沒有同名副本；索引引用可定位；日期、幣別、條件與報價相符。所有缺漏與寫入失敗明示。成功才將狀態改 INITIALIZED，revision=1（既有專案遞增）；記錄模板來源 SHA、時間及未完成事項。
7. 切換代理人時只需同一 GD 根連結、本輪目標、通用入口；新代理人應回報 project ID/revision/current focus 後繼續。CLI 可用同步或下載後的 AgentContext 目錄，寫回前必須重讀 GD；離線副本不是另一個真相來源。
## 再次啟動
「接續 [GD folder URL] 的旅遊計畫，先讀 AgentContext/AGENTS.md、context/project.md、context/memory.md，依路由載入必要資料，完成後更新必要記憶並驗證。」
