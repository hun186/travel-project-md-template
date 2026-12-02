# ARCHIVE — 記憶濃縮與安全邏輯歸檔 v1
預設只做 logical archive：原始 sealed bundle、MR、receipt、conflict、Drive IDs、正式/TMP ID 映射與證據保持原位置及不可變；不移動、不刪除、不壓縮原件、不變更分享權限。一般研究代理人只提出必要的 Main 濃縮差異；不得直接改 Main 或標記別人的 MR。
## 候選與 Gate
只有有效唯一合併者可以標記已完成 bundle；需 QUEUE 完整巡檢、唯一且核實的 receipt、Main CLEAN、journal COMPLETED、所有依賴及映射可查、無未解歧義。未合併、衝突、待恢復、替代未解、回執缺失或未驗證的 bundle 不歸檔。不得把過期當成已完成或因數量上限刪除。已合併的父 bundle 可標記但其 receipt/映射與證據必須永久可按 ID 讀取。
標記為可省略預載的 archive candidate，預設僅在衍生 catalog 表示。若需要持久標記，建立私人且獨立 UUID 的 immutable archive marker，含 project/bundle/MR/receipt IDs、result revision、查核時間、原始檔案 ID、映射查回方式與理由；同 bundle 重試先查既有標記，不改舊標記，不以標記替代 receipt。讀取若見未解依賴、衝突或後續證據疑點，重新納入 active 視圖，不修改歷史。
## Main 記憶濃縮
沿 AGENTS 現有上限（Current Focus 5–8、Recent Outcomes ≤10、active 約 200 行或 24KB）；保留當前目標、未解風險、正式決策與替代鏈、接受的 backlog、有效證據、訂房及取消期限、付款條件、開放交接。引用原 ID 與證據，不將摘要當原始來源；濃縮或將 Main 舊資料移入 context/archive 必須透過獨立 MR、Merge Gate、SYNC；驗證所有反向引用，避免同 ID 被重新分配。不得刪除原始分支或回執。實體搬移/刪除及 retention 政策是另行設計與授權，本版不執行。
