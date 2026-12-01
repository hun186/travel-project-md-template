# Travel Project Markdown Template — v0.1.0
跨 AI 代理人的長期旅遊研究與規劃記憶範本。延伸原專案的 current-state／memory／decisions／backlog 分流；GitHub 只保存通用模板，實際旅遊專案以 Google Drive (GD) 作為權威工作區。
## 開始使用
1. 指定 GD 旅遊根目錄及本分支版本（commit SHA）。讓有權限的代理人依 template/BOOTSTRAP.md 將 template/ 全部複製至該目錄內的 AgentContext/；保持相對路徑及 UTF-8 Markdown，不必建立 Git repo。
2. 既有行程、照片、Word/PDF、方案子目錄一律保留；只建立缺少的記憶文件。不可將實際旅遊資料上傳 GitHub。
3. 初始化 project、memory、options、bookings、evidence 與 artifacts 索引；無證據的內容填 Unknown，不把聊天推測變成事實。
4. 每次換對話或 AI，指定同一 GD 資料夾連結並要求讀 AgentContext/AGENTS.md；先回報讀到的 project ID、revision、current focus，再做本輪任務。
5. 完成後依 AGENTS.md 分流更新，確認 Drive 實際寫入；發布親友文件只在使用者授權時執行。
## 架構
- template/AGENTS.md：唯一通用規則與讀取路由。
- CLAUDE.md、GEMINI.md、CHATGPT.md、.github/copilot-instructions.md：薄入口，不另建一套記憶；其他代理人使用 AGENTS.md。
- context/：共用現況、近期交接、候選方案、報價、決策、風險、待辦、證據及產物索引。
- context/templates/：逐筆填寫格式；archive/：只存移出的舊條目。
- BOOTSTRAP.md：GD 初始化、遷移與衝突處理；VALIDATION.md：驗收情境。
## 相容性
Codex 使用 AGENTS.md；Claude Code、Gemini CLI 可使用各自 Markdown 入口；Copilot 支援狀況因客戶端而異。ChatGPT 網頁、Claude 網頁、Gemini 網頁及其他代理人須明確要求讀取 GD 入口，且具備可讀寫 GD 的連線或授權檔案操作工具。Markdown 不會自行執行、取得權限或監控期限。無法寫回時提供變更清單或更新檔供使用者保存，不能假稱同步成功。
官方參考：https://developers.openai.com/cookbook/examples/gpt-5/codex_prompting_guide ；https://code.claude.com/docs/en/memory ；https://geminicli.com/docs/cli/gemini-md/ ；https://docs.github.com/en/copilot/concepts/prompting-and-context/custom-instructions
## 安全
GitHub 只放空白模板與明確虛構範例。GD 記憶資料夾限制為規劃者可讀寫，親友分享資料另設權限；若父層共用導致無法限制，將 AgentContext 放在私人資料夾，project.md 記錄分享目錄連結。不得記錄護照、信用卡、訂房驗證碼、完整訂單識別碼、門鎖碼、電話、兒童姓名或真實付款資料。不得在未經授權時訂房、取消、付款、分享、修改權限或發送訊息。
## 來源
設計參考 hun186/codex-project-md-template 的 main 版；保留原版的選擇性上下文、近期成果上限、穩定 ID、證據優先、最小變更與 backlog 閘門。此分支為旅遊用途獨立模板，不修改原開發模板。
