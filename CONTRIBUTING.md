# Contributing to MiceCrew

Start with a narrow change that helps someone manage more than one assistant. For new integrations, describe the account requirements and how a user can test pickup without granting extra permissions.

1. Use Node.js 22.19 or newer. From the project root run `npm run bootstrap`, then `npm test`. This installs both lockfiles and uses a local Worker bundle, temporary databases and synthetic identities.
2. Keep tests independent of Cloudflare logins and real bots. Cover a clean workspace and an upgrade. Exercise both text-only and file mode when a change affects transfers, scheduling or task payloads.
3. For UI work, update all four languages. Base labels and schedule text live in `public/locale.js` and `public/schedules.js`. Match their keys and placeholders in `public/zh-Hans.js` and `public/es.js`. Keep generated instructions for assistants in English. Exercise the [Windows browser checklist](docs/WINDOWS.md#windows-preview-checklist) and run `npm run test:ui` on a Mac with Xcode tools. Use the demo for screenshots. To include the full file size boundary, set `MICECREW_FULL_SIZE_TEST` to `1` before running `npm test`. On Windows you can use `npm.cmd`.
4. Stage only reviewed source changes. Run `git diff --cached --check` and `npm run check:release`. The release check examines tracked content for common mistakes. It does not inspect all Git history or replace manual review.
5. Include the problem, approach and tests in a pull request. State what still needs a live account. Use the [security process](SECURITY.md) for private reports.

Use original assets or include appropriate notices and permissions. Submit only work you can distribute under the project's [MIT license](LICENSE). Do not include private deployment details or production samples.

## Maintainers and Dependabot

Automatic merging is off by default and stays off in private repositories and forks.
In the public `micecrew/MiceCrew` repository, the [merge workflow](.github/workflows/dependabot-patches.yml) can squash a single Dependabot commit that updates **one** development-only type package, `@types/yargs-parser` or `undici-types`. Only a stable patch increase within the same major and minor version qualifies. The [policy](.github/scripts/dependabot-patch.mjs) allows only its version, npm tarball URL and integrity hash to change in the root `package-lock.json`.

Review everything else manually, including deployments, Worker tooling, authentication, MCP dependencies, grouped updates and changes to manifests. The workflow does not schedule new dependency updates.

### Enabling the policy after publication

1. Land the workflows on `main`. Allow squash merging and confirm that `Local checks` passes on a pull request on both Ubuntu and Windows.
2. In **Settings → Rules → Rulesets → New ruleset → Import a ruleset**, import [main.json](.github/rulesets/main.json). Confirm **Active**, no bypass actors and both required checks from GitHub Actions with branches required to be up to date. This rule applies to **all changes to main**, including direct pushes. Use pull requests for future changes.
3. In **Settings → Secrets and variables → Actions → Variables**, create the repository variable `MICECREW_PATCH_AUTOMERGE` with the value `enabled`. GitHub's separate **Allow auto-merge** setting can stay off. Delete the variable to stop new automatic merges and cancel any in-flight merge job.

The write-enabled job runs only trusted code from the default branch. It reads the proposed lockfile as data and checks both successful jobs and their test steps from the same run attempt. It submits a single merge request tied to the tested commit. A changed base, missing check or partial rerun requires fresh checks or manual review. Run `node --test test/dependabot.test.mjs` to test this policy offline.
