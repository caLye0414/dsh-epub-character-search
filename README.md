# EPUB 人物检索与上下文阅读

[![Validate plugin](https://github.com/caLye0414/dsh-epub-character-search/actions/workflows/validate.yml/badge.svg?branch=main)](https://github.com/caLye0414/dsh-epub-character-search/actions/workflows/validate.yml)

> dsh-epub-character-search 是 DSH Plugin Workbench 的公开插件仓库。每个版本都会自动生成可安装的 DSH bundle，并连同本 README、CHANGELOG 和校验文件一起归档到 GitHub Releases。

## 简介

在 DSH 中检索本地 EPUB 的人物与原文、阅读上下文，并按需调用默认模型生成有原文依据的人物档案。

英文元数据：Search characters and passages in local EPUB books, read original context, and optionally generate evidence-backed character profiles with the default DSH model.

## 功能

- 使用 `package.json` 中的 `dsh.bundle.patch` 声明 DSH bundle，由 `cordis.patch.yml` 注册插件行。
- 提供英文与简体中文的插件标题、描述，以及原创的发布主题图标。
- 通过 GitHub Actions 自动校验清单、文档与打包内容；推送版本标签后自动发布 GitHub Release。
- 归档内包含完整运行文件、版本化的 README、CHANGELOG 和 LICENSE，可脱离本地工作区独立保存。

> 模板生成的是一个无副作用的空载 starter：它不会注册工具、钩子、服务，也不会读写数据或发起网络请求。请先在这里写清你实际实现并验证过的功能，再修改 `index.js`。

## 当前版本

| 项目 | 值 |
| --- | --- |
| 版本 | `0.1.0` |
| DSH 兼容范围 | `^0.3.0-rc.5` |
| 规范校验参考版本 | DSH `0.3.0-rc.5` |
| 安装包 | [`dsh-epub-character-search-v0.1.0.zip`](https://github.com/caLye0414/dsh-epub-character-search/releases) |
| 许可证 | MIT |

## 安装

DSH 插件是一个 bundle 目录，不是 `.app` 或 `.dmg` 应用。发布归档解压后即可用 DSH 安装；它不会在系统里安装后台服务。

### 从 GitHub Releases 下载

在 [Releases](https://github.com/caLye0414/dsh-epub-character-search/releases) 页面打开要安装的版本，下载该版本的全部附件。下面的命令以 `v0.1.0` 为例：

```bash
# 使用 GitHub CLI（浏览器登录用户也可以直接下载 ZIP 附件）
gh release download v0.1.0 \
  --repo caLye0414/dsh-epub-character-search \
  --dir dsh-epub-character-search-release

cd dsh-epub-character-search-release

# macOS
shasum -a 256 -c SHA256SUMS.txt
# Linux
sha256sum -c SHA256SUMS.txt

unzip dsh-epub-character-search-v0.1.0.zip
```

### 添加到 DSH

1. 打开 DSH 的 **Plugins（插件）** 页面。
2. 点击 **Add plugin（添加插件）**。
3. 选择解压得到的 `dsh-epub-character-search` 文件夹（包含 `package.json` 的那一层）。
4. 检查插件列表中的标题、描述与图标。以后禁用、更新或卸载都在同一个插件管理入口完成。

升级时请先看新版本的 `CHANGELOG.md`，再按相同方式选择新版本解压目录进行安装。当前版本没有额外的配置项。

## 使用说明

模板阶段这里只显示插件元信息，不改变 DSH 的对话、工具列表、界面或任何数据。安装后可在 Plugins 页面看到标题 **EPUB 人物检索与上下文阅读** 和本 README 作为详情内容。

实现真实功能后，请把本节改成用户真正需要的操作步骤、输入输出示例、限制条件与权限说明。不要写尚未验证的功能。

## 兼容性

- DSH：`^0.3.0-rc.5`。该范围声明在 `package.json` 的 `engines.dsh` 中，由 DSH 在安装和加载时检查。
- 开发与 CI 使用 Node.js 20 或更高版本；插件运行本身不要求用户另外安装 Node.js 依赖。
- 当前 starter 没有第三方依赖，也没有构建步骤；如果以后加入前端 bundle、依赖或编译步骤，请同步更新 `package.json`、发布工作流和本表。

## 安全与隐私

- 当前版本不读取文件、不写文件、不访问网络、不收集遥测数据，也不向模型注入内容。
- 安装包只包含 `package.json` 中 `files` 声明的运行文件，以及 `README.md`、`CHANGELOG.md`、`LICENSE` 和 `package.json`。
- 不要在仓库中提交访问令牌、API Key、个人配置或未授权的素材。`env` 文件、依赖目录、本地构建产物与测试副本已列在 `.gitignore` 中。

## 配置

当前版本没有可配置项，不需要修改任何 DSH 配置文件。以后新增配置时，应优先使用插件自己的 `Config` 与 DSH 的配置保存机制，不要把手写密钥或本机路径放进仓库。

## 更新日志

每个版本的变更见 [CHANGELOG.md](CHANGELOG.md)，已发布版本见 [GitHub Releases](https://github.com/caLye0414/dsh-epub-character-search/releases)。

## 开发

仓库没有需要安装的第三方包。先修改源码，再运行：

```bash
node scripts/validate.mjs
node scripts/build-release.mjs --out dist/local-check
```

`validate.mjs` 检查包名、版本、`dsh.bundle.patch`、`engines.dsh`、导出入口、中英文元数据、图标、README 必备章节、CHANGELOG 当前版本小节和 JavaScript 入口。`build-release.mjs` 生成与 CI 相同结构的本地预览附件。

主要目录：

```text
.
├── .github/workflows/      # 校验与标签发布
├── locale/                 # DSH 界面元数据（en / zh）
├── scripts/                # 零依赖校验与归档脚本
├── CHANGELOG.md
├── LICENSE
├── README.md
├── cordis.patch.yml
├── icon.svg
├── index.js
└── package.json
```

## 发布新版本

版本号遵循 SemVer，例如修复用 `0.1.1`、兼容新增用 `0.2.0`。本项目已经接入公开的发布总控台 [DSH Plugin Workbench](https://github.com/caLye0414/dsh-plugin-workbench)，推荐由它完成发布：

1. 更新代码、测试、`README.md` 与 `CHANGELOG.md`，并在 `package.json` 中提升 `version`。
2. 确保 README 中的当前版本、安装包文件名与新版本一致。
3. 提交改动并保持工作区干净。
4. 运行 `dsh-plugin release <本仓库目录>`。它会重新执行校验、检查标签未被占用、推送 `main` 和 `vX.Y.Z` 标签，并等待 GitHub Actions 发布完成。
5. 发布工作流不可覆盖已有版本。若构建失败，修复后使用新的补丁版本重新发布，不要移动已公开的版本标签。

每次推送 `v*` 标签会创建 GitHub Release，并附上：

- `dsh-epub-character-search-vX.Y.Z.zip`：可安装的 bundle 归档；
- `README.md`、`CHANGELOG.md`、`LICENSE`、`RELEASE_NOTES.md` 的版本快照；
- `release-manifest.json`：包名、版本、提交、兼容范围、归档 SHA-256；
- `SHA256SUMS.txt`：以上附件的 SHA-256 校验值。

## 许可证

本插件采用 [MIT License](LICENSE)，版权归 caLye0414 所有。
