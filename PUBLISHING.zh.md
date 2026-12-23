# 发布与上架说明（GitHub / npm / dsh-market）

本文说明如何把 `dsh-notification-sound` 开源到 GitHub、发布到 npm，并提交到 dsh-market 的插件目录，让用户能在 DSH 的插件市场里搜索到它。

> 市场机制（截至 2026-12）：dsh-market 本身不维护插件列表，它读取精选目录 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)。**只要向 awesome-dsh-plugin 提一个新增 YAML 的 PR**，合并后站点、`dsh-plugin-catalog` 索引和 dsh-market 会自动收录（通常一天内）。不要向 dsh-market 仓库提插件条目。

---

## 0. 上传前先改的地方

1. **把占位用户名替换成你的 GitHub 用户名**。编辑 `package.json`：

   ```json
   "repository": { "type": "git", "url": "git+https://github.com/<你的用户名>/dsh-notification-sound.git" },
   "bugs": { "url": "https://github.com/<你的用户名>/dsh-notification-sound/issues" },
   "homepage": "https://github.com/<你的用户名>/dsh-notification-sound#readme",
   "author": "<你的名字>"
   ```

   目前 `repository` / `bugs` 里是 `your-name` 占位符，务必改掉。

2. **确认包名可用**。`dsh-notification-sound` 在 2026-12-23 查询时 npm 上还是空闲的（`npm view dsh-notification-sound` 返回 404 即可用）。如果以后被占用，需同步修改：
   - `package.json` 的 `name`
   - `cordis.patch.yml` 里的 `id` 与 `name`
   - `client.js` 里模块加载的 `id`（必须等于包名）以及 `NS` / 路由前缀（可选，但建议一致）
   - `README`、`locale/*.json`、`test/*.mjs` 中的名称

3. **本地自检**（全部通过再发布）：

   ```sh
   cd "D:/AI workplace/deepseek harness workplace/dsh-notification-sound"
   node --check index.js
   node --check client.js
   node test/selfcheck.mjs
   node test/host-smoke.mjs
   node test/client-smoke.mjs
   npm pack --dry-run        # 查看真正会被 npm 发布的文件列表
   ```

   当前 `npm pack --dry-run` 结果：66 个文件、约 1.1 MB；包含 `index.js`、`client.js`、`cordis.patch.yml`、`assets/deepsea/*.wav`（6 个原创音效）、`assets/opencode/*.mp3` + `LICENSE`（45 个 OpenCode 音效，MIT）、`locale/`、`docs/`、`icon.svg`、`README*`、`LICENSE`、`THIRD_PARTY_NOTICES.md`。`test/`、`tools/`、`.github/` 不会进 npm 包，但会在 GitHub 仓库里。

---

## 1. 应该上传哪些文件

**上传整个 `dsh-notification-sound/` 仓库目录即可**，`git` 已跟踪的内容就是全部需要的内容：

```
dsh-notification-sound/
├── package.json              # 包清单：dsh.bundle、dsh.client、files、engines.dsh
├── cordis.patch.yml          # 插件挂载行（必须有，dsh plugin add 依赖它）
├── index.js                  # Host 半：事件监听、通知队列、路由、预设、设置持久化
├── client.js                 # Client 半：设置页 UI、Web Audio 播放、1s 轮询、界面点击音
├── assets/
│   ├── deepsea/*.wav         # 6 个深海原创音效（由 tools/gen-sounds.mjs 合成）
│   └── opencode/             # 45 个 OpenCode 音效（MIT）+ LICENSE
├── locale/en.json, zh.json   # 插件管理器里的标题/描述
├── docs/DETAIL*.md, preview.svg
├── icon.svg                  # 插件图标
├── README.md, README.zh.md
├── THIRD_PARTY_NOTICES.md    # 第三方素材来源与许可（必须保留）
├── LICENSE                   # MIT
├── PUBLISHING.zh.md          # 本说明
├── .github/workflows/ci.yml  # 推送/PR 时自动跑语法检查与三项测试
├── test/                     # selfcheck / host-smoke / client-smoke
└── tools/gen-sounds.mjs      # 深海音效生成脚本（可复现）
```

**不要上传**：
- `node_modules/`、`.npm-cache/`、`*.tgz` 等构建产物（`.gitignore` 已忽略 node_modules，其余请勿提交）
- `~/.dsh/` 下的用户数据（`dsh-notification-sound/settings.json`、`custom/` 等属于本机数据）
- 任何 API Key、令牌、账号信息
- 工作区里与本项目无关的临时目录（`opencode-src/`、`extracted-*` 等不在仓库内，不要复制进来）

---

## 2. 推送到 GitHub

1. 在 GitHub 点 **New repository**，仓库名 `dsh-notification-sound`，选择 **Public**，**不要**勾选 "Add a README / .gitignore / license"（本地已有）。

2. 在项目目录执行（仓库已经 `git init` 并有提交历史，只差 remote 和推送）：

   ```sh
   cd "D:/AI workplace/deepseek harness workplace/dsh-notification-sound"
   git config user.name "你的名字"
   git config user.email "你的GitHub邮箱"
   git add -A && git commit -m "Update repository URLs"   # 如果刚改过 package.json
   git remote add origin https://github.com/<你的用户名>/dsh-notification-sound.git
   git push -u origin main
   ```

   如果使用 SSH：`git remote add origin git@github.com:<你的用户名>/dsh-notification-sound.git`。

3. **打 tag 并创建 Release（推荐）**：

   ```sh
   git tag v0.4.1
   git push origin v0.4.1
   npm pack          # 生成 dsh-notification-sound-0.4.1.tgz
   ```

   打开 GitHub 仓库 → **Releases → Draft a new release** → 选择 tag `v0.4.1`，标题 `v0.4.1`，把 `dsh-notification-sound-0.4.1.tgz` 拖进附件区，写更新说明后发布。本插件是纯 JS、无需构建，npm 安装是首选；GitHub Release 附件是给无法走 npm 的用户的备用安装源。

4. 推送后 GitHub Actions 会自动运行 `.github/workflows/ci.yml`（两个 `node --check` + 三项测试），在仓库的 **Actions** 页确认变绿。

> ⚠️ awesome-dsh-plugin 的自动检查要求仓库**创建满 1 天**，刚建好的仓库当天提交 PR 会被 CI 打回，等满一天再提即可。

---

## 3. 发布到 npm（强烈建议）

dsh-market 的安装优先使用 npm 上经过验证的版本；不发 npm 的话，只有 GitHub 条目的安装方式受限。步骤：

```sh
cd "D:/AI workplace/deepseek harness workplace/dsh-notification-sound"
npm login                       # 浏览器/2FA 登录
npm whoami
npm view dsh-notification-sound version   # 404 = 包名可用
npm pack --dry-run              # 最后检查文件清单
npm publish --access public     # 首次发布
```

- `package.json` 里已配置 `"files"` 白名单、`"license": "MIT"`、`"engines": { "dsh": "^0.3.0-rc.4" }`。
- 发布后验证：`npm view dsh-notification-sound version` 应显示 `0.4.1`。
- **注意**：pnpm 对发布未满 24 小时的版本会静默落到更旧的版本。自己或用户想立刻装刚发布的版本时，带上确切版本号：

  ```sh
  dsh plugin --profile web add dsh-notification-sound@0.4.1
  ```

  满 24 小时后 `dsh plugin --profile web add dsh-notification-sound` 会自动取最新版。

- 后续每次发版：改 `package.json` 的 `version` → `git commit` → `git tag vX.Y.Z && git push --tags` → `npm publish` → 在 GitHub 建对应 Release。已收录的插件不需要重复提交 PR，目录会跟仓库和 npm 自动更新。

---

## 4. 上架 dsh-market（提交到 awesome-dsh-plugin）

1. **Fork** [awesome-dsh-plugin/awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)。

2. 在你 fork 的仓库里新增**一个文件**：`data/plugins/<你的用户名>__dsh-notification-sound.yml`（文件名规则：`<owner>__<repo>.yml`，必须与下面的 `url` 对应）。内容（不要写注释）：

   ```yaml
   url: https://github.com/<你的用户名>/dsh-notification-sound
   name: <你的用户名>/dsh-notification-sound
   category: notify
   description:
     en: 'Notification sounds for DeepSeek Harness: answer complete, permission request, question, error, subagent finished and UI click, with deep-sea and Opencode presets plus custom sound import.'
     zh: 'DeepSeek Harness 通知提示音插件：支持回答完成、请求权限、提出问题、发生错误、智能体完成与界面点击音效，内置深海原创与 Opencode 两套预设，并支持导入自定义音效。'
   ```

   字段说明：
   - `url`：GitHub 仓库地址（`https://github.com/owner/repo` 形状，CI 校验）。
   - `name`：链接文本，写 `owner/repo`。
   - `category`：选 `notify`（合法的类别之一）。
   - `description.en`：必填，**单行、以句号结尾**；含 `: `（冒号+空格）时**必须加引号**，上面已用单引号包住。
   - `description.zh`：可选但建议写上。
   - `icon`（可选）：市场卡片图标，必须是 GitHub 图床上的 **png/jpg/webp 位图**（不接受 svg）。本仓库目前只有 `icon.svg`，所以先不写，卡片会回退成你的 GitHub 头像；以后可放一张 `docs/icon-180.png` 再补 `icon: https://raw.githubusercontent.com/<你>/dsh-notification-sound/main/docs/icon-180.png`。
   - `tarball`（可选）：预构建 `.tgz` 的 GitHub Release 链接，仅当插件无法从源码安装时才需要；本插件纯 JS，不需要。

3. 提交并开 PR：

   ```sh
   git checkout -b add-dsh-notification-sound
   git add data/plugins/<你的用户名>__dsh-notification-sound.yml
   git commit -m "Add <你的用户名>/dsh-notification-sound"
   git push origin add-dsh-notification-sound
   ```

   在 GitHub 上向 `awesome-dsh-plugin:main` 开 Pull Request。PR 标题建议 `Add <你的用户名>/dsh-notification-sound`；正文可以写：

   > Adds dsh-notification-sound, a notification-sound plugin for DeepSeek Harness.
   > - Events: answer complete, permission request, question, error, subagent finished, UI click
   > - Two presets: Default preset (original deep-sea chimes) and Opencode preset; custom sound import
   > - Declares `dsh.bundle` (`cordis.patch.yml`), no build step, `engines.dsh: ^0.3.0-rc.4`
   > - MIT; OpenCode clips are MIT with attribution in `THIRD_PARTY_NOTICES.md`
   > - Tests: `node test/selfcheck.mjs`, `host-smoke.mjs`, `client-smoke.mjs` (also run in GitHub Actions)

4. **合并后**：README 与索引自动重新生成，通常一天内 dsh-market 就能搜到。用户侧路径：安装 `dshmarket` 后打开 **插件 → 发现**，搜索 `dsh-notification-sound`、`notification sound` 或 `提示音` 即可安装；也可以在 **插件 → 发现 → 索引源** 添加 `https://cdn.jsdelivr.net/npm/dsh-plugin-catalog/index.json`，用宿主自带发现页搜索。

### 收录被自动检查的项目（提 PR 前对照）

- 仓库公开、创建满 1 天、有真实可用代码（不是占位/纯 README）。
- `package.json` 声明 `dsh.bundle`（本仓库已声明 `"dsh": { "bundle": { "patch": "./cordis.patch.yml" } }`，`cordis.patch.yml` 在根目录）。
- 能通过 `dsh plugin add` 安装（发布 npm 后可用 `dsh plugin --profile web add dsh-notification-sound@0.4.1` 验证）。
- 条目文件名正确、`url` 合法、`category` 合法、`description.en` 单行且以句号结尾。
- 维护者会核对描述是否属实、分类是否合适、图标/压缩包字段（若填）是否合规。

---

## 5. 发布前检查清单

- [ ] `package.json` 的 `repository` / `bugs` / `homepage` / `author` 已把 `your-name` 换成真实信息
- [ ] `node --check index.js`、`node --check client.js` 通过
- [ ] `node test/selfcheck.mjs`、`host-smoke.mjs`、`client-smoke.mjs` 全部通过
- [ ] `npm pack --dry-run` 文件清单正常（66 个文件、约 1.1 MB；无 `node_modules`、测试、临时文件）
- [ ] `LICENSE`、`THIRD_PARTY_NOTICES.md`、`assets/opencode/LICENSE` 保留完整
- [ ] `package.json` 版本号与 git tag、GitHub Release 一致（当前 `0.4.1`）
- [ ] GitHub 仓库 Public，且创建已满 1 天再提交 awesome-dsh-plugin PR
- [ ] awesome-dsh-plugin 新增的 `data/plugins/<owner>__dsh-notification-sound.yml` 中英文描述单行且以句号结尾，英文描述因含 `: ` 已加引号
- [ ] npm 发布后再用 `dsh plugin --profile <name> add dsh-notification-sound@<版本>` 在一个干净 profile 验证一次安装
