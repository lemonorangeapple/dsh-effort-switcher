# DSH Effort Switcher

将 DSH Web 聊天输入区原有的模型/推理强度选择入口替换为推理强度滑动条。滑块会调用 DSH 的 `modelDirectories` 服务提交当前模型的 `reasoningEffort`，因此设置会作用于后续请求。

## 屏幕截图

![](screenshots/1.png)


![](screenshots/2.png)

## 要求

- DSH `0.1.0-rc.6` 或兼容的 Web profile。`0.1.2-rc.1`、`0.2.0-rc.2` 与 `0.2.1-alpha.2` 已在真实 Web 端启动并实测（拖动、点击、方向键均能写入）；`0.1.0-rc.6` 也已在真实 Web 端实测通过；`0.3.0-rc.4` 已在真实 Web 端启动并完成 UI/浮层/键盘/零报错验证（无密钥环境，未对真实上游请求测试滑块提交；滑块、附件解析、`off` 隐藏、可续跑子智能体与 Tooltip Portal 由自动化测试及 React 19 冒烟测试覆盖）。桌面端（Electron）尚未在真机实测，见 `docs/desktop-test-prompt.md`。触发器的尺寸、字号、圆角与焦点环按 DSH 0.2.x / 0.3.x 的原生模型座位对齐（并支持窄栏下的图标紧凑模式）；在 0.1.0-rc.6 上宿主座位同为 28px / 13px，仅字重（500 对 400）和圆角（24px 回退值）略有差别。
- 当前模型必须暴露至少两个可选的推理强度。普通非推理模型和只有一个级别的模型不会显示滑块。没有默认强度的模型会多出最左侧的「默认」档，选它即交由提供方决定（与 DSH 自带选择器的「Default」一致）。与 DSH 0.3.0 一致，`deepseek-account`（显示为「DeepSeek 账号」并排在首位）与 `deepseek-official` 默认省略 `off` 档位（除非 `off` 是该模型的默认强度；已保存的 `off` 仍会在触发器上保留名称）。DSH 0.3.0 起，可续跑子智能体（`continuable`）也支持切换模型与推理强度。

## 安装

```powershell
dsh plugin --profile web add github:lemonorangeapple/dsh-effort-switcher
```

命令会把本包装进当前 Web profile，并因 `dsh.bundle` 声明自动写入 `dsh.profile.bundles`。不必再编辑 profile 的 `cordis.patch.yml`。

完全停止并重新启动 `dsh web`，然后刷新 `http://127.0.0.1:3080`。DSH 仅在 Web 进程启动时扫描 `dsh.client` 元数据；仅刷新旧页面或运行独立开发服务器不会加载本插件。

如果 profile 的 `cordis.patch.yml` 里还留着旧的手工挂载（`id: effort-switcher`），先删掉，避免双重挂载。

## 卸载

```powershell
dsh plugin --profile web remove dsh-effort-switcher
```

卸载后同样需要重启 `dsh web`。

## 验证安装

在 profile 目录中运行：

```powershell
node --input-type=module -e "const plugin=await import('dsh-effort-switcher'); console.log(plugin.name)"
```

预期输出：

```text
effort-switcher
```

启动 DSH Web 后，选择一个支持 reasoning effort 的模型。聊天输入区模型控件的位置应显示“推理强度”滑块；拖动滑块后，DSH 会重新提交当前模型及新的 `reasoningEffort`。

## 项目结构

```text
index.js                     Browser client module and slider UI.
host.js                      Minimal Cordis host entry used by DSH loader discovery.
cordis.patch.yml             Bundle patch that inserts the host plugin row.
package.json                 Package exports, dsh.bundle, and dsh.client manifest.
verify-client.cjs            Unit checks through a minimal React stand-in (no dependencies).
test/react-smoke.cjs         Smoke test with real React 19 and jsdom.
.github/workflows/ci.yml     Runs the checks and tests on Node 22 and 24.
docs/desktop-test-prompt.md  Prompt for an agent to test the plugin on the Electron desktop app.
README.md, LICENSE           Instructions and license.
```

发布到 npm 或通过 `github:` 安装时只打包 `index.js`、`host.js`、`cordis.patch.yml`、`README.md` 与 `LICENSE`。

## 开发

从本仓库目录把本地 checkout 链进 Web profile：

```powershell
dsh plugin --profile web add .
```

修改 `index.js` 后，必须重启 `dsh web` 并刷新现有 Web GUI，除非当前 DSH checkout 已运行针对该客户端包的 HMR 构建监视器。

可运行基础语法检查与测试（测试的开发依赖 jsdom 需要 Node 22.22+ 或 24.15+）：

```powershell
npm install
npm run check
npm test
```

`npm test` 先运行无依赖的 `verify-client.cjs`，再用真实 React 19 与 jsdom 运行 `test/react-smoke.cjs`。

## 排障

- **滑块没有显示**：确认 `dsh.profile.bundles` 中存在 `dsh-effort-switcher`，完全重启 `dsh web`，并在模型选择器中选用支持 reasoning effort 的模型。
- **安装后页面未更新**：Web 启动图已经生成；停止旧 `dsh web` 进程后重新启动。
- **双重控件或重复挂载**：删掉 profile `cordis.patch.yml` 里旧的 `effort-switcher` insert，只保留 bundle 层。
- **拖动后未生效**：检查模型是否支持多个 reasoning effort 级别。对于只有一个强度级别或不支持 reasoning 的模型，插件会隐藏滑块。
- **显示的是官方模型选择器，像没装插件一样**：打开浏览器控制台，若有 `slot entry crashed in 'conversation.input.model'`，插件的座位渲染崩溃，DSH 便退回官方选择器。DSH 0.1.2 起 `modelDirectories.directoryFor()` 会读取调用方上下文里的 `remote.session`，0.3.0 起还会读取 `remote.models` 与 `remote.subagents`（用于可续跑子智能体），插件必须声明它们（`cannot get property ... without inject`）；本插件会按宿主实际提供的服务自动声明，请更新到包含此修复的版本并重启 `dsh web`。
- **滑条或滑块变成圆角方块**：DSH 0.1.2 起主题给所有元素设置了 `corner-shape: superellipse(1.5)`，`border-radius` 的圆会被画成圆角方块。本插件对滑条自身的轨道、填充、旋钮和刻度点显式使用 `corner-shape: round`，菜单与触发器仍跟随 DSH 的圆角风格。
- **滑块弹回并出现红色提示**：DSH 拒绝了这次写入（例如会话被占用、模型不支持该强度）。滑块会回到真实强度并显示原因，再拖一次即可重试。
- **在模型切换进行中松开滑块**：这次选择会被保留，待 DSH 空闲后自动提交，不会丢失。
- **松开后滑块停在新档位一会儿才确认**：DSH 接受写入后，要等会话投影回来才更新当前强度。滑块在此期间保持在你选的档位；若 4 秒内强度未变（宿主保留或改写了强度），滑块回到真实值。
- **按钮上显示的是一个英文 id 而不是档位名**：DSH 报告的当前强度不在该模型的档位列表中，插件如实显示它，而不是猜一个档位。
- **看不到其他插件挂在模型菜单里的选项（如 DSH 0.3.0 的 Agent Teams 开关）**：由于本插件替换了 `conversation.input.model` 座位，而 DSH 的 `ui-slots` 不允许重复声明同一子插槽，挂在官方 `conversation.input.model.options` / `conversation.input.model.pane` 上的第三方或内置菜单项不会出现在本插件弹层中；如需使用，可通过斜杠命令（如 `/team`）或暂时禁用本插件。
- **键盘操作**：Tab 进入面板，方向键调整强度并在松键时提交；在模型列表中用上下方向键切换；Esc 先关闭模型列表，再关闭面板并把焦点还给按钮。
- **模型列表里有警告图标**：悬停或用键盘聚焦可查看原因，图标只是提醒，模型始终可以点选。两种来源：
  - 上次切换到该模型被 DSH 拒绝（例如会话被占用）。再点一次即可重试，成功后图标消失。
  - 草稿里有图片（兼容旧版 `imageIds` 与 DSH 0.3.0 的 `attachmentIds` / `resolveDraftAttachments` 附件解析，纯文件附件不会触发），而该模型只接受文字。DSH 不会把图片转述给纯文本模型：切换过去后，会话里已有的图片只以一行 `[image omitted …]` 占位交给它，带图片的消息会被拒绝发送。插件按 DSH 内置的官方目录识别 `deepseek-official` 与 `deepseek-account` 下的纯文本模型（`deepseek-v4-flash`、`deepseek-v4-pro`；`deepseek-flash` 即 V4.1-Flash 和 `deepseek-v4-flash-vision-exp` 支持图片），并记住 DSH 曾因图片拒绝过的模型。其他提供方的模型目录不含输入模态信息，插件无法预先判断。
