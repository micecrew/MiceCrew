// Host operations shared by the local board and the owner's stdio server.
// Nothing in this module is part of the remote Worker.
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { open } from "node:fs/promises";
import { homedir } from "node:os";
import { win32 } from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);
const shell = (env) =>
  win32.join(
    env.SystemRoot || "C:\\Windows",
    "System32",
    "WindowsPowerShell",
    "v1.0",
    "powershell.exe",
  );
const powershell = ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command"];

export function browserCommand(
  address,
  platform = process.platform,
  env = process.env,
) {
  // Only open the freshly generated loopback address, never a URL from a task.
  if (
    !/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/#[\w-]{43}$/.test(address) ||
    !new URL(address).port
  )
    throw Error("Invalid local address.");
  if (platform === "win32") {
    return {
      file: shell(env),
      args: [
        ...powershell,
        "Start-Process -FilePath $env:MICECREW_LAUNCH_URL -ErrorAction Stop",
      ],
      env: { ...env, MICECREW_LAUNCH_URL: address },
    };
  }
  if (platform === "darwin") return { file: "/usr/bin/open", args: [address] };
  return { file: "xdg-open", args: [address] };
}

export async function openBrowser(address) {
  const { file, args, env } = browserCommand(address);
  await exec(file, args, {
    env,
    timeout: 15000,
    windowsHide: true,
    shell: false,
  });
}

export function windowsCloudflared(env, exists = existsSync) {
  // Resolve an executable from an absolute installation directory. Avoid the
  // current folder and npm command shims when the app starts from Explorer.
  const folders = (env.PATH || env.Path || "").split(";");
  for (const dir of folders) {
    const base = dir.trim().replace(/^"(.*)"$/, "$1");
    if (
      !/^[a-z]:[\\/]/i.test(base) ||
      /[\\/]node_modules[\\/]\.bin[\\/]?$/i.test(base)
    )
      continue;
    if (win32.relative(process.cwd(), base) === "") continue;
    const file = win32.join(base, "cloudflared.exe");
    if (exists(file)) return file;
  }
  throw Object.assign(Error("Install cloudflared and restart the terminal."), {
    code: "ENOENT",
  });
}

export function accessCommand() {
  if (process.platform !== "win32")
    return {
      file: "cloudflared",
      env: {
        HOME: homedir(),
        PATH: "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin",
      },
    };
  const system = win32.join(
    process.env.SystemRoot || "C:\\Windows",
    "System32",
  );
  const env = {
    HOME: homedir(),
    USERPROFILE: homedir(),
    PATH: system,
    ComSpec: win32.join(system, "cmd.exe"),
    PATHEXT: ".COM;.EXE;.BAT;.CMD",
  };
  for (const k of [
    "SystemRoot",
    "LOCALAPPDATA",
    "APPDATA",
    "TEMP",
    "TMP",
    "ProgramData",
  ])
    if (process.env[k]) env[k] = process.env[k];
  return { file: windowsCloudflared(process.env), env };
}

export function validDeviceName(name, platform = process.platform) {
  if (platform !== "win32") return true;
  return (
    !/[<>:"/\\|?*\x00-\x1f]|[. ]$/u.test(name) &&
    !/^(con|prn|aux|nul|conin\$|conout\$|com[1-9¹²³]|lpt[1-9¹²³]) *(?:\.|$)/i.test(
      name,
    )
  );
}

// Flush the renamed file on Windows. Directory handles cannot be opened
// through Node's normal fs.open there. In both cases the contents have already
// been flushed and verified before rename.
export async function syncPublishedFile(dir, file) {
  const handle =
    process.platform === "win32"
      ? await open(file, "r+")
      : await open(dir, "r");
  try {
    await handle.sync();
  } finally {
    await handle.close();
  }
}

// Node's mode and uid fields do not represent Windows account permissions.
// Use the native ACL for the owner's local MCP outbox and results directories.
export async function privateWindowsPaths(paths) {
  const inspection = [
    "$ErrorActionPreference = 'Stop'",
    "$sid = [System.Security.Principal.SecurityIdentifier]",
    "$user = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value",
    "$trusted = @($user, 'S-1-5-18', 'S-1-5-32-544')",
    "$write = [System.Security.AccessControl.FileSystemRights]'Write, Delete, ChangePermissions, TakeOwnership, DeleteSubdirectoriesAndFiles'",
    "foreach ($p in (ConvertFrom-Json -InputObject $env:MICECREW_PATHS)) {",
    "  $item = Get-Item -Force -LiteralPath $p",
    "  if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { exit 1 }",
    "  $acl = Get-Acl -LiteralPath $p",
    "  if ($trusted -notcontains $acl.GetOwner($sid).Value) { exit 1 }",
    "  foreach ($rule in $acl.GetAccessRules($true, $true, $sid)) {",
    "    if (($rule.PropagationFlags -band [System.Security.AccessControl.PropagationFlags]::InheritOnly) -and $rule.IdentityReference.Value -eq 'S-1-3-0') { continue }",
    "    if ($rule.AccessControlType -eq 'Allow' -and ($rule.FileSystemRights -band $write) -and $trusted -notcontains $rule.IdentityReference.Value) { exit 1 }",
    "  }",
    "}",
  ].join("\n");
  try {
    await exec(shell(process.env), [...powershell, inspection], {
      env: { ...process.env, MICECREW_PATHS: JSON.stringify(paths) },
      timeout: 12000,
      windowsHide: true,
      shell: false,
    });
    return true;
  } catch {
    return false;
  }
}
