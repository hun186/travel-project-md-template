# BRANCH — 私有 GD 記憶分支協議 v1
正式記憶 Main = context/。一般研究代理人只讀 Main、寫自己的分支；禁止直接改 context/（含 project、memory、schema、同步紀錄）、共同佇列或別人的分支。BRANCH/MERGE/SYNC 為強制規範，取代舊版直接寫回。這是合作式隔離，不是 Drive ACL 或 Git 原子交易。
## 開始／接續
確認 project ID、workspace ID、已安裝協議版本及 Main revision、sync_state=CLEAN；若 Main IN_PROGRESS，等待下一次可驗證 CLEAN 或使用已核實舊快照並標過期，不用混合版本。讀前後核對 project 狀態/revision；若變化重讀，不能保證一致即停止使用該快照。
列舉已授權 branches/ 與 merge-requests/，以 folder/file ID 核對，而非名稱；只讀相關未合併摘要。新對話可接續明確指定的 branch ID，但不得自動接管仍有寫者的分支；無法確認舊寫者停止則新建分支並引用前序。無需使用者每輪選分支。
## 保存與提交
1. 有持久變更才建立 branches/BR-<UUIDv4>，使用工具產生高熵 UUID 或 Drive 伺服器分配的唯一 ID（不能可靠取得則只輸出差異）。建立後核對唯一 folder ID、project ID、base revision。每個對話獨立分支；若建立結果未知，按返回 ID 或唯一 request token 查找，不盲目重試。重名或多個匹配停止。
2. 以不可變 change-set 保存：manifest、changes、evidence 可合為單一 Markdown bundle；分多檔時先完整寫入讀回，再發佈封存 manifest，列所有檔 ID、版本或可驗證內容摘要。未封存或不全者不得合併。後續修訂建立新 UUID bundle，引用 supersedes；不能改已提交內容。未提交草稿也僅可由唯一寫者更新。
3. 記錄變更操作 add/update/propose-retire、目標路徑、既有正式 ID 或臨時 ID、base record（涉及欄位的原值/預期不存在）、新值、證據、來源時間與限制；不提交整份覆寫 Main 文件。新紀錄用 TMP-<branch-id>-<bundle-id>-<local-counter>，所有跨檔引用用同一臨時 ID；只有合併者分配正式 ID。新 domain/schema 提交定義與依賴，不直接建立 Main 檔。
4. 在 merge-requests/ 以獨立 MR-<UUID> 建立不可變提交信封，記錄 project、branch folder ID、bundle ID、base revision、前序／替代 MR、摘要；讀回驗證。不要修改共享 queue/index。以列舉 MR 文件與 merge-history/ 回執判定 pending/merged/conflict；不信任分支內自行宣稱已合併。重試以同一 bundle ID 去重。無變更不提交。
5. 分支及 MR 都讀回才回報「分支已保存／已提交，待合併」；只成功保存分支則回報「分支已保存，MR 待提交」。兩者皆未確認則提供待匯入差異。Main revision 不因提交遞增。保留分支與證據直到確認回執；不可自動清除。
## 讀取待合併成果
其他代理人可選讀已封存且相關的 pending bundle 作 provisional overlay，標示分支/來源/未合併；不得當正式事實、已接受決策或交易確認。新研究可引用其臨時 ID 與 MR 依賴；合併時先解析依賴及 ID 映射。未確認分支所有權不編輯原分支。
## 能力降級
可建立並讀回新 GD 檔即可提交，不必有 Main 原地更新能力；不能安全建立/讀回則 READ_ONLY。任何新資料、證據、分支與回執都留私人 GD；不放公開 GitHub/分享根。不自動取得權限或排程。

## 快照與跨批次識別補強
每次讀 Main 前後核對 project ID、revision、sync_state、last_batch_id（no-op 也可能改 batch）及讀取目標的 file ID/version 或實際內容摘要；不一致則重讀或停止。無法取得可靠版本時重讀內容比對，僅為合作式偵測，不保證強一致性。已提交 bundle 各自使用唯一 bundle ID；即使同一 branch 開多批、counter 重置也不得重用 TMP ID。舊格式 TMP 引用保留原映射，不重新編號；新格式採 TMP-<branch-id>-<bundle-id>-<local-counter>。不可自動接受未經授權的外部 Main 改動；發現疑點回報，不自行覆寫。

## Pending 接續
按 QUEUE.md 先讀相關信封與最小必要 bundle；預設 10 個詳細 bundle，必要可增加。有限掃描標 PARTIAL，不推論不存在其他 MR；provisional overlay 不可冒充正式記憶。不要更新共享索引；已合併原件按 ARCHIVE.md 保留。

## 選配 service 結構化提交
只有已明確啟用且驗證的 service catalog 工作區才使用 GitHub service/CATALOG.md 的結構化 Markdown header+JSON bundle/MR 及封存 SHA-256；先寫 bundle、讀回再提交 MR，不更新已封存原件。其他工作區維持原格式，禁止擅自重寫歷史。
