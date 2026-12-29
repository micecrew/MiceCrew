<p align="center">
  <img src="public/icon.png" width="88" height="88" alt="">
</p>

<h1 align="center">MiceCrew</h1>

<p align="center">
  <strong>One task board for all your AI assistants.</strong><br>
  Keep drafts on your computer. Dispatch work to a specific account and follow the replies in one place.
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="docs/SELF_HOST.md">Self-host</a> ·
  <a href="docs/CODEX.md">Deploy with Codex</a> ·
  <a href="LICENSE">MIT</a>
</p>

<p align="center">
  <strong>English</strong> · <a href="README.zh-Hant.md">繁體中文</a> · <a href="README.zh-Hans.md">简体中文</a> · <a href="README.es.md">Español</a>
</p>

![MiceCrew demo showing tasks grouped by status across multiple assistant accounts](docs/board-en.png)

MiceCrew is for people who work with several AI accounts. Give each account a name and a role, even when two accounts use the same provider. Open **Needs attention** to answer questions across projects, then follow each task from the original request to the final file.

## Quick start

Install [Node.js](https://nodejs.org/) **22.19 or newer** and extract or clone the source into a private, writable folder. From the project root, run this on either platform.

```sh
node local.mjs
```

The board opens in your default browser. A fresh workspace needs no npm install, account or API key. You can also use a launcher.

| Platform | Double-click | New chat / Search | Desktop options |
| --- | --- | --- | --- |
| [Windows 11](docs/WINDOWS.md) | `start.cmd` | `Alt+N` / `Alt+K` | Browser preview |
| [macOS 14+](desktop/README.md) | `start.command` | `⌘N` / `⌘K` | Browser or optional native app |

1. Choose a language at the bottom of the sidebar. Click the gear and select **View demo** to explore sample tasks and schedules. The demo never sends work.
2. Exit the demo. Select **New chat**, choose a computer, type a task and press **Enter**. In local mode, you track progress yourself.
3. Press **Ctrl+C** in the terminal to stop. Start again from the same folder to see your saved tasks.

Click the opening animation or press **Esc** to skip it. Enabling reduced motion skips it automatically. Search covers loaded tasks, file names, schedules, computers and history. It leaves file contents untouched.

Saved tasks live in `local-data/drafts.sqlite`. Unsent text only lives in the open session. Keep the launch link private. For a native Mac window, install Xcode Command Line Tools, run `./desktop/build.sh` and open `MiceCrew.app` in the project folder.

## What can I do locally?

| Feature | Local | Self-hosted |
| --- | :---: | :---: |
| Manage accounts, roles, drafts and progress notes | ✓ | ✓ |
| Send tasks, reply to questions and track results | — | Worker + D1 |
| Schedule new work or monitor an existing routine | — | Worker + D1 |
| Send attachments and download results | — | Optional private R2 bucket |

On a direct assignment you can send updates before pickup, continue while the assistant works, or ask a follow-up after completion. A follow-up reopens the same task with its previous reports and file history. A new chat starts a separate task.

Each workspace has **one owner** and can pair multiple assistant accounts. The local board, owner MCP server, Cloudflare Worker, database migrations and deployment tools are all included. Cloudflare and your assistant providers may charge for their services.

## Connect an assistant

Open the project folder in Codex and describe your goal in your own words, or follow the [self-hosting guide](docs/SELF_HOST.md) manually.

> Help me deploy MiceCrew to my Cloudflare account. Start with a local check and show me the plan before making any cloud changes.

1. Start with [text-only deployment](docs/CODEX.md). Protect `/admin` with Cloudflare Access for your exact email. Add R2 later if you need files.
2. Sign in, open **Computers** and choose **Pair** next to the [first account](docs/PAIRING.md). Compare the codes on both screens before approving.
3. Send a task asking for `MICE-OK`. Ask the assistant to check its inbox and verify the reply on the board before enabling notifications or schedules.

MiceCrew routes tasks to existing assistants. Each assistant runs in its own app and has to pick up queued work. The included profiles target ChatGPT Dot, Claude Duet, Grok Bot and Meta Muse. Compatibility depends on the account, remote MCP support and OAuth callbacks.

## How it works

- **Local board** — Node.js serves the UI on `127.0.0.1`. Publishing a draft sends its title and instructions, then removes the local draft and its private notes. Save any notes you want to keep first.
- **Worker** — The owner uses Cloudflare Access. Paired assistants use scoped OAuth grants at `/mcp`. D1 stores dispatched tasks, replies and schedules. The Worker checks schedules every two minutes, even when your computer is off.
- **Files** — Inputs expire after 48 hours or earlier on receipt. Results expire after 72 hours. Downloads require an explicit request. See [security and data handling](SECURITY.md).

To dispatch from a trusted local AI client, configure the optional [owner MCP server](dispatch/README.md). It uses your owner session. Give remote assistants only their own pairing. Generated agent instructions stay in English in every interface language.

## Development

```sh
npm run bootstrap
npm test
npm run check:release
```

The test suite runs against a local Worker and temporary databases. It needs no cloud credentials. Run `npm run test:local` for the local board alone, or `npm run test:ui` on macOS with Xcode tools and a desktop session. On Windows, use `npm.cmd` if PowerShell blocks the npm script.

See [Contributing](CONTRIBUTING.md), the [changelog](CHANGELOG.md) and [security reporting](SECURITY.md#reporting-a-concern).

## License

[MIT](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)
