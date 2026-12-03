# SERVICE — 選配 Level 3 原型（未部署）
Level 2 預設 SUBMIT_ONLY；SINGLE_WRITER 依人員協調，不提供強制排他。Google Apps Script LockService 只能序列化同一 script 的執行，不能阻擋直接 Drive API 寫入；不把鎖當 ACL。
GitHub 根目錄 service/ 提供受信任 owner 審查後的 plan 執行核心與 Apps Script adapter；只更新已存在且 allowlist 的 Main 檔案及預先建立的唯一 receipt slot。沒有 agent-callable endpoint、排程或自動建檔。語意審查及 API 轉接已有選配原型，須 owner 授權，尚未實機驗收。依 service/README.md 先在隔離測試工作區驗證 ACL、真正 script lock、Drive 行為及舊寫者旁路；未驗證不得切換 ENFORCED_SERVICE。服務 owner 和一般代理人必須使用不同寫入身分、實際限制 Main 權限；若不能隔離便維持 SUBMIT_ONLY。未部署、未實機驗證。

Level 3B: service/PLANNER.md 定義受限結構化提案及 owner 核准封套；只有可信 owner 審查後可執行。此階段原先未實作巡檢及語意審查；後續原型見下文，仍無代理人呼叫端點，未部署。

Level 3B E2E：結構化提案執行前在同一服務鎖內重驗 owner 核准、最新可信輸入、全部 registry 內容及 Main；已開始 journal 依既有計畫恢復。仍需 owner 取得並核實 GD 清單，非實機自動巡檢，未部署。

Level 3B-3：選配只讀 GD Catalog scanner 原型，使用 ID、分頁、雙輪巡檢與封存摘要，對未知格式 fail closed；需另行驗證真實 GD。預設停用，不影響 Level 2。見 GitHub service/CATALOG.md。

Level 3B-4：選配 bounded batch 原型，自動選 READY、逐筆重驗依賴及 owner 核准，限量執行；未知結果停止。原核准綁定完整 Catalog，前一筆合併後其他舊核准需重審，不提供無人自動核准。見 GitHub service/BATCH.md；未部署。

Level 3B-5：選配跨 AI 語意 Review 介面（service/REVIEW.md）；確定性風險分級、提案與證據摘要綁定、回覆格式及來源引用核對，PASS 仍只是審查建議。無模型 API 呼叫、無自動核准、無強制執行閘門，預設停用，未部署。

Level 3B-6：選配條件式 Auto-Merge，僅公開證據純新增，可信 owner 預授權政策與逐筆來源／獨立審查 attestation、鎖內重驗、回執摘要。仍需人工可信證明，不是全自動 AI 核准；預設停用，未部署。見 service/AUTO_MERGE.md。

Level 3B-7：選配 OpenAI／Anthropic／Gemini API 審查轉接原型，固定端點與逐封包外傳同意，預設停用。手動跨平台審查無須 API Key；模型回覆只作建議，不自動簽發 attestation 或寫入。未實機呼叫，見 service/PROVIDER.md。

Level 3B-8：選配審查批次原型，先保留私人審查槽再呼叫、精確快照重用、呼叫次數預算、可信 attestation 才可條件式合併。不確定結果停整批。非帳戶級費用限制、非無人介入，預設停用，見 service/SMART_BATCH.md。

## 現行交付界線
一般使用者保持 SUBMIT_ONLY，無需安裝 Apps Script 或 API Key。Level 3 僅供隔離驗收；即使沙箱／CI 通過也不授予正式部署、遷移、權限修改或外傳。所有 Main 寫入（包括初始化、遷移、恢復）均須排除舊寫者與直接 API 旁路；未證實不得宣稱 ENFORCED_SERVICE。見 GitHub service/ACCEPTANCE.md。
