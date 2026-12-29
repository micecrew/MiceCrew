# Self-host MiceCrew

[Project overview](../README.md) · [Attachments](../ATTACHMENTS.md) · [Pairing](PAIRING.md) · [Security](../SECURITY.md)

Use this guide yourself or give it to an AI assistant that can read the project and run commands on your computer. For guided setup, ask it to follow [AGENTS.md](../AGENTS.md), preview the deployment and wait for your approval before changing anything in Cloudflare. You handle sign-in and approve pairing yourself.

Run commands from the folder containing `local.mjs`. If setup stopped partway through, return to the same folder and check the existing installation before resuming.

## Before you start

One workspace has one owner. For a new installation, use a fresh folder and a Cloudflare account you control. The deployment helper targets a personal [workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) endpoint. It does not set up custom domains, team accounts, a model runtime, or a public hosting service.

- **Local tools** · Install Node.js 22.19+ with npm. Check [Wrangler system requirements](https://developers.cloudflare.com/workers/wrangler/install-and-update/) and use a private, writable project folder.
- **Windows 11** · Follow the [Windows guide](WINDOWS.md). Install [cloudflared](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/) as `cloudflared.exe` in a trusted directory on PATH. Reopen the terminal and verify `where.exe cloudflared`. Use `npm.cmd` in place of `npm` if PowerShell blocks scripts.
- **macOS 14+** · Install [cloudflared](https://developers.cloudflare.com/cloudflare-one/tutorials/cli/) with `brew install cloudflared` in a standard Homebrew location. Xcode Command Line Tools are optional for the native app.
- **Cloudflare** · Enable workers.dev, D1 and Zero Trust with a trusted login method. Make sure you can deploy Workers, set secrets and create a self-hosted Access application. To send or receive files, first enable R2 in your own account. Text-only works without it.
- **Cost** · Review [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [D1](https://developers.cloudflare.com/d1/platform/pricing/) and [R2](https://developers.cloudflare.com/r2/pricing/) usage. Schedules and cleanup run in the cloud. A new deployment can incur charges even while your computer is off. The deployment helper does not buy a plan.

## Preview the deployment

Start with text dispatch and schedules. This preview runs locally without installing dependencies, signing in or changing cloud resources.

```sh
node provision.mjs --plan --text-only
```

For a new workspace with [attachments](../ATTACHMENTS.md), use `node provision.mjs --plan` to include a private R2 bucket in the preview. To add files to an existing workspace, follow the [upgrade instructions](#keeping-the-same-workspace). Running `node provision.mjs` alone displays help.

## Deploy and verify

1. Review the preview, target account and possible costs. Run `npm run bootstrap` and `npm test`. Complete `node node_modules/wrangler/bin/wrangler.js login` privately if needed.
2. After approving the resources, prepare a text workspace with `node provision.mjs --prepare --text-only`. Omit `--text-only` to be prompted about attachments. Check the account suffix and type `DEPLOY` to confirm. The helper creates a D1 database, optionally creates a private R2 bucket, applies [migrations](https://developers.cloudflare.com/workers/wrangler/commands/d1/) and deploys a Worker with a two-minute cron. The Worker denies requests until configured. At `NEEDS_ACCESS`, keep the printed hostname private and continue below.
3. In Zero Trust → Access → Applications, add a [Self-hosted application](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/) with the printed Worker hostname and **path `admin`**. Match `/admin` itself. Avoid `admin/*` or a site-wide application. [Path matching](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/) matters because OAuth, `/mcp`, discovery and `/transfer/` need their own authentication flows.
4. Select a trusted identity provider and a single **Allow → Include → Emails** policy limited to your exact email. Check for overlapping applications or policies. Avoid domain-wide access, Everyone and Bypass. Save the application. Run `node provision.mjs --finish` in your own terminal, confirm the target, then enter your email, the Zero Trust team URL like `https://your-team.cloudflareaccess.com` and the application's **Application Audience (AUD) Tag**. Use the application audience, not an account or team ID.
5. Setup checks the Access redirect, sets [Worker secrets](https://developers.cloudflare.com/workers/wrangler/commands/workers/) using standard input and checks MCP discovery. It creates `local.json` only after these initial checks. Restart the workspace with `node local.mjs`, the launcher for your platform or your native Mac build. Choose **Sign in to cloud** and complete the browser flow.
6. Run both checks below. The first checks anonymous routing. The second uses your cached owner session, checks the D1 schema and whether the expected R2 binding exists. It retrieves no tasks and does not test file I/O. [Pair one assistant](PAIRING.md), check a text task, then test a harmless file round trip if enabled. Test unattended pickup independently.

```sh
node provision.mjs --verify
node provision.mjs --verify-owner
```

After verification, you can optionally [connect a trusted local MCP client](../dispatch/README.md) to manage the workspace. Deployment itself requires no MCP client registration.

## Automating setup

To automate the steps above, first complete the local preview, tests and login. Use `--yes` only after the owner has approved that stage, its resources and any potential charges. For multiple accounts, specify `MICECREW_ACCOUNT_ID` locally. An existing installation is bound to its account.

```sh
node provision.mjs --prepare --yes --text-only
# Wait for NEEDS_ACCESS. Create the exact /admin policy described above.
node provision.mjs --finish
```

Omit `--text-only` on the first command for R2. The second command asks for confirmation and Access details in your terminal. For unattended completion, supply the following values through a trusted local environment and use `node provision.mjs --finish --yes`. The deployment helper reads process environment variables. Keep secrets out of files, command arguments, chat and screenshots.

| Variable | Purpose |
| --- | --- |
| `MICECREW_OWNER_EMAIL` | Exact email allowed by the policy |
| `MICECREW_ACCESS_ISSUER` | Team URL including HTTPS, no path |
| `MICECREW_ACCESS_AUD` | Application audience for manual Access setup |
| `MICECREW_ACCOUNT_ID` | Optional explicit Cloudflare account |
| `MICECREW_IDP_ID` | Existing trusted identity provider ID for automatic Access |
| `MICECREW_ACCESS_TOKEN` | Separate, short-lived, account-scoped API token for automatic Access only |

### Optional Access API step after preparation

Use this only if Wrangler is already authenticated, the account and Zero Trust login method exist, and the owner explicitly wants Access API writes. Supply the owner email, issuer, IDP ID and Access token locally. Scope the token to read and edit Access applications and policies on this account only. Keep it separate from Wrangler authentication. Review [application creation](https://developers.cloudflare.com/api/zero-trust/access/applications/methods/create/) and [policy inspection](https://developers.cloudflare.com/api/zero-trust/access/applications/policies/methods/list/).

```sh
node provision.mjs --finish --auto-access --yes
```

Use this only after `--prepare` returns `NEEDS_ACCESS`. This mode attempts to create an owner-only application on the exact path and checks the returned application and policy. It will not edit an existing application, global settings or identity provider. Unexpected responses, ambiguous results or missing permissions stop setup. Inspect Access before resuming manually with `--finish`. Revoke the temporary token and clear its environment variable after use. This route has offline API tests. Confirm it in your account before relying on it. Interactive owner login and assistant pairing remain separate.

## Keeping the same workspace

Keep `.micecrew/install.json`, `wrangler.live.json`, `local.json` and `local-data/` private and together. The first three are local installation records. They contain deployment identifiers, not a recoverable copy of `HUB_KEY`. Treat `.wrangler/` logs, CLI credentials, backups and downloads as sensitive. Do not commit a ZIP of your working folder.

- **Upgrade** · Close the app. Back up your local data, D1 and any R2 objects you need. Review migrations. Update only the source from a trusted release, preserve ignored files, run `npm run bootstrap` and `npm test`, then `node provision.mjs --upgrade`. To add R2 to text mode, explicitly use `node provision.mjs --upgrade --enable-files`. Rebuild the native app if you use it, restart and repeat both checks. Automatic removal of storage is unsupported.
- **Rollback** · Stop dispatch and pause external routines. Review schema compatibility before restoring a prior Worker version. Rolling back code does not undo migrations, restore objects or cancel already sent work. Recover data from verified backups separately. Do not regenerate `HUB_KEY` during an update. Existing encrypted webhook configuration depends on it.
- **Retire** · Pause schedules and external routines, disconnect bots and local MCP clients, and save needed results. If removing the deployment, identify its exact resources from the private manifest and confirm backups first. Remove only this deployment's Worker, Access app and dedicated storage in Cloudflare. Local folder deletion alone leaves cloud resources running.

## Recovery

| Symptom | What to do |
| --- | --- |
| Windows launcher or login fails | Check `node --version` and `where.exe cloudflared` in a new terminal. Follow the [Windows troubleshooting steps](WINDOWS.md#troubleshooting). |
| macOS launcher permission denied | Review the source, then restore executable bits with `chmod +x start.command desktop/build.sh`. Use Terminal if Finder blocks an unsigned launcher. |
| Unmanaged installation or resource mismatch | Stop. Use a fresh directory for a new deployment or restore matching private files from backup. Do not mix origins or edit IDs to bypass the check. |
| Setup locked | Check whether the recorded PID in `.micecrew/setup.lock` is still running. Only after confirming no deployment process is active, move the stale lock aside locally and retry. |
| Worker address missing or D1/R2 creation failed | Check workers.dev, account permissions, quotas and R2 activation. Inspect existing resources before retrying from the same directory. |
| NEEDS_ACCESS or redirect check fails | Confirm the exact hostname, `admin` path, trusted login method and issuer. Wait for propagation. Resume with `--finish`. |
| Anonymous checks pass, owner login fails | Check Allow email and AUD, reauthenticate and run `--verify-owner`. To correct metadata on a configured workspace, first fix Access, then use `--repair-access`. It preserves the encryption key and existing bot grants. |
| Files upgrade interrupted | Rerun `node provision.mjs --upgrade --enable-files` from the same folder. Verify the binding and perform a small transfer afterwards. |
| Queued indefinitely | Check the paired account and ask it to read its inbox. Check subscriptions or scheduled polling in the original app. |

The deployment helper never deletes cloud resources on failure. Check partial resources and possible usage even if setup was interrupted.
