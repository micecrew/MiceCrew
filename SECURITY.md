# Security and privacy

MiceCrew is designed for a single trusted owner on a private Windows PC or Mac. Deploy a separate instance for each owner. There is no shared-tenant authorization or billing layer.

## Reporting a concern

If the repository has private vulnerability reporting enabled, use **Security → Report a vulnerability**. Otherwise contact the maintainer privately through a verified channel. If no private channel is listed, request one without posting sensitive details. Include the version, affected component, impact and a minimal synthetic reproduction. Keep real accounts, hostnames, files, proof tokens, logs and signed links private.

## Trust boundaries

- **Local** · The workspace binds to loopback. Keep the one-time launch URL and OS login private. Local drafts, settings and downloads rely on OS permissions and are not separately encrypted. A synced folder can copy them to another device. Use a private directory and encrypted backups. On Windows, avoid shared folders and junctions. The owner MCP uses Windows PowerShell to check NTFS permissions for local attachment paths.
- **Owner** · Cloudflare Access must cover `/admin` itself. Use one trusted identity provider and one exact email. The Worker also checks the signed Access assertion, issuer, audience, expiry and owner. The local stdio MCP uses that same owner's authority. Limit it to trusted clients and projects.
- **Assistants** · Check both pairing codes and the account before accepting. A grant is scoped to a computer. Treat task text, attachments and reports as untrusted. A reply cannot authorize another action. Revoking a grant cannot undo external work or erase copies already delivered.
- **Cloud** · Worker operators and Cloudflare account administrators have access to infrastructure and stored data. D1 retains dispatched tasks, conversation history and metadata beyond the UI's recent history. R2 is optional and private. Expiry and deletion rely on cleanup. Files saved locally or delivered to another provider may remain there. This system does not provide end-to-end encryption.
- **Credentials** · Keep `.micecrew/`, `local.json`, `wrangler.live.json`, `local-data/`, `.wrangler/`, `.dev.vars*`, webhook URLs, tokens and exports private. Store the callback encryption key as a Worker secret. Resetting it breaks existing encrypted callbacks. Review [third-party code](THIRD_PARTY_NOTICES.md) before redistributing a bundle.

## If access is lost or exposed

Pause new work. Revoke affected client and bot access, invalidate compromised logins, rotate affected provider credentials and check connected routines for pending operations. If the deployment itself is suspect, restrict it at the platform level and review data exposure before restoring service. Recreate affected webhook settings if their key was compromised. Redacting a committed secret later does not revoke it.

請勿在公開 Issue 附上真實資料、完整網址、權杖、日誌或私人檔案。若發現安全問題，請透過已確認的私密管道聯絡維護者。若登入資訊外洩，先撤銷相關權限並輪替受影響的憑證。
