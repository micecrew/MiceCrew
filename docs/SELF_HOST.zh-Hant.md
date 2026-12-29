# MiceCrew 個人自架

[English](SELF_HOST.md) · [回到繁中首頁](../README.zh-Hant.md) · [配對說明](PAIRING.md)

## 中文操作

1. 在 [Windows 11](WINDOWS.md#繁體中文) 或 macOS 14 以上準備 Node.js 22.19 以上、npm 和 [cloudflared](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/)。Windows 請將 `cloudflared.exe` 所在目錄加入 PATH，重開終端機後用 `where.exe cloudflared` 確認。用自己的 Cloudflare 帳戶啟用 workers.dev、D1 和 Zero Trust 登入方式。需要附件才啟用 R2。
2. 用 Codex 開啟解壓後的資料夾，[告訴它你的部署需求](CODEX.md)。檢查帳戶、資源與可能的費用後再確認部署。若只需試用，直接執行 `node local.mjs`，或在 Windows 雙擊 `start.cmd`、在 Mac 雙擊 `start.command` 即可。
3. 看到 `NEEDS_ACCESS` 後，到 Zero Trust → Access → Applications 新增 **Self-hosted** 應用程式。主機填顯示的完整 Worker 主機名稱，路徑填 **admin**，要涵蓋 `/admin` 本身。避免填 `admin/*` 或保護整個網站。
4. 選可信任的登入方式。只設一條 **Allow → Include → Emails**，填本人完整 Email。確認沒有其他放行或略過規則。保存後，在私人終端機執行 `node provision.mjs --finish`，確認帳戶並輸入 Email、團隊網址和應用程式 **AUD**。不要把密碼、驗證碼、權杖或設定檔貼入聊天。
5. 重開工作台，點「登入雲端」。請 Codex 驗證本人登入、D1 結構和儲存綁定。依照[配對說明](PAIRING.md)完成第一筆派工。如果需要續跑或加開附件，請在同一資料夾告訴 Codex 你的需求，保留既有資源與金鑰。

## 更新與疑難排解

- 中斷後請保留原目錄。在同一個專案中請 Codex 先檢查既有安裝，避免重建 Worker 或覆蓋其他工作台。
- 更新前先備份本機資料、D1 和需要的 R2 檔案。請保留原有的 `.micecrew/`、`wrangler.live.json`、`local.json`、`local-data/` 和 Worker 的 `HUB_KEY`。請勿將這些資料公開。
- 若驗證失敗，請先核對管理路徑、登入信箱、團隊網址和應用程式 AUD。若派工後沒有回應，請先確認助理能主動查收，再檢查原平台的通知或排程。

詳見[英文操作手冊](SELF_HOST.md)中的驗證、備份和升級步驟。
