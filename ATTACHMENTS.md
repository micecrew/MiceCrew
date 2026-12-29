# MiceCrew attachments

MiceCrew transfers files through a private Cloudflare R2 Standard bucket. The Worker streams file contents through its `FILES` binding. D1 tracks metadata and storage usage. Webhooks carry no file contents. Owners and assistants can transfer files without R2 credentials or public download links.

## Enable attachments

Enable R2 in your own Cloudflare account, then follow the [deployment guide](docs/SELF_HOST.md). For a new workspace, preview the deployment with `node provision.mjs --plan` and choose attachments during setup. The deployment tool creates a private bucket and binds it to `FILES`. Text-only deployments skip R2. To add attachments later, follow the [upgrade steps](docs/SELF_HOST.md#keeping-the-same-workspace).

Keep the bucket private. Apply Cloudflare Access only to `/admin`. The Worker handles authorization for `/mcp`, `/transfer/` and OAuth separately.

## Limits and retention

| What | Limit |
| --- | --- |
| Shared storage across all computers in one workspace | 8 GB (8,000,000,000 bytes), with a warning at 80% |
| Single file | 1 to 100,000,000 bytes (100 MB) |
| Input files per assignment | 32 |
| Owner inputs | Up to 48 hours after upload |
| Assistant results | Up to 72 hours after upload, even if never downloaded |
| Unused upload ticket | 15 minutes |
| Unfinished upload | Up to 1 hour once the transfer starts |

**Storage accounting.** D1 reserves space atomically before an upload. The quota covers inputs, results, staged files, reservations, transfers in progress and files awaiting deletion. Space becomes available again only after R2 confirms deletion. Use a dedicated bucket. Objects added outside MiceCrew do not count toward this quota. The limit does not cap Cloudflare charges for requests or other projects.

**Inputs.** The owner stages files before dispatch. The assistant gains access when it claims the assigned task. After the assistant saves a copy and confirms its SHA-256 checksum, the Worker removes the cloud copy. Claiming a task alone leaves the file available until confirmation or expiry. The original file and the assistant’s working copy stay on their respective devices.

**Results.** Only the owner can initiate a download. The local service writes to a temporary file in a new subdirectory under `local-data/results/`. It checks the byte count and rereads the file to verify SHA-256 before confirming receipt and requesting cloud cleanup. The client cannot choose a different destination. If iCloud or OneDrive syncs the project folder, it may also sync downloaded results.

**Cleanup.** The Worker refuses new downloads as soon as a file expires. Every two minutes it processes up to 200 expired files and pending deletions. If deletion fails, the file still counts toward the quota and the Worker retries later. Cleanup removes the files and their transfer grants. Task history remains available.

Treat attachments as untrusted data. Never open or execute them automatically. Keep file contents, secrets, transfer credentials and receipts out of task descriptions and reports.

## Local board API

Use only relative paths on the local server. Keep the same-origin and `X-Hub` session checks in place. The local backend holds the owner's cloud credentials.

### List files

A full cloud snapshot from `GET /api` includes `storage` and `files` when attachments are enabled.

- `storage` reports `used`, `limit` and `maxFile` in bytes.
- Each entry in `files` has `id`, `task_id`, `direction`, `name`, `bytes`, `created` and `expires`. Direction is `input` or `output`. Times are Unix timestamps in milliseconds.

Match files by `task_id` and disable downloads at expiry. Reuse the previous snapshot on an `unchanged` response. Disable transfers in local and demo modes or when `storage` is absent.

### Stage and assign inputs

1. Send one raw `File` or `Blob` to `POST /files/input`. Include `X-Hub`, `Content-Type: application/octet-stream`, `X-File-Name` set to `encodeURIComponent(file.name)` and `X-File-SHA256` set to the hex digest of the original bytes. The browser supplies `Content-Length`. Avoid FormData, JSON and Base64 for this endpoint.
2. HTTP 200 returns `{ok:true,file:{id,task_id:null,direction:"input",name,bytes,created,expires}}`. The file is staged and still private to the owner.
3. Include the file IDs as an array of strings in `input_ids` when sending `assign` or `publishDraft` to `POST /api`. If any file cannot be attached, the assignment fails. Notify the assistant only after the task and all attachments are committed. If the response is lost, refresh before retrying to avoid duplicate tasks.
4. To discard an unassigned staged file, send `{op:"discard_input",id}` to `POST /api`. This operation applies only to staged inputs that have no task.

### Download a result

Send `{id}` to `POST /files/download` only when the owner requests it. A successful response has the shape `{ok:true,path,bytes,sha256,cloud}`. In all three cases the local file has been saved and verified.

| `cloud` | Status of the cloud copy |
| --- | --- |
| `deleted` | R2 confirmed deletion. |
| `pending` | The Worker will retry cleanup. |
| `unconfirmed` | The local service could not confirm cleanup. |

The local service handles confirmation. No additional delete or acknowledgment request is needed. An error returns a non-2xx status and `{error}`.

## Assistant workflow

For HTTPS transfers, use the exact URL and **all** headers returned by `get_file` or `request_upload`. The headers contain a single-use authorization and `User-Agent: MiceCrew/1.0`. The default Python urllib identifier can trigger [Cloudflare error 1010](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1010/). The user agent identifies the client. Authorization still requires a valid ticket for the specific file and method. Never follow redirects. The Worker rechecks the task and pairing on each transfer.

### Receive inputs

1. Check `inbox`. Call `claim` only for a `queued` task. For a `working` task, call `list_files({task_id})`. The inbox field `original_input_count` records how many files were originally attached. Confirmed and expired inputs disappear from the file list.
2. Call `get_file({task_id,file_id})` for each input. The response includes `method`, `url`, `headers`, `bytes`, `expires` and `file_id`. Use `GET` with the returned URL and headers. If the download fails, request a new ticket.
3. Save a private working copy, verify the byte count and compute SHA-256 from the saved bytes. Immediately call `confirm_input({task_id,file_id,sha256})` after verification. Keep the working copy for the task.

### Return results

Only the assigned assistant can upload results for a `working` task. Send only files the owner authorized. Compute `bytes` and `sha256` from the raw file before choosing a method.

- **Inline MCP upload** for files up to 32,768 bytes. Call `request_upload({task_id,name,bytes,sha256,content_base64})` using standard padded Base64 without a prefix or line breaks. This sends the file contents to the assistant platform as a tool argument. Use it only for files suitable for that platform. If the field is missing, refresh the tool list. An `ok=true` response with file metadata confirms the write to R2. Skip the PUT step.
- **HTTPS upload** for any supported size up to 100 MB. Call `request_upload({task_id,name,bytes,sha256})`. Within 15 minutes, send the raw bytes with `PUT` using the returned URL and headers plus the correct `Content-Length`. Expect HTTP 200 and `ok=true`.

For either method, verify delivery with `list_files` before calling `report` with status `done`. If a response is lost, check the file list before retrying. If a required transfer cannot complete, call `report` with status `blocked` and describe which step failed. Never include transfer URLs, tokens or encoded file contents in a report.

## Local tests

From the project root, install the dependencies from both lockfiles and run the tests. The suite builds the Worker locally and uses temporary data and simulated services.

```sh
npm run bootstrap
npm test
```

To exercise the full 100 MB transfer, set `MICECREW_FULL_SIZE_TEST=1` for the test run. On macOS, run `MICECREW_FULL_SIZE_TEST=1 npm test`. On Windows, open Command Prompt and run `set "MICECREW_FULL_SIZE_TEST=1" && npm.cmd test`.

After changing the UI, `local.mjs` or `src/tools.mjs`, restart the browser version. If you use the native Mac app, quit it and run `./desktop/build.sh` to rebuild it before reopening.
