# Changes

## 0.14.0 · Unreleased

- Open the local board in a browser on Windows 11 (preview) and macOS with `node local.mjs`. Use `start.cmd` on Windows or `start.command` on Mac. The native Mac app remains optional.
- Add Windows keyboard shortcuts, file name and permission checks, and a Windows CI job.
- Package the local workspace, local owner MCP, Worker, all four D1 migrations, scheduled dispatch and optional file transfers together as MiceCrew.
- Guide deployment through Codex with a local preview, explicit stages and in-place upgrades.
- Use English for agent instructions and MCP tools in both interface languages.
- Start with text only, then add private R2 storage to the same workspace. Verify an owner session and schema without reading tasks.
- Include English, Traditional Chinese, Simplified Chinese and Spanish interfaces and READMEs. Switch languages from the sidebar without changing tasks or English agent instructions. Add localized Mac menus, pairing pages, demo screenshots and translation tests.

This source release expects a new installation. It does not import older private deployments or migrate pre-existing client registrations.
