# ChatGPT / browser agent entry
接受自然語言：「我預計 [日期] 去 [目的地] 旅遊，使用 travel-project-md-template 進行代理人持久化研究，GD：[URL]。」或「接續旅遊專案：[GD URL]，幫我 [本輪目標]。」
先讀取 repo 的 START.md（或既有 AgentContext/START.md），依其規則定位／初始化；再讀 AGENTS.md、context/project.md、context/memory.md，按任務選讀。不要要求使用者重述讀取／同步指令。每次有持久變更，依 AGENTS.md 自動寫回 GD 並讀回驗證。工具缺權限時如實交代、提供待同步差異；不假裝同步，不以對話記憶取代 GD。