# dsh-notification-sound

[English](README.md) | 中文

**DeepSeek Harness 通知提示音插件**——回答完成、请求权限、提出问题、发生错误、智能体结束时播放提示音，外加界面点击音效。内置**原创深海主题音效**与 **OpenCode 自带的 45 个音效**，提供两套可切换的预设（**默认预设** 与 **Opencode预设**）、自定义音效导入以及一键**还原默认**，全部在 **设置 → 提示音** 中配置。

![提示音设置页](docs/preview.svg)

## 事件

| 事件 | 触发时机 |
| --- | --- |
| 回答完成 | 一轮对话正常结束（或达到输出上限） |
| 请求权限 | 智能体请求批准（`approval/asked`） |
| 提出问题 | 智能体调用 `ask_user_question` |
| 发生错误 | 某步或某轮出错（突发错误自动合并） |
| 智能体完成 | 子智能体运行结束 |
| 界面点击 | 点击应用中的可交互元素 |

每个事件都有独立的启用开关、音效选择与音量，之上还有总开关与主音量。插件会跟踪子智能体会话，其内部的 turn/end 不会触发"回答完成"，只触发"智能体完成"。

### 预设

设置页提供两套预设，当前生效的一套会高亮显示。应用预设会覆盖所有事件的音效、音量与开关，但不会删除已导入的自定义音效。

**默认预设** —— 深海原创音效：

| 事件 | 音效 |
| --- | --- |
| 回答完成 | `tide-chime` 潮汐风铃 |
| 请求权限 | `sonar-ping` 声呐回响 |
| 提出问题 | `bubble-rise` 气泡上浮 |
| 发生错误 | `abyss-fall` 深渊下潜 |
| 智能体完成 | `tide-chime` 潮汐风铃 |
| 界面点击 | `drop-tick` 水滴轻点 |

**Opencode预设** —— 沿用 OpenCode 官方映射（MIT 许可，详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）：

| 事件 | 音效 | OpenCode 音效包 |
| --- | --- | --- |
| 回答完成 | `bip-bop-01` | bip-bop |
| 请求权限 | `staplebops-06` | staplebops |
| 提出问题 | `bip-bop-03` | bip-bop |
| 发生错误 | `nope-03` | nope |
| 智能体完成 | `yup-01` | yup |
| 界面点击 | `drop-tick`（深海原创） | deepsea |

每个事件的音效下拉框都列出深海原创音效、全部 45 个 OpenCode 音效（按 `alert`、`bip-bop`、`nope`、`staplebops`、`yup` 分包），以及你导入的自定义音效。

### 深海原创音效包

灵感来自 DeepSeek 的深海主题，6 个音效全部由本项目从零合成（`tools/gen-sounds.mjs`），未采样任何其他项目：

| 音效 | 听感 | 建议用于 |
| --- | --- | --- |
| `tide-chime` 潮汐风铃 | C 大调玻璃质感风铃琶音，带闪烁尾音 | 回答完成与智能体完成（默认预设） |
| `sonar-ping` 声呐回响 | 清亮声呐脉冲，两声渐弱的回声 | 请求权限（默认预设） |
| `whale-song` 鲸歌问答 | 双声部鲸歌，先上扬起再回落 | 可选：任意事件的替代音效 |
| `abyss-fall` 深渊下潜 | 深沉的下行压力扫频与暗流噪声 | 发生错误（默认预设） |
| `bubble-rise` 气泡上浮 | 一串逐渐升高的柔和气泡 | 提出问题（默认预设） |
| `drop-tick` 水滴轻点 | 极短的水滴"嗒"声 | 界面点击（两套预设共用） |

### 还原默认

设置页顶部的**还原默认**按钮会把所有事件恢复为**默认预设**（总开关开、主音量 70%；所有事件音量 30%；界面点击关闭）。点击后会先弹出确认，并且不会删除已导入的自定义音效。

## 安装

需要 DeepSeek Harness ≥ 0.3.0-rc.4（网页界面）。

```sh
dsh plugin --profile <name> add dsh-notification-sound                  # 从 npm 安装
dsh plugin --profile <name> add link:/path/to/dsh-notification-sound     # 本地目录安装
```

或在应用里 **插件 → 添加插件** 选择本目录。启用后打开 **设置 → 提示音** 进行配置。

## 自定义音效

**设置 → 提示音 → 导入自定义音效**：填写名称并选择文件（WAV / MP3 / OGG / M4A / AAC / FLAC / WEBM，单个 ≤ 4 MB）。文件保存在 `~/.dsh/dsh-notification-sound/`，随后会出现在每个事件的音效下拉框中；可在"自定义音效"卡片里删除。

45 个 OpenCode 音效**原样取自 OpenCode**（MIT 许可）：上游路径 `packages/ui/src/assets/audio/`，详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 `assets/opencode/LICENSE`。6 个深海音效为本项目原创合成（见 `tools/gen-sounds.mjs`）。

## 工作原理

- **Host 半**（`index.js`）监听 Harness 事件（`session/event`、`agent/error`、`subagent/start|end`），维护通知队列，持久化设置，并通过 `/api/dsh-notification-sound/*` 路由提供数据与音频（与其他插件路由一样仅允许回环或已认证来源）。
- **Client 半**（`client.js`）注册设置页，每秒轮询一次通知（用 Web Worker 定时器避免后台标签页节流），并用 Web Audio 播放（解码缓存、按事件音量、空闲挂起）。
- 提示音在已打开的 DSH 网页里播放。浏览器自动播放策略要求先与页面有过一次点击或按键，之后提示音才生效；设置页里也有提示。

## 已知限制

- 通知延迟最多约 1 秒（轮询间隔）。要亚秒级延迟需要推送通道。
- 同时开多个 DSH 窗口时，每个页面各自播放。
- 无效音频文件只在试听时暴露（由浏览器解码器校验）。

## 开发

```sh
node tools/gen-sounds.mjs    # 重新生成深海音效包（assets/deepsea/*.wav）
node test/selfcheck.mjs      # 清单与 WAV 完整性自检
node test/host-smoke.mjs     # 用桩路由执行宿主插件
node test/client-smoke.mjs   # 用浏览器桩执行 client.js
```

无构建步骤；`index.js` 与 `client.js` 均为纯 ESM / 浏览器模块。

## 发布与上架

上传 GitHub、发布 npm、提交到 dsh-market 插件目录（awesome-dsh-plugin）的完整步骤见 [PUBLISHING.zh.md](PUBLISHING.zh.md)。

## 许可证

[MIT](LICENSE)
