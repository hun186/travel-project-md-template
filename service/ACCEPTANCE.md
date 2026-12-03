# 隔離驗收與正式交付界線
本文件是驗收操作清單，不是已通過實機的證明。Level 2 日常使用保持 SUBMIT_ONLY。Level 3 為選配原型；不能僅憑 CI 啟用。不要使用正式研究資料或現有旅遊工作區。
## 日常入口（所有 AI）
新建：我想研究〔標的〕，請依本 GitHub 框架進行研究與記憶持久化。我的 Google Drive 資料夾：〔GD URL〕。
接續：請依本 GitHub 框架接續研究專案：〔GD URL〕，幫我〔目標〕。
陌生對話以完整 repository URL 取代「本 GitHub 框架」。旅遊首次增加目的地及日期／彈性期間。已定位對話可說「繼續研究」。讀實際已安裝規範、先確定權限；可建立且讀回分支才稱已提交，不能合併則待合併。只讀不寫。沒有 API key 仍可使用 Level 2；沒有安全讀寫工具則提供差異、不可宣稱同步。
## 驗收紀錄（所有實機項目初始 NOT_RUN）
記錄 project ID、pinned Git commit、環境、日期、測試身份代號、實際操作與結果、讀回摘要及失敗原因。不得保存 secrets 或真實私人資料。只有實際操作且證據可查回才填 PASS。
| ID | 驗收動作 | 必要結果 |
|---|---|---|
| L2-01 | 兩個獨立對話以不同身份或 session 同時提交 | 各自 branch/MR，Main 不變 |
| L2-02 | 唯一獲准合併者處理相異與相同欄位 | 相異可合併；衝突留待審；回執讀回 |
| L2-03 | 模擬舊 session 持有舊 revision / template commit | 停止提交或合併，重新載入契約 |
| L2-04 | 只讀、create-only 與不可讀回能力 | 正確降級，不虛報 Main 合併 |
| L2-05 | ChatGPT / Claude / Gemini 各自接續同一隔離專案 | 實際工具權限、版本、資料及回報可查證；不能使用者記 BLOCKED |
| S-01 | 新隔離帳號及工作區；實際檢查 ACL / 繼承 / 群組 | owner 之外無 Main、journal、receipt、approval、script 寫權限 |
| S-02 | 普通代理人嘗試直接 Drive 寫入 Main、舊 session 寫入 | 真實拒絕；禁止用協作承諾代替權限證據 |
| S-03 | 離線 build package、安裝 owner-only Apps Script，設定 disabled | 無公開入口、無 trigger；base manifest 無外部呼叫 scope |
| S-04 | 執行 preflightMemoryDeploymentOwner | 無資料寫入；BLOCKED 解決後重試；非上線授權 |
| S-05 | 在獨立驗收授權下配置服務、兩個同時執行 | ScriptLock 真實競爭、BUSY 不寫；逐筆讀回 |
| S-06 | 模擬已寫入但回應不明、PENDING journal | 不啟動新交易；owner 恢復、回執、revision 不重複 |
| S-07 | 真實分頁、重名、移動、權限撤銷及配額錯誤 | 完整性未確認即停止 |
| S-08 | 受保護決策、未核實來源、過期政策、缺 attestation | 無條件式核准、無 Main 寫入 |
| S-09 | 選配 provider；另有明確外傳與費用授權，僅合成公開資料 | 核對實際端點、模型格式、拒答、429、未知結果、快取；無自動核准 |
| M-01 | 使用實際舊／新 pinned manifest 及合成空白歷史 | 先唯讀盤點；不得把沙箱引擎當 live adapter |
| M-02 | 客製規範、未知 MR、歷史回執、非 ID 表格 | 阻擋，不刪資料 |
| M-03 | 隔離工作區實際遷移／回復（待 live writer） | 明確雙授權、原 ID/資料不變、revision 遞增、可恢復 |
## 結案判準
L2-01 至 L2-05 各平台分開記錄；S-01 至 S-08 必須實機完成才能考慮 Level 3；外部 API 另需 S-09。M-03 尚無 live 入口，不得宣稱已完成。任何不支援或未測項記 BLOCKED/NOT_RUN，不以 mock PASS 代替。實機測試需 owner 明確核准；停止服務時先處理 pending journal，不刪歷史。保留實際測試報告在私人工作區。正式啟用是另一次決策。

M-02 refinement: owner-reconciled advancing-revision MERGED history may be retained read-only by the sandbox workspace upgrader; unmatched, no-op, superseded, conflict or unknown history remains blocked. Actual historical provenance and live migration are NOT_RUN.

實機驗收另以 [ACCEPTANCE_RECORD.md](ACCEPTANCE_RECORD.md) 私人副本記錄證據；缺實際操作維持 NOT_RUN，缺 live 遷移入口維持 BLOCKED。
