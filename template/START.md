# START.md — 自然語言啟動與接續協議
適用所有 AI 代理人；README 是人類入口，本檔是初始化／定位路由，AGENTS.md 是日常工作契約。不要求使用者背誦檔名、讀取順序、版本 SHA 或同步指令。
## 使用者只需要說
首次：「我預計 [日期或彈性期間] 去 [目的地] 旅遊，請先閱讀 https://github.com/hun186/travel-project-md-template 的 README，依範本進行旅遊研究與持久化。我的 Google Drive 資料夾網址是 [GD URL]。」
接續：「請依 https://github.com/hun186/travel-project-md-template 接續我的旅遊專案：[GD URL]，幫我 [本輪目標]。」
同一已定位對話可直接說「繼續找房」、「更新預算」等。首次或切換陌生代理人一律建議附完整 repo 連結。名稱不是全域已註冊指令；若只收到名稱且不能可靠定位來源，詢問完整網址，不猜測範本內容。代理人須實際讀取 README、START.md，核對版本，並確認 GD 讀寫能力；GitHub 不可讀時請求授權或範本副本，GD 不可寫時依 READ_ONLY 處理。
## 解析與最少詢問
1. 從本輪、已知對話及可授權讀取的既有 project 提取日期／彈性期間、目的地、GD 資料夾連結或 ID、本輪目標。先找既有專案，不重問已知資訊；日期與人數允許未定，明示 Unknown／flexible。日期不要混淆住宿日期與航班跨日日期。
2. 初始化所需最低資訊：唯一旅遊工作區、旅行目的地或研究範圍、預計日期或明確的彈性／尚未決定狀態。缺 GD 定位或無法辨識專案，先問一個直接問題；其他必要缺漏可一次簡短合併詢問。若已有足夠資料就直接做，不需確認是否執行初始化或寫回。
3. 出發地、團員年齡組別、預算、交通偏好、旅遊風格等按任務才問；不作為一般初始化的硬門檻。無目標的新專案先建立狀態、回報可繼續的研究方向；不要自行訂房或捏造偏好。
## 定位與模式判斷
- 接到私人 AgentContext 或其 project.md：檢查 ID、讀 project 與 memory，核對既有分享根，RESUME。
- 接到分享根／普通旅遊根：先列表檢查內部 AgentContext；並以授權 Drive 搜尋已存在的私人工作區（推薦名稱 AgentContext--<完整分享根 folder ID>；兼容舊名稱，以 project.md 的分享根 ID 精確驗證）。不掃描無關文件。名稱相同、日期相似不代表同一專案；多個匹配、權限不足、無法排除舊工作區時先請使用者提供私人入口，不能盲建副本。
- 只有已確認不存在且具備寫入權限才 NEW；依 BOOTSTRAP.md 建立，檢查私人權限。已有舊版則 RESUME；只有需要升級且不覆寫專案資料時做 MIGRATION，記錄來源版本及差異；重大 schema 變更須確認。可讀但無法建立分支為 READ_ONLY，仍可研究並輸出待同步差異。
- 共享根可能是知道連結即可讀；不在該根留下私人工作區 URL/ID 或內部資料。私人目錄 project.md 保存公開分享根 ID，供授權代理人以 ID 反查。若無法安全發現私人入口，可要求使用者貼私人目錄網址，不要求公開權限。
## 啟動後
實際取得指定或預設分支的版本 SHA（新專案用當時可讀最新 main；既有使用已安裝版本，不能靜默覆蓋）。按 BOOTSTRAP.md 或 AGENTS.md 工作；用一句簡短狀態交代 project ID、revision、模式及是否可寫入。完成有持久價值的工作後自動依 BRANCH 提交與讀回、按 MERGE 判斷能否合併，不需要使用者再次提醒。純讀取且無新資訊不增加 revision。

## 分支協議啟動閘門（優先於舊版直接寫入）
檢查已安裝 memory_protocol=branch-v1；未安裝時按 MIGRATION 安全升級，不直接寫舊 Main。NEW 與 MIGRATION 均需唯一協調寫者，不能排除並行初始化或舊 session 寫入便停止。RESUME 預設 SUBMIT_ONLY；只要能建立及讀回分支可正常研究，即使不能原地更新 Main。讀前後驗證 Main CLEAN/revision；遇未完成同步按 BRANCH/MERGE 處理，不由一般代理人修復 Main。回報 branch/MR 狀態與 Main revision。

選配 Level 3 服務不是 NEW/RESUME 的前提；普通代理人不得因讀到新版 GitHub 就安裝或啟用服務。已啟用服務的工作區僅由 owner 執行維護及 journal 恢復；未確認則保留待合併。

## 已安裝版本與舊對話
每次 RESUME 及持久化前重讀 project 的 template_commit、template_version、revision、sync_state；與先前讀取的契約不一致即停止寫入、重新載入已安裝規範並重建或重驗分支。未完成升級或回復（包括 CLEAN 但維護 journal 未結束）不得提交或合併；維護者必須在排他窗口結束前確認交易完成。無法核實安裝契約或維護狀態則只讀。這是協作規範，不是對舊客戶端的強制 ACL。
