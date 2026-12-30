<h1 align="center"><img src="public/icon.png" alt="" width="38" height="38" align="middle"> MiceCrew</h1>

<p align="center">
  <strong>给多个 AI 助手分配任务，在一个地方查看回复。</strong><br>
  指定接单的账号，查看谁在等你回复，任务完成后还能在原对话中继续追问。
</p>

<p align="center">
  <strong><a href="https://micecrew.com/">官网</a></strong> ·
  <a href="https://micecrew.com/#board">互动演示</a> ·
  <strong><a href="#部署说明">部署说明</a></strong> ·
  <a href="#快速开始">先在本地试用</a> ·
  <a href="#连接第一个助手">配对助手</a>
</p>

<p align="center"><a href="README.md">English</a> · <a href="README.zh-Hant.md">繁體中文</a> · <strong>简体中文</strong> · <a href="README.es.md">Español</a></p>

<a name="demo"></a>
<p align="center">
  <strong>四款应用，一个看板。</strong> · 38 秒 · 开启声音收听英文旁白 · <a href="docs/DEMO.md#trailer">英文文字稿</a> · <a href="docs/DEMO.md#walkthrough">54 秒完整版</a>
</p>

https://github.com/user-attachments/assets/8ffb6663-6fee-4c25-b173-cb467c5fece7

请 Muse 查找 Instagram Reels，让 Grok 整理 X 上的常见问题。把大家问得最多的问题交给 Duet 写成 15 秒的脚本，再设置定时任务，让 Dot 每周一早上提交报告。四个助手的成果都能在同一个看板上查看。 *视频中的任务和结果均为模拟。*

<details>
<summary>查看四个助手账号的看板截图</summary>

![MiceCrew 工作概览显示四个助手账号，两项等我回复，一项正在测试登录，一项已完成。](docs/board-zh-Hans.png)

**同一个平台有两个账号？** 让一个整理访谈，另一个测试登录。打开“待我处理”，就能集中查看需要你决定的问题。*图中为模拟数据。*
</details>

## 部署说明

按照[英文部署指南](docs/SELF_HOST.md)，就能把 MiceCrew 部署到自己的 Cloudflare 账号。也可以把下面这段话发给能读取项目并在你电脑上运行命令的 AI 助手。

```text
Help me deploy https://github.com/micecrew/MiceCrew to Cloudflare.
Use the existing MiceCrew folder or clone the repo into a new one.
Follow AGENTS.md and docs/SELF_HOST.md. Run the local checks.
Preview a text-only setup unless I ask for attachments.
Explain possible costs and wait for my approval before cloud changes.
Help me pair one assistant and verify a MICE-OK reply.
```

需要[传送附件](ATTACHMENTS.md)时，请助手一并配置私有 R2 存储桶。也可以在部署后再启用。

接收任务的助手需要支持远程 MCP 和 OAuth。请亲自登录并确认配对，切勿将密码、令牌或验证码粘贴到对话中。

## 快速开始

**想先试用？** 本地演示无需登录。要把任务发送给助手，请先[部署 Worker](docs/SELF_HOST.md) 并配对账号。

安装 [Node.js](https://nodejs.org/) **22.19 或更高版本**，将源代码解压到自己有写入权限的私人文件夹。在包含 `local.mjs` 的文件夹中打开终端，执行以下命令。

```sh
node local.mjs
```

工作台会在默认浏览器中打开。首次试用无需安装 npm 依赖、注册账号或提供 API 密钥。你也可以双击对应平台的启动文件。

| 平台 | 启动文件 | 新对话 / 搜索 | 使用方式 |
| --- | --- | --- | --- |
| [Windows 11](docs/WINDOWS.md#繁體中文) | `start.cmd` | `Alt+N` / `Alt+K` | 浏览器预览版 |
| [macOS 14 及以上](desktop/README.md) | `start.command` | `⌘N` / `⌘K` | 浏览器或可选的原生应用 |

1. 点击侧栏左下角的 **⋯**。选择 **Language** 切换语言，或选择“演示看板”查看示例任务和定时任务。演示期间不会发送任务。
2. 退出演示后，点击“新对话”，选择一台电脑，输入任务后按 **Enter**。本地模式下由你自己记录进度。
3. 回到终端按 **Ctrl+C** 停止服务。从同一文件夹重新启动，就能看到之前保存的任务。

点击开场动画或按 **Esc** 可跳过。系统开启“减少动态效果”时会直接进入工作台。搜索范围包括已加载的任务、文件名、定时任务、电脑和历史记录，不读取附件内容。

已保存的任务放在 `local-data/drafts.sqlite`。还没发送的输入内容只在当前会话中保留。请勿分享启动链接。Mac 用户若想使用独立窗口，可以安装 Xcode 命令行工具，执行 `./desktop/build.sh`，然后在项目文件夹中打开 `MiceCrew.app`。

## 哪些功能需要部署到云端？

| 功能 | 仅用本地 | 自行部署后 |
| --- | :---: | :---: |
| 整理账号、分工、草稿和进度笔记 | ✓ | ✓ |
| 指定账号发送任务、回复问题和跟进成果 | — | Worker + D1 |
| 按时分配任务或跟踪原应用中的定时任务 | — | Worker + D1 |
| 发送附件和下载成果 | — | 可选的私有 R2 存储桶 |

对于直接分配的任务，你可以在助手接单前连续补充信息，也可以在执行中或完成后追问。追问会重新打开原任务，保留汇报和文件记录。要分配另一项任务，请选择“新对话”。

每个工作台由**一位管理员**管理，可以配对多个助手账号。源代码包含本地工作台、管理端 MCP、Cloudflare Worker、数据库迁移脚本和部署工具。Cloudflare 和各 AI 服务可能另行收费。

## 连接第一个助手

1. 先从[纯文本部署](docs/SELF_HOST.md#preview-the-deployment)开始。用 Cloudflare Access 保护 `/admin`，仅允许你本人的完整邮箱地址访问。需要附件时再启用 R2。
2. 登录后打开“电脑管理 → 添加电脑”，选择平台、填写名称，再点击“添加并配对”。按照[配对指南](docs/PAIRING.md)核对两边的配对码后再确认。
3. 发送一个只需回复 `MICE-OK` 的测试任务，请助手主动查收。在看板上确认回复后，再配置自动通知或定时查收。

助手在原应用中执行任务，任务进入队列后仍须由助手接收。内置连接配置涵盖 ChatGPT Dot、Claude Duet、Grok Bot 和 Meta Muse。实际能否连接取决于账号权限、远程 MCP 支持和 OAuth 回调设置。

## 工作原理

- **本地工作台**　Node.js 只在 `127.0.0.1` 提供界面。发送草稿时会提交标题和说明，成功后删除本地草稿和私人笔记。需要保留的笔记请提前另存。
- **Worker**　管理员通过 Cloudflare Access 登录，各助手用独立的 OAuth 授权连接 `/mcp`。D1 保存任务、对话和定时设置。Worker 每两分钟检查一次是否有任务到期，电脑关机后也会继续运行。
- **文件**　发送给助手的文件最多保留 48 小时，确认接收后提前删除。成果最多保留 72 小时，仅在主动请求时下载。详情请看[安全和数据处理说明](SECURITY.md)。

想让受信任的本地 AI 帮你分配任务，可以另外配置[管理端 MCP](dispatch/README.md)。它会使用管理员的登录权限。远程助手请使用各自配对的连接。工作台生成的助手指令统一使用英文。

## 参与开发

```sh
npm run bootstrap
npm test
npm run check:release
```

测试使用本地 Worker 和临时数据库，无需登录云端。单独测试本地工作台可运行 `npm run test:local`。在 macOS 中安装 Xcode 命令行工具后，可在桌面环境运行 `npm run test:ui`。Windows 的 PowerShell 若限制运行 npm 脚本，请改用 `npm.cmd`。

[贡献指南](CONTRIBUTING.md) · [更新记录](CHANGELOG.md) · [报告安全问题](SECURITY.md#reporting-a-concern)

## 许可证

[MIT](LICENSE) · [第三方声明](THIRD_PARTY_NOTICES.md)
