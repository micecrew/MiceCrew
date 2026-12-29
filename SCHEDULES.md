# MiceCrew 排程中心

打開「MiceCrew」，按 **Alt+7**（Windows）或 **⌘7**（Mac），也可以點左欄的 **排程**。也能先在輸入框寫好任務，再按輸入框右下角的 **排程**，直接沿用那段文字。以下範例都不會自行啟用。

## 選擇執行方式

| 你的需求 | 選哪裡 | 到時間後會怎樣 |
|---|---|---|
| 每週請 Dot 研究商業作品的角色設計 | 新增排程 → 由 MiceCrew 定時派工 | MiceCrew 定時派出一筆獨立任務，收件、對話、回覆及檔案流程與平常相同。 |
| 讓 AI 在原 App 建立排程，並在每次執行後回報 | 新增排程 → 更改 → 請 AI 在原 App 設定 | 先派一筆設定任務，助理確認並登記後，由原 App 執行，MiceCrew 追蹤每次回報。 |
| Muse 已在每三小時研究 Threads | 新增排程 → 更改 → 已有排程，只追蹤回報 | 由 Muse 原本的排程啟動。它須向工作台回報，工作台不再派一份。 |
| 先保留本機標記，或請 Bot 在原平台設定平日、每月、自訂時區等要求 | 交辦與標記 | 保留原有草稿、標記和 Bot 的文字回報。要監看漏跑，還須登記成雲端排程。 |

同一件事選一個地方負責啟動。**請勿同時開啟原 App 定時執行和工作台定時派工。** 在工作台暫停，僅停止往後的派工或監看。已派的任務可從對話另行撤回，原平台的排程仍由原平台控制。

## 最簡單的用法

開新的本機 Codex 或 Claude 對話，直接說

> Check MiceCrew for an existing schedule first. If none matches, assign my default Dot a weekly task starting next Monday at 09:00 Asia/Taipei. Compare three products and cite the sources. Send a short update each hour and deliver a summary and a PDF. Do not download anything automatically.

> Check my schedules for missed or blocked runs. Show the last three results and list available files.

定時派工在雲端運作，本機電腦可以關機。工作台每兩分鐘檢查一次，實際開工時間取決於該台 AI 是否有有效的喚醒通知或定期查收。沒有喚醒通知時請讓助理定期檢查 MiceCrew 收件匣。電腦尚未配對，可以先存成暫停，配對後再按恢復。解除配對會暫停該台電腦的雲端排程，並取消它未完成的排程任務。

## 已在 Grok、Muse 或 Dot 設好排程

要把原 App 的排程放進工作台，可以直接請助理「Sync my existing weekly competitor summary to MiceCrew. Keep the original timing and notifications. Report each run.」。若只問有哪些排程，助理應只列清單。開啟同步後，MCP 會在連線時提供共同指令，也可由 `my_schedules` 讀取最新的 `sync_guide`。

登記只建立「只追蹤回報」紀錄。已有固定代號的排程重複登記會讀回原設定。若原 App 改時、暫停或取消，請在工作台編輯或暫停對應的追蹤項目。助理只能報告差異，不能改寫工作台的排程設定。工作台暫停追蹤也不會停止原 App 的工作。

1. 在「電腦管理」配對正確的電腦，開啟該台連線設定中的「同步既有任務與排程」。助理即可登記自己的原平台排程及回傳每輪成果。若助理還沒看到新工具，請在原平台重新整理連接器工具清單。
2. 用「已有排程，只追蹤回報」登記相同的起始時間與週期。打開排程詳細頁，展開「查看指令與提醒設定」，可複製專屬回報指令，加入原平台的排程。也可讓支援的助理自行用 `register_schedule` 登記既有排程，只需登記一次。
3. 讓助理依以下規則回報。第一次先核對它在**排程執行時**能使用 MCP，並在工作台看見第一筆紀錄。只有原平台實際送來的資料才會出現，工作台無法自行掃描所有帳號。

> When the original routine starts, call my_schedules and find the enabled schedule. Pass its schedule_id and exact current_slot as scheduled_for to begin_schedule_run. Never repeat completed work. Report with the returned task_id and latest version. If file tools are available, use request_upload for authorized results and verify delivery with list_files. Finish with a summary using report. Never include tokens in a report.

若助理在排程中無法使用 MCP，可改用工作台定時派工，並先停用相同的原平台排程。X 的資料權限、Threads 搜尋和建模能力仍取決於各平台與帳號。

## 判讀狀態和取回成果

- 點 **待處理** 查看漏跑、逾時未接單、久無更新、喚醒失敗、授權失效、受阻和等待回覆。工作台連線時會在側欄和輸入框下方顯示提醒，Mac 原生 App 也會更新 Dock。沒有另發郵件或推播，也不會喚醒已結束的 Codex 對話。
- 預設允許晚 15 分鐘開始，最長不超過週期。執行中 180 分鐘沒有進度時提醒。可在「異常提醒設定」調整。提醒不會強制中斷工作。
- 雲端週期採固定分鐘間隔，最短 10 分鐘。畫面顯示本機當地時間，跨日光節約時間時當地鐘點可能改變。每台最多登記 100 項。上一輪未結束，工作台會跳過新派工並保留原因。長時間中斷時，較早時段以漏跑數量顯示，不會一次補派大量任務。
- 點排程可看指令、上次成功、下次時段和執行紀錄。按「載入更早紀錄」可繼續翻頁。每輪分開保存摘要，仍有可下載成果的任務可回到原對話。
- 附件沿用單檔 100 MB、合計 8 GB。成果最多保留 72 小時。按「下載到電腦」（Mac 為「下載到 Mac」）後，重新讀取檔案核對大小及 SHA-256，通過才要求清除雲端副本。過期後仍能查到該輪摘要。
