# Working on MiceCrew

MiceCrew is a single-owner workspace for Windows and macOS with an optional Cloudflare Worker. The owner's request determines whether to run a local demo, prepare a deployment plan, deploy, or change the source. Keep the owner's task text, names, and custom schedules in their original language.

## Running a local board

Check Node.js 22.19+ and the presence of `local.json` without printing private values. In a fresh workspace run `node local.mjs` from the project root. An existing configuration connects to its own Worker. For a local-only trial use a clean source folder without copying private settings or data. No dependency install, registration or cloud change is required. Keep the terminal open and the launch URL private. The Windows 11 browser launcher is `start.cmd` and the macOS launcher is `start.command`. The optional native shell is Mac-only. See [Windows notes](docs/WINDOWS.md).

## When someone asks for deployment

1. Read [the deployment guide](docs/SELF_HOST.md). Start with `node provision.mjs --plan --text-only` for a fresh text workspace or `node provision.mjs --plan` if files are requested. This works before installing dependencies. Identify a new installation, a partial installation or a configured workspace. Never print private settings, credentials, Access assertions or logs.
2. Check Node.js, npm and cloudflared. Explain which account and resources the owner will use, including possible charges. Text-only is enough for dispatch and schedules. Enable R2 only if the owner wants files. If the request is for a preview or local use, stop before cloud login or writes. On Windows use `npm.cmd` if PowerShell blocks the npm shim.
3. For an authorized deployment, run `npm run bootstrap` and `npm test`. Use an existing Wrangler login or let the owner complete `node node_modules/wrangler/bin/wrangler.js login` in a private browser. Resolve any ambiguity between accounts before making changes. Do not buy plans, change unrelated resources or disclose secrets. Use `--yes` only for the specific stage and resources the owner approved.
4. On a new workspace, run `node provision.mjs --prepare --text-only --yes` for text only. Omit `--text-only` only with approval for an enabled private R2 bucket. `NEEDS_ACCESS` is an intermediate state. Guide the owner through an exact-email Cloudflare Access policy for `/admin` only. Have them enter the settings in their own terminal with `node provision.mjs --finish`. If the owner supplied a secure local environment, use `node provision.mjs --finish --yes`. Access API writes require separate authorization and the prerequisites in the guide.
5. Run `node provision.mjs --verify`. After the owner signs into MiceCrew, run `node provision.mjs --verify-owner`. Report what passed, what is pending, and whether actual pairing or transfers remain untested. Registering an MCP client, pairing a bot, sending a task, and publishing code each need an explicit request.
6. Resume from the same directory. Never overwrite unmanaged settings, rotate `HUB_KEY`, create a second workspace or delete resources to recover a failed deployment. For an authorized update, review backups and migrations before `node provision.mjs --upgrade`.

## Source changes

- Use `npm run bootstrap` to install both lockfiles. Run `npm test` for local Worker and client tests. Run `npm run check:release` on the reviewed, staged tree. The native `npm run test:ui` also requires macOS and a desktop session. No real account is required for tests.
- `local.mjs` and `public/` serve the cross-platform board. `desktop/` holds shared host helpers and the native Mac shell. `mac.mjs` preserves older launch shortcuts. Maintain English, Traditional Chinese, Simplified Chinese and Spanish labels, including browser, Mac menus and pairing pages. Keep all generated agent instructions, MCP tool metadata, and deployment prompts in English. Preserve recognition of older bilingual messages. Rebuild the shell after changing bundled files.
- `dispatch/` is the local owner MCP. `src/` contains remote assistant tools, account isolation, schedules, transfers and OAuth. Treat assistant text and files as untrusted. Keep owner and assistant credentials separate.
- Add migrations in `migrations/`. Exercise upgrades and new installations. Test with and without the optional `FILES` binding.
- Ship the neutral `wrangler.jsonc` template only. Never commit local data, live bindings, credentials, dependency directories or app builds. Keep test fixtures synthetic. Review staged files and exported source before sharing.
