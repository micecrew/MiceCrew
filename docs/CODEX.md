# Deploy with Codex

Open the unpacked **MiceCrew** folder in Codex. Describe what you want in your own words or use this example.

> Help me deploy MiceCrew to my Cloudflare account. Start with a local check and show me the plan before making any cloud changes.

Codex can read [AGENTS.md](../AGENTS.md) and the [deployment guide](SELF_HOST.md) from the project. You do not need a MiceCrew account, an MCP registration or a long prompt.

Start from the folder that contains `local.mjs`. For a preview in a fresh copy, ask “Open MiceCrew in local mode. Do not log in to Cloudflare or deploy anything.” This works on [Windows 11](WINDOWS.md) and macOS with Node.js 22.19 or newer.

## What happens next

1. Review the local checks, the target account and potential costs. Text-only uses a Worker, D1 and a two-minute cron. Ask for attachments if you want to enable a private R2 bucket.
2. Confirm the changes you want. Complete Cloudflare login privately in your browser. Follow the instructions to protect only `/admin` with your exact email. Keep credentials, verification codes and tokens out of chat.
3. Reopen MiceCrew, sign in and ask Codex to verify your workspace. [Pair an assistant](PAIRING.md) yourself and test a harmless task.

If deployment stops, reopen the same folder and ask Codex to check the existing installation before resuming it.

## Optional owner tools

To let a trusted AI client manage tasks after deployment, see [local MCP configuration](../dispatch/README.md). The following command prints a proposed Codex registration command with your local path and workspace hostname. Review it privately before deciding whether to register the tools.

```sh
npm run --silent mcp:config -- --codex
```

On Windows, use `npm.cmd` if necessary and review the proposed command in PowerShell. After registration, start a new chat and ask “Use micecrew_local to list my computers. Do not send a task.” Remote assistants use their own `/mcp` pairing.
