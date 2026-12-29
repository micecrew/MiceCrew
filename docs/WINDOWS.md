# Windows quick start

[繁體中文](#繁體中文) · [Project overview](../README.md) · [Self-hosting](SELF_HOST.md)

The Windows 11 preview runs in your default browser. The local server and SQLite database run on your PC. The source archive includes a Windows launcher. A native desktop app is available on macOS only.

## Open the board

1. Install [Node.js](https://nodejs.org/) 22.19 or newer. Open a new **Command Prompt** or **PowerShell** window and check `node --version`.
2. Extract the entire archive into a private, writable folder on a local drive. Choose a folder outside OneDrive, network shares and the program installation directories. Open the folder that contains `local.mjs`.
3. Double-click `start.cmd` or open a terminal in that folder and run `node local.mjs`. Leave the console open. The launcher starts the local server and asks Windows to open your default browser. It does not install packages or create cloud resources.
4. Choose **⋯ → View demo** at the bottom of the sidebar to explore sample data. Exit the demo to save your own tasks. Press **Alt+N**, choose a computer, type a short task and press **Enter**.
5. Press **Ctrl+C** in the console to stop the server, then close the tab. Start from the same folder to reopen your saved work. Closing the tab alone leaves the server running.

Keep the launch link private. It contains a one-time credential valid for 60 seconds. If the browser fails to open, stop the previous process and run `node local.mjs --print-url` in a private terminal. Open the full link on this PC. Restart to get a fresh link. Never paste it in chat, logs, screenshots or issues.

Click the opening or press **Esc** to skip it. MiceCrew respects the system setting for reduced motion.

## Keyboard shortcuts

| Action | Windows |
| --- | --- |
| New chat / Search workspace / Refresh | `Alt+N` / `Alt+K` / `Alt+R` |
| Overview / Needs attention / Board | `Alt+1` / `Alt+2` / `Alt+3` |
| History / Computers / Files / Schedules | `Alt+4` / `Alt+5` / `Alt+6` / `Alt+7` |
| Find on page (when supported by the browser) | `Alt+F` |
| New line / Back | `Shift+Enter` / `Esc` |

Files appear when storage is enabled or in the demo. Use the sidebar if your browser or keyboard layout reserves a shortcut. Open **⋯ → Language** at the bottom of the sidebar to select English, Traditional Chinese, Simplified Chinese or Spanish. Arrow keys move through the choices. Escape returns to the previous menu.

## Troubleshooting

- **Windows blocks the launcher** — Verify the source with your administrator if needed. Leave security settings in place. Use `node local.mjs` from a trusted source folder when permitted.
- **Node cannot be found** — Reopen the terminal after installing Node. Use `where.exe node` to check which installations are on your PATH.
- **The board opens empty** — Confirm you opened the expected folder and exited the demo. Saved tasks are in `local-data/drafts.sqlite`. Close the server before backing up the complete `local-data` directory. Keep backups private.
- **Sign-in or dispatch** — Follow the [deployment guide](SELF_HOST.md). Install [cloudflared for Windows](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/) in a trusted folder on PATH as `cloudflared.exe`. Check `where.exe cloudflared` and restart the terminal or MCP client. The local demo needs none of this.
- **PowerShell blocks npm** — Use `npm.cmd run bootstrap` and `npm.cmd test` for development. No execution policy changes are needed.
- **The owner MCP rejects an attachment** — Use ordinary files in a private NTFS folder under your account. Check **Properties → Security** for other users with write access. Avoid links, junctions, device names such as `CON.txt`, and names ending in a dot or space. The [owner tools](../dispatch/README.md) need Windows PowerShell to check file permissions.

## Windows preview checklist

On a clean Windows 11 account, try the launcher from a path containing spaces, save a task, restart and search for it. Check all four interface languages, then try the demo and confirm your own data returns when you leave. For a bug report include the Windows, browser and Node versions and the step that failed. Omit personal data and launch links.

## 繁體中文

Windows 11 預覽版使用預設瀏覽器，工作台和 SQLite 資料庫都在本機執行。

1. 安裝 [Node.js](https://nodejs.org/) 22.19 以上版本，重開終端機，執行 `node --version` 確認版本。
2. 將整份 ZIP 解壓到只有自己能寫入的本機資料夾，避開 OneDrive、網路磁碟和程式安裝目錄。找到含有 `local.mjs` 的那一層。
3. 雙擊 `start.cmd` 或在該資料夾開啟終端機，執行 `node local.mjs`。使用期間保留黑色的命令視窗。試用不用安裝 npm 套件或申請雲端帳號。
4. 按側欄左下角的 **⋯**，選 **Language** 切換語言，或選「示範看板」試用。退出示範後按 **Alt+N**，選擇一台電腦，輸入任務後按 **Enter**。按 **Alt+K** 搜尋、**Alt+3** 看任務看板、**Alt+7** 看排程。
5. 回到終端機按 **Ctrl+C** 停止服務。單獨關閉瀏覽器分頁，服務還會繼續執行。從同一資料夾重開，確認能找到剛才的任務。

瀏覽器沒有自動開啟時，先停止原程序，再於私人終端機執行 `node local.mjs --print-url`。在同一台電腦上於 60 秒內開啟完整網址。連結只能用一次，請勿貼到聊天、截圖或問題回報。若 Windows 提示安全限制，先確認來源與裝置政策，保留系統保護設定。

要真的派工，請看[個人自架指南](SELF_HOST.zh-Hant.md)。使用 PowerShell 時，若 npm 遇到指令碼限制，可以用 `npm.cmd`。管理端 MCP 的附件目錄需放在私人 NTFS 資料夾，避免共用寫入權限、連結或 Windows 保留檔名。回報問題時請提供 Windows、瀏覽器、Node.js 版本及出錯步驟，隱去帳號、網址和私人內容。
