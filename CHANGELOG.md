# Changes

## 0.20.5 · Unreleased

- Choose **Add computer** to name, register and pair a computer in one window. Resume unfinished setup or reconnect expired accounts from the same list.
- Copy the MCP URL and, for Muse, the client ID from the [pairing guide](docs/PAIRING.md). Manage each account’s access, sync and notifications separately.
- Update the Worker as well as the local board to allow three minutes for the assistant to finish sign-in after the redirect. The pairing window remains ten minutes and the code comparison remains five minutes. No database migration is needed.

- Open **⋯ → Language** in the sidebar to switch between all four languages. Arrow keys move focus and Escape closes one menu at a time.
- Start with the first supported language in the system or browser preferences. A saved choice takes priority. The Mac app, browser workspace and pairing pages use consistent Chinese script and region rules.
- Refresh Simplified Chinese labels, the opening animation and schedule reports. Generated assistant instructions stay in English.
- Update the four README screenshots and the Windows and Mac instructions for the new menu.
- Use one English [deployment guide](docs/SELF_HOST.md) for manual and AI-assisted setup. Document [attachment limits and transfers](ATTACHMENTS.md) in English.

## 0.20.2 · Workspace update

- Start a new chat from the sidebar, collapse task groups and browse recent runs by schedule. Search across loaded tasks, computers, file names, schedules and history.
- Send consecutive messages on direct assignments, including before pickup. Follow up on completed work in the original thread. The Worker exposes pending replies in order and retains the latest reply for older clients.
- Allow, retry or decline pairing from the computer directory. See when authorization completes and set up optional Grok webhook notifications.
- Choose timed dispatch, a setup request to the assistant’s app, or tracking of an existing schedule.
- Add the new icon and skippable Solo OFF animation on Mac and in the browser. Honor reduced motion and keep English, Traditional Chinese, Simplified Chinese and Spanish labels. Windows remains a browser preview.
- Update the local board and Worker together to use the new conversation and pairing features. The existing four database migrations are unchanged.

## 0.14.0 · Initial source snapshot

- Open the local board in a browser on Windows 11 (preview) and macOS with `node local.mjs`. Use `start.cmd` on Windows or `start.command` on Mac. The native Mac app remains optional.
- Add Windows keyboard shortcuts, file name and permission checks, and a Windows CI job.
- Package the local workspace, local owner MCP, Worker, all four D1 migrations, scheduled dispatch and optional file transfers together as MiceCrew.
- Support guided deployment with a local preview, explicit stages and in-place upgrades.
- Use English for agent instructions and MCP tools in all interface languages.
- Start with text only, then add private R2 storage to the same workspace. Verify an owner session and schema without reading tasks.
- Include English, Traditional Chinese, Simplified Chinese and Spanish interfaces and READMEs. Switch languages from the sidebar without changing tasks or English agent instructions. Add localized Mac menus, pairing pages, demo screenshots and translation tests.

This source release expects a new installation. It does not import older private deployments or migrate pre-existing client registrations.
