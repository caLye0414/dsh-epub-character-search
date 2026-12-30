# EPUB 人物检索与上下文阅读

[![Validate plugin](https://github.com/caLye0414/dsh-epub-character-search/actions/workflows/validate.yml/badge.svg?branch=main)](https://github.com/caLye0414/dsh-epub-character-search/actions/workflows/validate.yml)

一个面向 DeepSeek Harness（DSH）的独立、可移除插件：左侧栏新增 **EPUB 人物检索** 入口，在独立的主区域页面里管理本地 EPUB 书库、检索人物与原文、阅读命中上下文、保存带原文依据的人物档案，并把选定的阅读进度与连续原文提供给聊天模型。不占用会话或 Chat 标签页。

插件同时注册三个本地聊天工具：

- `epub_lookup`：定位人物、原文、关键词候选或章节范围；
- `epub_read_context`：按字数预算读取连续原文，可用游标续读；
- `epub_reading_context`：查看或设置当前聊天书、阅读进度与越界授权；

另提供 `/epub` 技能引导聊天模型按“先定位、再读原文、最后作答”的顺序使用书库。自预览版 `1.5.0-1` 起，在「世界之声」中开启“查书原文”的会话会被绑定到该世界对应的共享书库书籍，只读不切换聊天当前书与阅读进度，详见下文“被「世界之声」会话绑定”。

## 功能

- **本地书库与导入**：自选书库根目录；导入 `.epub` 按文件内容 SHA-256 去重，每本书独立文件夹保存，可整体移动或备份。
- **书籍分组视图（只影响展示）**：选书时可在原来的“列表”和“分类文件夹”之间切换。可以新建、重命名、删除分类，折叠/展开分类；选中一本书后，点目标分类标题右侧的 **「＋ 放入此分类」** 把它放入，已有归属时在“未分组”书架点 **「移回未分组」** 可移回，顶部“所属分类”下拉仍保留为快捷方式。未归类的书自动列在“未分组”；同一本书只属于一个分类，删除分类只是让书回到“未分组”，不会删书。分类和视图偏好按书库根目录保存在插件数据目录的 `book-groups.json`：切换书库不串分类，切回时恢复各自归属；完全不移动或改写书库文件夹、EPUB、索引、人物档案与阅读进度。
- **人物检索**：按姓名、简称、别名或短语查本地索引，展示首次出现及前 10 次命中（章节标签、位置、命中前后约 50 字预览），不调用模型。
- **已分析人物（按书籍归类）**：打开插件页默认聚焦到当前聊天书，只列出并筛选这本书保存的档案，标题区标明书名与数量；其他书的人物即使正在后台分析或已经归档，也不会混入当前书的列表与计数。
- **原文定位**：粘贴书中原文或输入关键词，优先精确匹配，找不到时按句子片段近似对齐并给出匹配度；不调用模型。
- **页内阅读**：点击命中后在页内阅读区跳到对应章节并高亮；可切换章节、拖动或键盘调整面板宽度，窄屏自动上下堆叠。
- **AI 人物档案**：仅点击“AI 分析”时调用 DSH 当前默认模型，围绕姓名、别名、身份、外貌、衣着、性格、关系整理有原文依据的档案，并逐条核对引文。
- **后台分析任务**：由 DSH Host 持有，切人物、切书、切标签页、去聊天或刷新页面都不会中断；同人物去重、不同人物可并发，完成后自动合并档案并显示可查看/可关闭的提示。
- **章节感知**：区分目录单元号与印刷章节号，支持重号候选、人类章节提示、目录范围回查，不会在多候选时擅自选择。
- **有预算的上下文阅读**：`epub_read_context` 支持锚点窗口、前后邻章、按字数预算读取以及不重叠的 `nextCursor` 续读。
- **聊天阅读记忆**：保存当前聊天书与每本书的目录单元进度；本地检索、关键词候选与上下文读取不越过进度，已保存人物档案不受进度限制；仅在用户明确要求时用 `allowAhead: true` 查看后文。显式指定另一本书时也按**那本书自己的**已保存进度限制（不再无视进度）。被「世界之声」会话绑定时，默认书、进度与后文许可都由绑定决定，而不修改全局阅读记忆。

## 当前版本

| 项目 | 值 |
| --- | --- |
| 版本 | `1.5.0-1`（GitHub 预览版 / Pre-release） |
| npm 包名 | `@calye0414/dsh-epub-character-search`（npm `latest` 仍为 `1.4.3-2`；本预览版只发布 GitHub，不发布到 npm） |
| DSH 兼容范围 | `*`（不限制 DSH 版本） |
| 发布校验参考版本 | DSH `0.4.0-rc.2` |
| 安装包 | [`dsh-epub-character-search-v1.5.0-1.zip`](https://github.com/caLye0414/dsh-epub-character-search/releases/tag/v1.5.0-1) |
| 许可证 | MIT |

`v1.4.1` 是本仓库的**首个公开版本**；`v1.4.2` 修复了已分析人物跨书混显，改为按书籍单独归类；`v1.4.3` 新增只影响页面展示的书籍分类文件夹，书库目录保持原样；`v1.4.3-1` 补齐明确的「放入此分类」「移回未分组」按钮；`v1.4.3-2` 将 `engines.dsh` 放宽为 `*`，去除人为写死的 DSH 版本上限（在 DSH 0.4.0-rc.2 上不再被客户端版本校验拒绝），无功能改动，并同时发布到 npm（`latest`）与 GitHub Releases；`v1.5.0-1` 是新增「世界之声」会话书绑定与能力握手的 GitHub 预览版（Pre-release，不发布到 npm），显式指定另一本书时也按该书自己的进度限制。完整变更说明见 [CHANGELOG.md](CHANGELOG.md)。

## 安装

DSH 插件是一个 bundle 目录，不是 `.app` 或 `.dmg` 应用；它不会在系统里安装后台服务。可以从 npm 直接安装，也可以从 GitHub Releases 下载后安装。

### 从 npm 安装（当前稳定版 `1.4.3-2`）

npm 上的 `latest` 仍是不含“查书原文”会话书绑定的 `1.4.3-2`；本预览版 `1.5.0-1` 没有发布到 npm，请直接使用下一节的 GitHub Releases 安装包。如需安装 npm 上的稳定版，打开 DSH 的 **Plugins（插件）** 页面，点击 **Add plugin（添加插件）**，在包名输入框填写：

```text
@calye0414/dsh-epub-character-search@1.4.3-2
```

DSH 会从 npm 下载并安装这个 bundle。省略 `@1.4.3-2` 时安装 `latest` 标签指向的版本（当前即 `1.4.3-2`）。npm 包只包含插件本身的文件，不包含 GitHub Release 的 zip、校验和与发布说明等附件。

### 从 GitHub Releases 下载

在 [Releases](https://github.com/caLye0414/dsh-epub-character-search/releases) 页面打开 `v1.5.0-1`，下载该版本的全部附件。也可以使用 GitHub CLI：

```bash
gh release download v1.5.0-1 \
  --repo caLye0414/dsh-epub-character-search \
  --dir dsh-epub-character-search-release

cd dsh-epub-character-search-release

# macOS
shasum -a 256 -c SHA256SUMS.txt
# Linux
sha256sum -c SHA256SUMS.txt

unzip dsh-epub-character-search-v1.5.0-1.zip
```

每个 Release 还包含 `README.md`、`CHANGELOG.md`、`LICENSE`、`RELEASE_NOTES.md`、`release-manifest.json` 与 `SHA256SUMS.txt`。

### 从解压目录添加到 DSH

1. 打开 DSH 的 **Plugins（插件）** 页面。
2. 点击 **Add plugin（添加插件）**。
3. 选择解压得到的 `dsh-epub-character-search/` 文件夹（包含 `package.json` 的那一层）。
4. 检查插件列表中的标题、描述与图标。以后禁用、更新或卸载都在同一个插件管理入口完成。

升级前请先阅读新版本的 [CHANGELOG.md](CHANGELOG.md)，再按相同方式选择新版本解压目录。插件不使用额外的 `Config` 字段，无需手工修改 DSH 配置文件。

## 使用说明

### 先分清两种“章”

- **目录单元**：插件从 EPUB 提取出的阅读顺序编号（结果里的 `chapterNumber` / `progressChapter`，从 1 起）。“目录单元 9”只表示第 9 个提取单元。
- **印刷章节号 / 标题**：书上写的“第3章”“译后记”“第一部”等。标题为 `1` 的单元可能是目录单元 9，也可能是目录单元 84；不同版本、多部合订本会有重号、部卷、前言、注释等非正文章。

界面上所有章节标签都优先显示后端生成的 `chapterLabel`（如“目录单元 9 · 第1章”），不会把目录单元号直接称为“第 N 章”。聊天里可以说“第 3 章”“译后记”“第一部 第3章”这样的人类提示；工具会在目录中解析，有歧义时列出候选，不会自行挑一个。

### 页面使用

1. 首次打开时设置 **书库根目录**（可输入绝对路径，或使用 DSH 的文件夹选择器；不存在时会创建）。设置保存在 `$DSH_HOME/epub-character-search/settings.json`。
2. 点击 **导入 EPUB** 选择一个 `.epub` 文件。导入按文件内容 SHA-256 去重；同一文件重复导入不会产生第二本书。
3. **选书：列表 / 分类文件夹**：书多时，在“选择一本书”右侧切换为 **分类文件夹**。点击 **新建分类** 输入分类名（最多 40 个字符、不能同名）；先选中一本书，再点目标分类标题右侧的 **「＋ 放入此分类」**（顶部“所属分类”下拉也保留为快捷方式）。当前书已有归属时，“未分组”书架显示 **「移回未分组」**；即使所有书都已归类，空的“未分组”书架也会保留。点击分类标题可折叠/展开，右侧铅笔/垃圾桶可重命名或删除分类；删除前会在分类内确认，且只是让书回到“未分组”，不会删书、人物档案或阅读进度。同一本书只属于一个分类。选中的书在分类内高亮并标“当前”，折叠后分类标题仍显示数量和“当前”。视图选择会被记住，下次打开仍恢复“列表”或“分类文件夹”。页面中也会注明：分类只影响这里的展示和选书，不改书库文件夹。
4. **人物检索**：输入姓名、简称或别名后检索。检索只读取所选书籍的本地索引，不调用模型。结果按阅读顺序展示首次出现及前 10 次命中，每条包含章节标签、命中前后各约 50 字的预览。点击命中会在右侧页内阅读区跳到对应单元并高亮。
5. **已分析人物**：人物档案按书籍单独归类。打开插件页时默认选中已保存的**当前聊天书**（读书记忆里没有可用记录时才选列表第一本），只请求并显示这本书的档案；档案区顶部标明书名与“N 位已分析人物”，没有档案时也明确显示是哪本书还没有。切到哪本书就只显示哪本书的档案：搜索、筛选、标题和标签计数都不会混入其他书的人物。搜索框只在这批档案里做即时筛选，不会跳回全局原文检索；输入一个字、两个字、姓名、简称或别名，或者“伤疤”“守夜人”这类档案里的词，都可以匹配。姓名按钮和别名芯片直接在本页筛选；要查全书原文时使用档案卡片上明确标注的 **“在人物检索中查原文”** 按钮。
6. **原文定位**：粘贴书中原文，工具先按规范化文本找完全一致的段落；找不到时把原文拆成句子片段，在本地索引中对齐并合并跨省略号的片段，返回最接近的位置及匹配度。也可以输入关键词或人名查相关片段。点击结果同样跳到对应章节并高亮，不调用 AI。
7. **AI 分析**：只有点击首次出场旁的“AI 分析”按钮才调用 DSH 当前默认模型与凭据；结果保存到该书 `characters/<id>.json`。这是针对单个人物的身份/外貌/衣着/性格/关系档案，不是自由的情节问答。分析由宿主在后台执行：点击后可以立刻搜索另一个人名、切换书籍或标签页、离开插件页去聊天，甚至刷新页面，分析都不会中断；完成后档案自动出现并合并到“已分析人物”。同一人物分析中重复点击会复用同一个后台任务，不同人物可以同时分析。模型会收到为本次分析选出的原文证据：短文本可能是全书正文，较长文本通常是人物出现位置周围的原文节选；数据由 DSH 配置的模型服务处理。
8. **宽度调整**：左侧面板默认 500px。竖向分隔条可拖动，也可聚焦后用 `←/→` 微调（`Shift` 加速）、`Home/End` 到最小/最大、双击恢复默认；宽度保存在浏览器本地存储，窄屏自动上下堆叠。
9. **聊天阅读记忆**：左侧书籍卡片下方的卡片显示聊天当前书籍与阅读进度。**“设为当前聊天书”** 保存当前书；**“更新进度”** 输入的是**目录单元序号**（不是书上印刷的章节号），保存后聊天原文检索与上下文读取只返回该目录单元及之前的内容；**“清除进度限制”** 恢复全书。每本书各自保存进度，切回恢复；书库只有一本且未显式设置时会自动作为当前书。已经保存了当前聊天书时，重新打开插件页会默认聚焦到这本书；仅打开插件页不会改写聊天当前书。

### 后台 AI 分析

- 分析任务由 DSH Host 持有，不绑定发起它的 HTTP 请求：页面关闭、切去聊天、搜索别的名字都不会中止模型流；页面重新挂载后会通过 `/analysis-status` 重新接上运行中的任务并继续刷新进度。
- 侧栏“后台分析”列出其他正在分析的人物（跨书时显示书名）以及刚完成/失败的提示（跨书也显示书名）；切到“已分析人物 / 原文定位”标签时，当前人物的进度也由这里显示。完成提示可“查看档案”（跨书会先切到那本书）或关闭（关闭状态在当前标签页内保留）；同一人物重分析后只保留最新一次提示。
- 后台任务完成时，档案只并入任务所属的那本书：在看 B 书时 A 书的人物分析完成，只会在后台提示里看到 A 书的书名，不会出现在 B 书的档案列表、标题数量或标签计数里；点“查看档案”才会切到 A 书所属的档案分组。
- 不同人物并发运行；同一 `bookId + 规范化 query` 或同一已保存 `profileId` 的任务在跑时再次点击只会返回原任务，不会重复调用模型。失败不覆盖已保存档案，重试会创建新任务。
- 任务只存在于 DSH Host 进程内：离开/返回插件页、切聊天、刷新浏览器都能继续或重连；彻底重启 DSH、卸载/重载插件会中断未完成任务（已完成并落盘的档案不受影响）。已打开的页面若在重启后继续轮询，会把状态快照里已不存在的旧运行中任务标为中断（`ANALYSIS_JOB_LOST`，提示重新点击“AI 分析”）并停止轮询，不会永远停在“正在分析”。最近 30 分钟内完成/失败的任务可被查询，运行中的任务不会被回收。

### 在聊天里使用

#### `epub_lookup`：先定位

- 在输入框输入 `/epub` 可显式引用技能，例如：`/epub 哈利第一次出场在哪里？`；直接问剧情问题也可触发模型调用工具。
- **精确/人物检索**：`query` 是人名、简称、关键短词，或直接引自书中的一段原文（最多约 6000 字）；与 `kind: "character" | "text" | "auto"` 搭配。原文优先精确匹配，找不到时对长引文按句子片段近似定位并给出 `coverage`。
- **口述情节的关键词候选**：`keywords: ["灯塔", "港口", "守夜人"]`（1–8 个短词）。工具只在允许范围内找这些词，以“同一原文窗口里命中的关键词越多、越稀有”给候选段落排序，返回 `matchedKeywords / missingKeywords / coverage / 预览`。关键词模式只是候选，不是语义检索，也不能在页面上单点跳转。
- **章节提示**：`chapter` 可传用户的章节原话（字符串，如 `"第3章"`、`"第三回"`、`"译后记"`、`"第一部 第3章"`、`"Chapter 12"`、`"第二部 第17章 雾港"`），也可传整数**目录单元号**（结果里的 `chapterNumber`）。工具会同时给出 `chapterResolution.status`（`matched / ambiguous / none`）、候选的 `chapterLabel`。重号标题（例如“第1章”可能匹配多个单元）会在全部可见候选内检索，并在结果里标出候选；若仍不能决定，应向用户确认。如果部分候选被阅读进度隐藏，工具仍保留 `ambiguous` 并标 `restrictedByProgress: true`，只列出当前进度内的候选，不会把可见的单个候选当成唯一匹配；此时 `epub_read_context` 会要求澄清，而不是自行选择。
- **范围回查**：`chapterRange: { from, to }` 是按**目录单元号**的闭区间（来自工具结果），可用来回查锚点前面的若干单元或后面的若干单元；不要传印刷章节号。
- **只给预览**：每条命中只带命中原词周围的小段上下文（`context` 默认 180，范围 0–600，前后各最多 600 字；`limit` 1–20）。`limit: 20` 是 20 个零散命中，不是 20 章连续正文。定位后要用 `epub_read_context` 读原文。
- 结果和聊天卡片带 `chapterLabel`、目录单元号、章内/全书位置，旧的可跳转的 `query` 模式仍在，“在插件中打开并定位”按钮会把用户带到原文定位页的相应位置。
- `book` 通常省略，默认用已保存的聊天当前书；只有明确要查另一本书时才传，本次有效且**不会切换当前书**。显式指定的另一本书若有自己的已保存进度，本次同样按它的进度限制；未保存过进度则视为不限。被「世界之声」会话绑定后规则不同，见下文。

#### `epub_read_context`：再读连续原文

`epub_lookup` 命中后，把命中里的 `chapterNumber`、`start`、`end` **原样**传给 `epub_read_context` 的 `chapter`、`start`、`end`：

```json
{
  "chapter": 9,
  "start": 42,
  "end": 46,
  "beforeChars": 2000,
  "afterChars": 3000,
  "chaptersBefore": 1,
  "chaptersAfter": 1,
  "maxChars": 16000
}
```

- **锚点窗口**：`start/end` 是命中原文偏移（0 起始、`end` 不含，与 `epub_lookup` 同口径）；不传就从所选章开头顺序读。`beforeChars` 默认 1600、`afterChars` 默认 2400（各 0–20000）。没有显式邻章时只返回锚点前后基础窗口，不会自动填满 `maxChars`；基础窗口超过 `maxChars` 会报 `CONTEXT_WINDOW_TOO_LARGE`，可减小前后字数或增大预算。
- **邻章预算扩展**：`chaptersBefore / chaptersAfter`（0–12）按目录单元把窗口连续扩展到前后章；预算不够时把剩余 `maxChars` 尽量均衡地补向两侧，一侧不够补另一侧。窗口不跨出请求的邻域，也不跨出阅读进度。
- **按章/范围**：`chapter` 可传人类章节提示或目录单元号；`chapterRange: { from, to }` 按目录单元顺序读取。无锚点时从最前的所选章开头往后读。
- **字数预算**：`maxChars` 默认 12000，范围 256–60000。它限制**本次返回的原文正文字数**，不包括章节标注；预算永远按字数而不是章数。
- **续读游标**：返回 `nextCursor` 时，下一次只传 `cursor`（可附 `book`、改 `maxChars`；如果上次是越过进度读取，还需 `allowAhead: true`），工具会从上次停下的字符位置继续，不重叠、不跳字。`cursor` 绑定书 ID、章节数、总字数、读取计划和进度边界；坏了、换了书或被进度裁剪后使用，会分别报 `CURSOR_INVALID` / `CURSOR_BOOK_MISMATCH` / `CURSOR_PROGRESS_CHANGED`。`cursor` 与其他定位参数同时传会报 `CURSOR_CONFLICT`。
- 返回值含 `chunks`（每块的 `chapterLabel`、章内 `from/to`、原文、`containsAnchor`）、`returnedChars`、`unreadBeforeChars`、`remainingAfterChars`、`nextCursor`、`anchor`、`primaryChapterLabel`、`clippedByProgress` 等。模型看到的文本用“目录单元 N / 章内第 x–y 字”标注，明确说明本次返回了多少、哪一侧没读、是否被进度截断。聊天里显示为紧凑的“EPUB 上下文读取”卡片，不把整段原文铺在卡片里。
- 无锚点读数万字的大单元（例如整卷合并为一个目录单元）时，用 `maxChars` + `nextCursor` 分段；一次抓整本或整章不设上限会被预算挡住。

#### 阅读进度与剧透边界

- 阅读进度保存在 `$DSH_HOME/epub-character-search/reading-context.json`，结构为 `{ schema: 1, activeBookId, progressByBook: { <书ID>: <目录单元号> } }`。`progressChapterLabel` 是只读派生显示字段。
- 进度限制聊天里的**原文检索和上下文读取**：命中、计数、预览、关键词候选、`epub_read_context` 的返回都不会越过保存的目录单元上界；扩展到邻章时在上界截断并在结果/卡片里标 `clippedByProgress`。当前范围内没查到就如实说明，不暗示后文。
- **`allowAhead: true`**：仅当用户在对话里明确要求查看/分析进度之后的内容（如“后面的几章也看”“可以剧透”）时，模型才可在对应的 `epub_lookup` 或 `epub_read_context` 调用中传它。返回值会带 `progressBypassed: true`，文本/卡片会说明已越过原进度。`nextCursor` 续读不会继承授权，必须由调用方再次明确传入。插件页面里的手动检索、原文定位和人物 AI 分析不受聊天进度限制。被「世界之声」绑定时，后文许可改由世界里的“允许查看后文（可能剧透）”开关决定，见下一小节。
- 已保存人物档案（姓名、别名、身份、外貌、衣着、性格、关系）**永远不受进度限制**。`epub_lookup` 的 `savedProfiles` 可独立返回匹配档案，`savedProfilesTotal` 是总数；档案可辅助理解，但情节结论要回到允许范围内的原文。
- `epub_reading_context` 的 `chapter`（`set_progress`）：**字符串**按人类章节提示解析，**整数**才是目录单元号。工具若报 `CHAPTER_AMBIGUOUS`，会带候选列表，应先问用户或先用关键词确认候选，再用具体的标题/目录单元号设置。`get` / `set_book` / `clear_progress` 与旧版兼容；返回的 `readingContext` 含 `progressChapter` 与 `progressChapterLabel`。

#### 被「世界之声」会话绑定

- 在「世界之声」的某个会话里打开输入区的 **“查书原文”** 开关后，世界之声宿主会把 `sessionId → { worldId, bookId, allowAhead }` 写入它拥有的 `$DSH_HOME/epub-world/session-bindings.json`，并在同目录写入宿主存活标记 `owner.json`（`{ schema:1, plugin:"dsh-epub-world", pid, instanceId, updatedAt }`）；取消选择世界、关闭开关或离开世界时自动清除绑定。本插件只读取这两份文件，从不写它们，也从不因绑定改动 `reading-context.json`、聊天当前书或全局阅读进度。只有 `owner.json` 的 `plugin` 为 `dsh-epub-world`、`pid` 等于当前宿主进程且 `instanceId` 非空时，本插件才采纳 `session-bindings.json`；世界之声停用/卸载、进程变化的旧残留或 `owner.json` 缺失/损坏时，会话自动退回普通“当前书”规则，旧绑定不会继续钉住会话。默认布局下绑定路径为 `$DSH_HOME/epub-world/session-bindings.json`；如世界之声用 `dataDir` 改了数据目录，请通过本插件配置项 `sessionBindingsFile` 指向同一个 `session-bindings.json`（或直接配置在 `config` 中）。若路径不一致，世界之声会在能力握手中报告 `binding_path_mismatch` 并禁用开关。
- 绑定生效时，`epub_lookup`、`epub_read_context` 和 `epub_reading_context` 按工具执行上下文的会话 ID 识别世界会话：默认书与唯一可查的书都是绑定书；传同一本书 ID 合法，传另一本书报 `SESSION_BOOK_LOCKED`，书已不在书库报 `SESSION_BOOK_MISSING`。`epub_reading_context` 的 `get` 会返回 `sessionBinding`；`set_book`、`set_progress`、`clear_progress` 报 `SESSION_READING_LOCKED`，请在普通聊天或插件页调整全局阅读记忆。普通聊天完全不受影响。
- 绑定会话使用**绑定书自己的**已保存阅读进度（来自 `progressByBook`，不要求它是聊天当前书）；这本书从未保存过进度时，工具不限制检索范围，并在返回值中标明“尚未保存阅读进度，本次不限制范围”。已保存人物档案始终不受进度限制。
- 是否允许查看后文由「世界之声」的 **“允许查看后文（可能剧透）”** 选项决定：关闭时即使工具调用里带了 `allowAhead: true` 也不会越过进度；开启时工具自动解除进度限制（`progressBypassed: true`、`progressAheadAllowedBy: "session"`），无需模型另传参数。`nextCursor` 续读仍受同一绑定约束。关闭“查书原文”后绑定立即失效。
- 本插件加载时会在 `$DSH_HOME/epub-character-search/capabilities.json` 发布能力标记，卸载/停用时撤销；内容含插件版本、宿主 `pid`、本次加载实例的 `instanceId`、`sessionBindingsFile`（实际读取的绑定文件绝对路径）以及 `features.sessionBookBinding` / `features.perBookProgress`。撤销时会核对 `version`、`pid` 与 `instanceId`，同进程同版本重载时旧实例的清理不会误删新实例发布的标记。世界之声只在标记存在、进程一致、两项 features 都为 `true`、版本主/次/修订号 ≥ `1.5.0`（`1.5.0-1` 预览版满足）且标记里的 `sessionBindingsFile` 与世界之声实际写入路径一致时显示并允许开启开关，因此旧版、已停用或配置错位的本插件不会被误判为支持绑定。

#### `/epub` 工作流

技能文案要求模型：先 `epub_lookup`（口述情节用 `keywords`；用户说第几章就原样传字符串 `chapter`）→ 查看候选和预览 → 用命中锚点 `epub_read_context` 读原文（先读锚点周围；需要时加邻章/继续 cursor）→ 需要时用 `chapterRange` 回查别处伏笔 → 再作答。回答要注明 `chapterLabel` 与章内位置、区分原文明确写到与推断；不能只凭 180–400 字预览就断言“作者隐瞒了什么”，也不能把没读到的范围当作全书没写。

## 书库与数据

每本书是书库根目录下的一个独立文件夹，可整体移动或备份：

```text
<书库根目录>/
  <书名>-<内容哈希前 8 位>/
    original.epub              原始 EPUB（按字节原样保存）
    book.json                  书目信息、内容哈希、导入时间、索引统计
    chapters.json              阅读顺序的章节清单（index/title/file/charCount/sourceHref）
    chapters/0001.txt …        提取出的章节纯文本
    index/search-index.json    可重建的本地索引（规范化文本、位置映射、倒排表）
    characters/<id>.json       该书的人物档案
```

- 书库文件夹内不保存书库根目录的绝对路径；整夹移动后重新设置根目录即可继续使用。
- `index/search-index.json` 完全由章节文本派生，删除或点击“重建索引”即可从 `chapters/` 恢复；索引缺失或损坏时检索会明确提示。
- 章节的人类标签（`chapterLabel`、`printedNumber`、`printedLabel`）与排序都是每次读取清单时从 `title` 派生，不另存状态；修改标题后重建索引即可刷新。
- 插件设置 `$DSH_HOME/epub-character-search/settings.json`、阅读记忆 `$DSH_HOME/epub-character-search/reading-context.json`、展示分类 `$DSH_HOME/epub-character-search/book-groups.json` 与能力握手标记 `$DSH_HOME/epub-character-search/capabilities.json` 独立于书库文件夹。能力握手标记是易失的运行状态，插件卸载或退出时撤销，不是用户数据；`sessionBindingsFile` / `dataDir` 可通过插件配置覆盖。`book-groups.json` 只记录每个书库根目录各自的分类名、书籍归属和列表/分类视图偏好，不是书库里的磁盘目录；切换书库不会把分类带到另一个书库，也不会丢掉原书库的归属。放入、移回、重命名或删除分类都不会移动或改写任何书库文件夹、EPUB、章节、索引、人物档案、聊天当前书或阅读进度。「世界之声」的会话绑定 `$DSH_HOME/epub-world/session-bindings.json` 与同目录 `owner.json` 由世界之声维护，本插件只读；自定义世界 `dataDir` 时需同步本插件 `sessionBindingsFile`。插件卸载/停用不会删除书库、索引、档案或阅读记忆。

## 实现概览

- `index.js`：DSH Host 入口。注册以 `/api/epub-character-search` 为前缀的私有同源页面接口（仅接受 DSH owner 请求、POST 与插件请求标识），挂载聊天工具和 `/epub` 技能，并在卸载时释放路由、任务和技能。
- `lib/host/library.js`：本地书库、EPUB 导入、检索、定位、阅读进度与持久化；还负责 `book-groups.json` 按书库根目录隔离的读取、旧格式迁移、严格校验和原子保存（独立于书库根目录）。
- `lib/host/epub.js`、`zip.js`：不依赖第三方包的 EPUB 解包、目录与章节提取。
- `lib/host/search-index.js`、`keyword-search.js`：规范化文本索引、人物/原文/片段定位与关键词候选排序；支持 `allowedChapters` 阅读范围过滤。
- `lib/host/chapter-map.js`：章节标签生成与人类章节提示解析；重号、部卷、无标题等只给候选，不猜测。
- `lib/host/context-window.js`：按字数预算的锚点/线性计划、邻章扩展与带校验的 `nextCursor` 编解码。
- `lib/host/analysis.js`、`analysis-jobs.js`：AI 档案的原文证据选择、提示词、引文核对，以及 Host 持有的后台任务表（去重、并发、状态查询与卸载清理）。
- `lib/host/agent.js`：三个聊天工具的参数校验、返回结构、卡片展示元数据与 `/epub` 技能注册。
- `lib/host/session-binding.js`：读取「世界之声」的会话绑定与宿主存活标记 `owner.json`、校验能力握手字段，以及 `capabilities.json` 的发布/撤销（含 `instanceId` 与 `sessionBindingsFile`）。
- `src/client/*` + `client.js`：页面源码与构建出的浏览器入口（`window.__ModuleLoader__.load`，ID 为 `@calye0414/dsh-epub-character-search`）。`client.js` 由 `python3 scripts/build-client.py` 从 `src/client/` 拼装，请勿只手改构建产物。
- `tests/*.mjs`：19 个无第三方依赖的自动化测试文件，使用合成 EPUB 测试夹具、临时目录与假模型适配器，不访问真实书库或外部模型。

## 开发与验证

仓库运行文件没有第三方依赖，也无需 `npm install`。开发机需要 Node.js 20+；重建浏览器入口还需要 Python 3（只用标准库）。

```bash
# 1. 修改 src/client/ 后重建浏览器入口
python3 scripts/build-client.py

# 2. 运行全部功能测试（19 个测试文件，临时目录内隔离运行）
node scripts/test-functional.mjs

# 3. 校验清单、文档、元数据、图标、入口语法/导入与运行文件清单
node scripts/validate.mjs

# 4. 本地预构建发布附件（结构与 CI 相同）
node scripts/build-release.mjs --out dist/local-check
```

`npm test` 等同于 `node scripts/validate.mjs`，`npm run test:functional` 运行功能测试，`npm run build:client` 重建客户端入口。`dist/` 已被忽略，不会进入版本提交或安装归档。

推送 `main` 或发起 Pull Request 时，[Validate plugin](.github/workflows/validate.yml) 会校验清单、重建并比对 `client.js`、运行功能测试，再冒烟打包。推送 `vX.Y.Z` 标签时，[Release](.github/workflows/release.yml) 会重新校验并构建安装包、README、CHANGELOG、LICENSE、发布说明、manifest 与 `SHA256SUMS.txt`，由 GitHub Actions 创建 Release。已公开的标签与 Release 不可覆盖；发布失败时需提升版本号再试。

## 兼容性

- **DSH**：`package.json` 的 `engines.dsh` 为 `*`，**不限制 DSH 版本**：DSH 在安装与加载时不会再因客户端版本更新而拒绝本插件。此前写死的 `^0.3.0-rc.5` 是插件发布时自行声明的范围，并非 DSH 0.4 出现了真实接口不兼容；核对 DSH `0.4.0-rc.2` 的升级项后，本插件使用的 Host 路由、工具注册、模型服务与 Client 接口均未被破坏性变更涉及。本版本已在 DSH `0.4.0-rc.2` 上通过功能测试、插件校验与发布预构建；更高版本如出现真实接口变化，再按实际不兼容项适配。
- **Node.js**：清单校验、发布构建与测试脚本要求 Node.js 20 或更高版本。插件运行时不要求用户另装 npm 依赖；浏览器入口由 DSH 页面提供 React，不携带重复的 React 运行时。
- **构建工具**：仅重建 `client.js` 时需要 Python 3；发布归档已包含构建好的 `client.js`，安装与使用不需要 Python。
- **发布校验范围**：本仓库的校验脚本与 Release 校验确认清单、文档、测试、归档结构、校验和及源码提交绑定；它们不等于在某个 DSH Profile 中的实际安装与界面验收。安装前请以当前 DSH 版本和实际页面体验为准。

### 已知边界

- 人物检索、关键词候选与原文定位是本地字面/片段匹配，不是语义或向量检索；关键词模式不保证同音错字命中，可换词重试。
- 未实现删除书籍/档案的页面操作、外部阅读器跳转、语义/向量检索、跨书联邦检索；部卷没有父子映射。
- 后台分析只存在于当前 DSH Host 进程内，不是跨进程持久化队列；彻底重启 DSH 或重载插件会中断未完成任务并提示重试。
- 同一人物在跑时按 `bookId + 规范化 query` 或已保存 `profileId` 去重；尚无档案时用两个不同别名同时分析，可能各调用一次模型并写同一档案 ID。单个模型请求若被外部服务永久挂起，任务会保持运行中，直到模型返回或插件卸载。

## 安全与隐私

- **本地数据**：书库、原文、索引、人物档案、设置和阅读进度都写入你指定的本机目录或 `$DSH_HOME/epub-character-search/`，不上传到插件作者的服务器，也不收集遥测。书库与档案不会因卸载插件而被删除；如需彻底清除，请在卸载后自行删除对应目录。
- **模型调用边界**：本地检索、原文定位、章节解析、关键词候选与上下文读取本身不调用模型。只有你点击“AI 分析”时，插件才通过 DSH 的模型服务使用当前默认模型与凭据，并把为分析选出的原文证据发送给该模型服务；请同时遵守你所用模型服务商的数据处理条款。插件不读取、不保存 API Key。
- **聊天工具**：三个工具都读取本地书库数据，并在有「世界之声」会话绑定时只读该会话绑定；`epub_reading_context` 的 `set_book` / `set_progress` / `clear_progress` 在普通会话会写入本地阅读记忆，在世界绑定会话会被拒绝。它们不访问外网，也不自行调用模型。
- **页面接口**：仅注册在 DSH 现有 Web 服务内，检查 owner 身份、POST 方法与插件请求标识；没有独立监听端口。
- **公开仓库卫生**：仓库不包含凭据、个人书库、本机绝对路径或真实书籍原文；测试夹具为合成 EPUB。请勿在 Issue、PR 或提交中附带个人 EPUB、访问令牌、API Key 或未授权素材。

## 更新日志

每个版本的变更见 [CHANGELOG.md](CHANGELOG.md)，已发布版本与安装包见 [GitHub Releases](https://github.com/caLye0414/dsh-epub-character-search/releases)。

## 许可证

本插件采用 [MIT License](LICENSE)，版权归 caLye0414 所有。
