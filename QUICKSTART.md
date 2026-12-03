# 快速使用指南（一般免部署模式）

適用凍結模板 v0.3.19。無需 Apps Script、Node.js 或 API Key；代理人仍須有安全的 GitHub/GD 存取能力。以已安裝 START、AGENTS、BRANCH、MERGE、SYNC、QUEUE 為準，本指南不授予額外權限。

## 首次建立
> 我預計〔日期或彈性期間〕去〔目的地〕旅遊，請依 https://github.com/hun186/travel-project-md-template 進行旅遊研究與記憶持久化。我的 Google Drive 資料夾：〔GD URL〕。

先確認唯一私人工作區；只有已排除既有工作區且有唯一獲准初始化寫者時才初始化。不在公開 GitHub 保存真實研究資料。

## 跨對話接續
> 請依 https://github.com/hun186/travel-project-md-template 接續旅遊專案：〔GD URL〕，幫我〔本輪目標〕。

已定位的同一對話可說「繼續規劃」。新對話或切換 AI 使用完整網址及 GD 入口；先讀實際已安裝版本，GitHub 更新不等於 GD 更新。

## 成果狀態
| 回報 | 意義 |
|---|---|
| 無變更 | 純讀取或無持久價值變更，不提交 |
| 唯讀／待匯入 | 無法安全建立並讀回分支，不宣稱已同步 |
| 分支已保存，MR 待提交 | bundle 已讀回，MR 未確認；依原 ID 查核，不盲目重建 |
| 已提交，待合併 | bundle 與 MR 已讀回；後續代理人可按需讀未合併成果 |
| Main 已合併 | Gate、寫入、回執及 journal 均核實 |
| 衝突／部分失敗 | 保留原件，由獲准唯一合併者處理 |

自動提交不等於自動合併 Main。Provisional overlay 必須標示未合併，不當正式事實或使用者決策。Journal 未完成（即使 Project CLEAN）不可宣稱合併完成；依已安裝規範停止相關寫入並交由唯一獲准維護者處理。

## 需要整合 Main 時
只有實際確認其他 Main 寫者停止或隔離後，才使用：

> 本對話為〔GD URL〕專案目前唯一獲准的記憶合併者，其他 Main 寫入者均已停止或隔離。請依已安裝 MERGE、QUEUE、SYNC 規範，完整巡檢待合併 MR，逐筆驗證後合併符合 Gate 的項目，保留衝突及未核實項目，並核對回執與 journal。若排他、權限、完整性或讀回無法確認，就停止合併並回報。

這不是永久授權或強制鎖。無法確認排他時維持 SUBMIT_ONLY；每次合併重新核實，不得自行升權。

## 是否需要升級？
不需要跟隨每次 GitHub 更新。既有 GD 保持安裝版本，升級及回復、ACL、外傳及交易另需實際授權。Level 3 選配原型預設停用。參閱 [DELIVERY](DELIVERY.md)、[驗收手冊](service/ACCEPTANCE.md)、[START](template/START.md)、[BRANCH](template/BRANCH.md)、[MERGE](template/MERGE.md)。
