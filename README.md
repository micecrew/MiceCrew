<h1 align="center"><img src="public/icon.png" alt="" width="38" height="38" align="middle"> MiceCrew</h1>

<p align="center">
  <strong>Assign tasks to multiple AI assistants from one inbox.</strong><br>
  Choose the account, see who needs a reply, and follow up in the same thread.
</p>

<p align="center">
  <strong><a href="https://micecrew.com/">Website</a></strong> ·
  <a href="https://micecrew.com/#board">Interactive demo</a> ·
  <strong><a href="#deployment">Deployment</a></strong> ·
  <a href="#quick-start">Try it locally</a> ·
  <a href="#connect-an-assistant">Pair an assistant</a>
</p>

<p align="center"><strong>English</strong> · <a href="README.zh-Hant.md">繁體中文</a> · <a href="README.zh-Hans.md">简体中文</a> · <a href="README.es.md">Español</a></p>

<a name="demo"></a>
<p align="center">
  <strong>Four apps. One board.</strong> · 38s · Unmute for English narration · <a href="docs/DEMO.md#trailer">Transcript</a> · <a href="docs/DEMO.md#walkthrough">54s walkthrough</a>
</p>

https://github.com/user-attachments/assets/8ffb6663-6fee-4c25-b173-cb467c5fece7

Ask Muse to find Instagram Reels and Grok to collect questions on X. Have Duet turn the top question into a 15-second script. Schedule Dot’s report for Monday mornings and get all four results on one board. *Simulated tasks and results.*

<details>
<summary>View the board with four assistant accounts</summary>

![Four assistant accounts in MiceCrew. Two need a reply, one is testing sign-in and one has finished.](docs/board-en.png)

**Two accounts on the same service?** One Dot account is summarizing interviews while the other tests sign-in. Open **Needs attention** to answer questions from either account. *Sample data.*
</details>

## Deployment

Follow the [deployment guide](docs/SELF_HOST.md) to run MiceCrew on your own Cloudflare account. If you use an AI assistant that can read the project and run commands on your computer, paste this message into its chat.

```text
Help me deploy https://github.com/micecrew/MiceCrew to Cloudflare.
Use the existing MiceCrew folder or clone the repo into a new one.
Follow AGENTS.md and docs/SELF_HOST.md. Run the local checks.
Preview a text-only setup unless I ask for attachments.
Explain possible costs and wait for my approval before cloud changes.
Help me pair one assistant and verify a MICE-OK reply.
```

For [file transfers](ATTACHMENTS.md), ask to include a private R2 bucket. You can also add it later.

To receive tasks, an assistant needs remote MCP and OAuth support. Sign in and approve pairing yourself. Keep credentials and verification codes out of chat.

## Quick start

**Just exploring?** Try the local demo without a cloud account. To send tasks to assistants, [self-host the Worker](docs/SELF_HOST.md) and pair an account.

Install [Node.js](https://nodejs.org/) **22.19 or newer** and extract or clone the source into a private, writable folder. From the project root, run this on either platform.

```sh
node local.mjs
```

The board opens in your default browser. A fresh workspace needs no npm install, account or API key. You can also use a launcher.

| Platform | Double-click | New chat / Search | Desktop options |
| --- | --- | --- | --- |
| [Windows 11](docs/WINDOWS.md) | `start.cmd` | `Alt+N` / `Alt+K` | Browser preview |
| [macOS 14+](desktop/README.md) | `start.command` | `⌘N` / `⌘K` | Browser or optional native app |

1. Click **⋯** at the bottom of the sidebar. Choose **Language** to switch languages, or **View demo** to explore sample tasks and schedules. The demo never sends work.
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

1. Start with [text-only deployment](docs/SELF_HOST.md#preview-the-deployment). Protect `/admin` with Cloudflare Access for your exact email. Add R2 later if you need files.
2. Sign in and open **Computers → Add computer**. Choose a platform, give the computer a name and select **Add and pair**. Follow the [pairing guide](docs/PAIRING.md) and compare the two codes before approving.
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
