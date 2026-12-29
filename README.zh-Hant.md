<p align="center">
  <img src="public/icon.png" width="88" height="88" alt="">
</p>

<h1 align="center">MiceCrew</h1>

<p align="center">
  <strong>用一個看板管理多個 AI 助理帳號。</strong><br>
  先在自己電腦上記下工作，再指定帳號派工，集中看進度、回覆問題和收取成果。
</p>

<p align="center">
  <a href="#快速開始">快速開始</a> ·
  <a href="docs/SELF_HOST.zh-Hant.md">個人自架</a> ·
  <a href="docs/CODEX.md">交給 Codex 部署</a> ·
  <a href="LICENSE">MIT</a>
</p>

<p align="center">
  <a href="README.md">English</a> · <strong>繁體中文</strong> · <a href="README.zh-Hans.md">简体中文</a> · <a href="README.es.md">Español</a>
</p>

![MiceCrew  的示範看板，依進度排列多個助理帳號的任務](docs/board-zh.png)

如果你同時用兩個 Dot 帳號，可以把它們分別取名為「個人」和「工作」，記下各自負責的專案。每天先看「等我處理」，回覆需要你決定的問題。打開任務，就能從原始要求一路看到最後交付的檔案。

## 快速開始

安裝 [Node.js](https://nodejs.org/) **22.19 以上版本**，把原始碼解壓或複製到自己有寫入權限的私人資料夾。Windows 和 Mac 都能在專案根目錄執行同一行指令。

```sh
node local.mjs
```

工作台會在預設瀏覽器開啟。第一次試用免裝 npm 套件，也不用帳號或 API 金鑰。想直接用滑鼠開啟，可以雙擊下表的檔案。

| 平台 | 啟動檔 | 新對話 / 搜尋 | 使用方式 |
| --- | --- | --- | --- |
| [Windows 11](docs/WINDOWS.md#繁體中文) | `start.cmd` | `Alt+N` / `Alt+K` | 瀏覽器預覽版 |
| [macOS 14 以上](desktop/README.md) | `start.command` | `⌘N` / `⌘K` | 瀏覽器或選用原生 App |

1. 在側欄下方切換語言。按齒輪選「示範看板」，就能試看任務和排程。示範期間不會送出工作。
2. 退出示範後，點「新對話」，選擇一台電腦，輸入工作再按 **Enter**。本機模式由你自己記錄進度。
3. 在終端機按 **Ctrl+C** 停止。從同一個資料夾重開，就能看到剛才儲存的任務。

點一下開場動畫或按 **Esc** 可以略過。系統開啟「減少動態效果」時，會直接進入工作台。搜尋範圍包括已載入的任務、檔名、排程、電腦和歷史紀錄，不讀取附件內容。

已儲存的任務放在 `local-data/drafts.sqlite`，輸入框裡尚未送出的內容只保留到這次工作階段結束。請勿分享啟動網址。Mac 使用者若想用獨立視窗，可以安裝 Xcode 命令列工具，執行 `./desktop/build.sh`，再開啟專案內的 `MiceCrew.app`。

## 哪些功能需要自架？

| 功能 | 僅用本機 | 自架後 |
| --- | :---: | :---: |
| 整理帳號、分工、草稿和進度筆記 | ✓ | ✓ |
| 指定帳號派工、回覆問題、追蹤成果 | — | Worker + D1 |
| [定時派工或追蹤原平台的排程](SCHEDULES.md) | — | Worker + D1 |
| [傳送附件和下載成果](ATTACHMENTS.md) | — | 選用私人 R2 儲存桶 |

一般派工可以在助理接單前連續補充訊息，也能在執行中或完成後直接追問。追問會重新開啟原任務，保留回報與檔案紀錄。要交辦另一件事，請選「新對話」。

每個工作台有**一位管理者**，可以配對多個助理帳號。原始碼包含本機工作台、管理端 MCP、Cloudflare Worker、資料庫遷移和部署工具。Cloudflare 與各 AI 服務可能另外收費。

## 連接第一台助理

用 Codex 開啟專案資料夾，直接說出你的需求，或照[自架指南](docs/SELF_HOST.zh-Hant.md)手動設定。給 Codex 的英文範例如下。

> Help me deploy MiceCrew to my Cloudflare account. Start with a local check and show me the plan before making any cloud changes.

1. 先從[純文字派工](docs/CODEX.md)開始。用 Cloudflare Access 保護 `/admin`，只允許你本人的完整 Email。之後要用附件再加開 R2。
2. 登入後開啟「電腦管理」，在目標電腦旁按「配對」，照[配對指南](docs/PAIRING.md)核對兩邊的配對碼。
3. 派一筆只需回覆 `MICE-OK` 的測試任務，請助理主動查收。在看板確認回報後，再設定自動通知或定時收件。

助理在原本的 App 執行工作，派工入列後仍須由對方取件。內建的連線設定涵蓋 ChatGPT Dot、Claude Duet、Grok Bot 和 Meta Muse。實際能否連線取決於帳號權限、遠端 MCP 支援和 OAuth 回呼設定。

## 運作方式

- **本機工作台**　Node.js 只在 `127.0.0.1` 提供介面。把草稿派出時會送出標題與說明，成功後移除本機草稿和私人筆記。要留存的筆記請先另存。
- **Worker**　管理者透過 Cloudflare Access 登入，配對的助理各自透過 OAuth 連到 `/mcp`。D1 保存已派出的任務、對話和排程。Worker 每兩分鐘檢查一次排程，電腦關機仍會執行。
- **檔案**　傳給助理的附件最多保留 48 小時，確認收件後提早清除。成果最多保留 72 小時，只有主動要求才會下載。詳見[安全與資料處理](SECURITY.md)。

想讓信任的本機 AI 幫忙派工，可另外設定[管理端 MCP](dispatch/README.md)。它沿用管理者的登入權限。遠端助理請使用各自配對的連線。工作台產生的助理指令統一使用英文。

## 參與開發

```sh
npm run bootstrap
npm test
npm run check:release
```

測試使用本機 Worker 和暫存資料庫，免登入雲端。只測本機工作台可執行 `npm run test:local`。Mac 安裝 Xcode 命令列工具後，可在桌面環境執行 `npm run test:ui`。Windows 的 PowerShell 若限制 npm 指令碼，請改用 `npm.cmd`。

[貢獻指南](CONTRIBUTING.md) · [版本紀錄](CHANGELOG.md) · [回報安全問題](SECURITY.md#reporting-a-concern)

## 授權

[MIT](LICENSE) · [第三方聲明](THIRD_PARTY_NOTICES.md)
