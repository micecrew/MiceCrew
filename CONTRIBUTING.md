# Contributing to MiceCrew

Start with a narrow change that helps someone manage more than one assistant. For new integrations, describe the account requirements and how a user can test pickup without granting extra permissions.

1. Use Node.js 22.19 or newer. From the project root run `npm run bootstrap`, then `npm test`. This installs both lockfiles and uses a local Worker bundle, temporary databases and synthetic identities.
2. Keep tests independent of Cloudflare logins and real bots. Cover a clean workspace and an upgrade. Exercise both text-only and file mode when a change affects transfers, scheduling or task payloads.
3. For UI work, update all four languages. Base labels and schedule text live in `public/locale.js` and `public/schedules.js`. Match their keys and placeholders in `public/zh-Hans.js` and `public/es.js`. Keep generated instructions for assistants in English. Exercise the [Windows browser checklist](docs/WINDOWS.md#windows-preview-checklist) and run `npm run test:ui` on a Mac with Xcode tools. Use the demo for screenshots. To include the full file size boundary, set `MICECREW_FULL_SIZE_TEST` to `1` before running `npm test`. On Windows you can use `npm.cmd`.
4. Stage only reviewed source changes. Run `git diff --cached --check` and `npm run check:release`. The release check examines tracked content for common mistakes. It does not inspect all Git history or replace manual review.
5. Include the problem, approach and tests in a pull request. State what still needs a live account. Use the [security process](SECURITY.md) for private reports.

Use original assets or include appropriate notices and permissions. Submit only work you can distribute under the project's [MIT license](LICENSE). Do not include private deployment details or production samples.
