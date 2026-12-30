/**
 * Agent-facing access to the local EPUB library. Lookup tools only read the
 * local index/profiles; reading-context tools persist the active book and
 * chapter progress under the plugin data directory. No tool calls a model.
 */
import { AppError, clamp } from './util.js'
import { buildChapterOutline, resolveChapterHint } from './chapter-map.js'
import {
  CONTEXT_LIMITS, advancePlan, buildAnchoredPlan, buildLinearPlan, decodeCursor, encodeCursor,
} from './context-window.js'

export const LOOKUP_TOOL_NAME = 'epub_lookup'
export const READ_TOOL_NAME = 'epub_read_context'
export const CONTEXT_TOOL_NAME = 'epub_reading_context'
export const LOOKUP_SKILL_NAME = 'epub'

const LOOKUP_PARAMETERS = {
  type: 'object',
  properties: {
    query: {
      type: 'string',
      description: '要检索的人名、简称、短关键词，或直接引自书中的一段原文。一次只放一个名称/关键词或一段原文；原文片段最多约 6000 字符。用 keywords 做口述情节定位时可以省略 query。',
    },
    keywords: {
      type: 'array',
      items: { type: 'string' },
      minItems: 1,
      maxItems: 8,
      description: '口述情节里保留下来、可能在原文原样出现的 1–8 个短关键词（人名、地点、物品、动作等）。与单个 query 不同：它会在同一段文字里比较命中关键词的覆盖率和稀有度，返回候选段落供你核对，而不是把多个词简单拼起来搜。适合语音转文字后的模糊回忆；真实原文引文仍用 query。',
    },
    kind: {
      type: 'string',
      enum: ['auto', 'character', 'text'],
      description: 'character 表示想查人物出场，插件页面会打开人物检索（首次/前10次与 AI 分析）；text 表示查关键词、原文片段或剧情线索，页面会打开原文定位。auto 会自动判断。',
    },
    book: {
      type: 'string',
      description: '可选书名、作者或书库 ID。通常省略：省略时使用已经保存的聊天当前书籍；如果本会话已由世界之声绑定一本书，则自动使用那本书且不能传入其他书。只有用户明确要求查另一本书时才传入，这样做只影响本次查询，不会切换当前书籍。',
    },
    limit: {
      type: 'integer',
      description: '最多返回多少条原文命中，默认 8，范围 1–20。只查首次出场可填 1，查看前 10 次出场填 10。',
    },
    context: {
      type: 'integer',
      description: '每条命中返回前后多少字的原文上下文，默认 180，范围 0–600。回答剧情问题时建议 180–400。',
    },
    chapter: {
      anyOf: [{ type: 'string' }, { type: 'integer' }],
      description: '只查某一章时使用。字符串按“人类章节提示”解析：把用户说的章节原话传进来，如“第3章”“第三回”“第一部 第3章”“译后记”“Chapter 12”。整数表示目录单元号（从 1 起，即结果里的 chapterNumber），不是印刷章节号。如果提示对应多个目录单元，会在全部候选内检索并标出候选；拿不准时把候选告诉用户确认。',
    },
    chapterRange: {
      type: 'object',
      properties: {
        from: { type: 'integer', minimum: 1 },
        to: { type: 'integer', minimum: 1 },
      },
      required: ['from', 'to'],
      additionalProperties: false,
      description: '按目录单元号的前后范围回查（闭区间，1 起，整数值来自工具结果里的 chapterNumber）。例如锚点在目录单元 30，想回查前一章到后两章可传 {from:28,to:32}；不要传印刷章节号。与 chapter 互斥。',
    },
    allowAhead: {
      type: 'boolean',
      description: '默认 false：遵守已保存的阅读进度，不检索进度之后的内容。只有当用户在对话中明确要求查看/分析进度之后的内容（例如“后面的也看”“可以剧透”）时才传 true；不要自行猜测授权。若本会话已由世界之声绑定，是否允许越过进度由该会话的“允许查看后文”开关决定，这个参数不生效。',
    },
  },
  required: [],
  additionalProperties: false,
}

const LOOKUP_DESCRIPTION = [
  '在 DSH 本地 EPUB 书库中检索原文，只查本地索引、不调用 AI、不产生检索模型调用。',
  '默认使用已经保存的聊天当前书籍，并遵守当前阅读进度：只返回当前进度及之前的原文，之后内容不会检索；已保存人物档案不受进度限制。用户明确要求查看后文时才可传 allowAhead:true。',
  '如果本会话已由世界之声开启“查书原文”，会自动固定到该世界对应的书，并按那本书自己的阅读进度（或该会话的“允许查看后文”开关）限制范围；普通聊天不受影响。',
  '两种定位：① query 查一个人名、短词或书中原句；② keywords 传口述情节里几个可能在原文出现的短词，在同一段内按覆盖率和稀有度返回候选段落。适合“第几章 + 口述剧情”的模糊回忆。',
  'chapter 可传用户的章节原话（如“第3章”“译后记”“第一部 第3章”）或目录单元号整数；chapterRange 用结果里的目录单元号做前后范围回查。注意“目录单元号”≠书上印刷的章节号，工具会同时给出 chapterLabel 与候选。',
  '这是定位工具：每条命中只是命中词周围的一小段预览（默认前后各 180 字，最多各 600 字）。定位后要做情节理解，请用命中里的 chapterNumber/start/end 调用 epub_read_context 读取连续原文，再作答。',
  '返回书名、章节标签、目录单元号、原文偏移、预览、已保存人物档案；请以读到的原文为书证。',
].join('')

const READ_PARAMETERS = {
  type: 'object',
  properties: {
    book: {
      type: 'string',
      description: '可选书名、作者或书库 ID。省略时使用聊天当前书籍；如果本会话已由世界之声绑定一本书，则固定使用那本书且不能传入其他书；不切换当前书籍。',
    },
    chapter: {
      anyOf: [{ type: 'string' }, { type: 'integer' }],
      description: '要读的单章：字符串原样传用户的章节提示（如“第3章”“译后记”“第一部 第3章”），整数是目录单元号（1 起，来自命中里的 chapterNumber）。与 chapterRange 互斥。',
    },
    chapterRange: {
      type: 'object',
      properties: {
        from: { type: 'integer', minimum: 1 },
        to: { type: 'integer', minimum: 1 },
      },
      required: ['from', 'to'],
      additionalProperties: false,
      description: '按目录单元号顺序读取一段范围（含两端，来自工具结果里的 chapterNumber）。例如读某章的前后文可用锚点章号加减若干。',
    },
    start: {
      type: 'integer',
      minimum: 0,
      description: '可选锚点：epub_lookup 命中的原文起始偏移 start（0 起始，直接照抄，勿自己换算）。传了 start 就围绕锚点返回窗口；不传就从所选章开头顺序读取。',
    },
    end: {
      type: 'integer',
      minimum: 0,
      description: '可选锚点结束偏移 end（exclusive，照抄命中的 end）。仅与 start 同用。',
    },
    beforeChars: {
      type: 'integer',
      minimum: 0,
      maximum: 20000,
      description: '围绕锚点时，锚点前至少/重点取多少原文（默认 1600）。有邻章预算时可能向更早处继续扩展。',
    },
    afterChars: {
      type: 'integer',
      minimum: 0,
      maximum: 20000,
      description: '围绕锚点时，锚点后至少/重点取多少原文（默认 2400）。有邻章预算时可能向更后处继续扩展。',
    },
    chaptersBefore: {
      type: 'integer',
      minimum: 0,
      maximum: 12,
      description: '围绕锚点向前的邻章数（按目录单元，默认 0）。有锚点时会用剩余预算连续扩展到前面的章节/章尾；无锚点时从更前的章开始顺序读。',
    },
    chaptersAfter: {
      type: 'integer',
      minimum: 0,
      maximum: 12,
      description: '围绕锚点向后的邻章数（按目录单元，默认 0）。会与向前扩展一起按字数预算分配，不保证整章全文；剩余用 nextCursor 续读。',
    },
    maxChars: {
      type: 'integer',
      minimum: 256,
      maximum: 60000,
      description: '本次最多返回的原文正文字数（不含标注），默认 12000。预算按字数而不是章数计；一次别看太多，先读关键场景，必要时再续读。',
    },
    cursor: {
      type: 'string',
      description: '上次 epub_read_context 返回的 nextCursor，原样传回即可从停下的位置继续读；续读时只传 cursor（可加 book/maxChars/allowAhead），不要同时传章节或锚点参数。',
    },
    allowAhead: {
      type: 'boolean',
      description: '默认 false，读取也遵守聊天阅读进度。只有当用户明确要求查看/分析进度之后的内容（例如“后面的几章也看”“可以剧透”）时才传 true。若本会话已由世界之声绑定，是否允许越过进度由该会话的“允许查看后文”开关决定，这个参数不生效。',
    },
  },
  required: [],
  additionalProperties: false,
}

const READ_DESCRIPTION = [
  '从本地 EPUB 读取连续原文，供定位后的细读。不调用模型；只返回原文和范围标注。',
  '用法：先用 epub_lookup 找到锚点，再把它的 chapterNumber（作为 chapter）、start/end 原样传来，并可设 beforeChars/afterChars、chaptersBefore/chaptersAfter、maxChars。返回结果包含带目录单元与章内字位置的原文块、本次字数、未读前后字数，以及 nextCursor。',
  '没有锚点时：传 chapter 从章首顺序读，或传 chapterRange 读一段目录单元。返回的 nextCursor 用于继续同一段读取，不要自己计算偏移。',
  '默认遵守阅读进度；用户明确允许看后文时才传 allowAhead:true。不要把“定位小预览”当完整上下文；做“作者为什么这样写/埋了什么”之类分析前，至少读锚点周围原文，需要时再读邻章或回查别处。',
].join('')

const CONTEXT_PARAMETERS = {
  type: 'object',
  properties: {
    action: {
      type: 'string',
      enum: ['get', 'set_book', 'set_progress', 'clear_progress'],
      description: 'get 查看当前聊天书籍与阅读进度；set_book 切换并记住当前书；set_progress 设置当前书读到的位置；clear_progress 清除当前书的进度限制。',
    },
    book: {
      type: 'string',
      description: '仅 set_book 使用：书名、作者或书库 ID。',
    },
    chapter: {
      anyOf: [{ type: 'string' }, { type: 'integer' }],
      description: '仅 set_progress 使用：用户读到哪。字符串按人类章节提示处理（如“第3章”“译后记”）；整数是目录单元号（从 1 起，工具结果的 chapterNumber/progressChapter），不是印刷章节号。用户说的“我现在读到第3章”请优先传字符串“第3章”，以免与目录单元混用；有歧义时会返回候选让你澄清。',
    },
  },
  required: ['action'],
  additionalProperties: false,
}

const CONTEXT_DESCRIPTION = [
  '查看或设置聊天检索使用的当前 EPUB 书籍和阅读进度，设置保存在本机并在重启、换会话后继续生效。',
  '用户说“切换到某本书/以后聊天都查某本书”时调用 set_book；说“我现在读到第 N 章/只看到第 N 章”时调用 set_progress；说“取消进度限制/现在可以查全书”时调用 clear_progress；问当前在看哪本书或读到哪时调用 get。',
  '进度只限制聊天里的原文检索与上下文读取：读到某个目录单元就包含它，隐藏之后内容；人物档案搜索不受进度限制。set_progress 的字符串按用户的人类章节提示解析，整数才是目录单元号；若提示有歧义，先问用户具体是哪一处。',
].join('')

const SKILL_DESCRIPTION = '通过 DSH 本地 EPUB 书库静默检索原文并按需读取连续上下文：支持人类章节提示、口述关键词候选、前后邻章与续读；可记住当前书籍和阅读进度，保护进度后剧透（人物档案不受限）。'

const SKILL_CONTENT = [
  '# EPUB 本地书库定位、上下文阅读与阅读记忆',
  '',
  '当用户提到 EPUB 人物检索、书库、书中人物、原文定位，或者要求回答、理解、分析书中情节时，用本地工具查原文，再用读到的原文或人物档案作答。用户也可以用 `/epub` 显式引用本技能。定位与取文只读本地索引和章节文本，不调用检索模型；不要在回答里说“我调用了 AI 搜索”。',
  '',
  '## 三个工具的分工',
  '',
  '- `epub_lookup`：**定位**。`query` 用于人名、简称、短词或书中原句；`keywords`（1–8 个短词）用于口述情节的候选段落排序，同一窗口命中的关键词越多、越稀有越靠前。可加 `chapter`（人类章节提示或目录单元号）或 `chapterRange`（目录单元范围）。它每条只返回命中词附近的预览（默认前后各 180 字，最多各 600 字），不是完整上下文。',
  '- `epub_read_context`：**读出连续原文**。先用 `epub_lookup` 拿锚点，再把命中里的 `chapterNumber`、`start`、`end` 原样传给 `epub_read_context` 的 `chapter`、`start`、`end`。可设 `beforeChars/afterChars`、`chaptersBefore/chaptersAfter`、`maxChars`；返回含目录单元/章内字位置的原文块、本次字数、未读字数和 `nextCursor`。要理解“作者为什么这样写、这里隐瞒了什么”，必须读原文，不能只凭预览。',
  '- `epub_reading_context`：查看或保存聊天当前书籍与阅读进度。',
  '',
  '## 章节号：不要混用',
  '',
  '- 结果里的 `chapterNumber` 是**目录单元号**（EPUB 提取出的阅读顺序，从 1 起）；`progressChapter` 也是这个口径。它不等于书上印刷的章节号：例如某本书里标题为“1”的条目可能是目录单元 9，而“第1章”也可能对应多个目录单元。',
  '- 用户说“第3章”“第三回”“译后记”时，把用户的章节原话作为**字符串**传给 `chapter`（如 `chapter: "第3章"`），让工具从标题/印刷章节号解析；只有要把结果里的章号当整数传时，才是目录单元号（如 `chapter: 9`）。不要把用户说的“第3章”直接传成整数 3。',
  '- 工具给的 `chapterLabel`（如“目录单元 9 · 第1章”）才是给用户看的规范标签。回答引用时用它或标题，不要把目录单元号写成“第 N 章”。',
  '- 章节提示返回多个候选时：先用关键词在这些候选章里查哪一处有命中；仍不能确定就把候选标签告诉用户，问是哪一个（可请用户提供附近人物、章节标题或更早/更晚的位置）。不要偷偷选一个。若 `chapterResolution.restrictedByProgress` 为 true，表示当前进度内只列出了部分可见候选，不能把它当成唯一匹配；`epub_read_context` 会拒绝这种歧义读取，应先请用户确认，或仅在用户明确授权后带 `allowAhead:true` 重新检查。',
  '',
  '## 当前书籍与阅读进度（持久生效）',
  '',
  '- 聊天有一份存在本机的阅读记忆：当前书籍 + 每本书的阅读位置。普通查询**默认省略 `book`**，会自动使用当前书籍，不必每次问是哪本书。',
  '- 用户说“以后查/切换到《某本书》”“当前书换成…”：调用 `epub_reading_context`，`action: "set_book"`，`book` 传书名关键词、作者或书库 ID；成功后确认切换结果。',
  '- 用户说“我现在读到第 N 章”“只读到第 N 章”：调用 `epub_reading_context`，`action: "set_progress"`，把用户说的章节提示作为**字符串**传 `chapter`（如 `"第3章"`）。工具若报歧义，把候选标签告诉用户并请其确认；确认后可用候选的整数目录单元号重新设置。成功后确认“《书名》读到的位置是 <chapterLabel>，聊天只检索该目录单元及之前”。',
  '- 用户说“取消进度限制/读完整本了/后面也可以查”：调用 `action: "clear_progress"`。问当前是哪本书或进度时用 `action: "get"`。',
  '- 用户没有明确要求时不要修改进度或当前书。未设置当前书且书库有多本书时，列出候选让用户选，再 `set_book`。',
  '- 进度限制聊天的**原文检索和上下文读取**：命中、计数、预览、`epub_read_context` 返回的原文都不会越过已保存的目录单元上界。不要暗示或透露进度之后可能有什么；当前范围内没查到就如实说明。只有用户明确要求查看/分析进度之后的内容（例如“后面的几章也看”“可以剧透”）时，才在对应的 `epub_lookup` / `epub_read_context` 调用中传 `allowAhead: true`，并向用户说明已越过原进度读取；不要自行把任何提问都当作授权。`nextCursor` 续读仍要遵守同一规则（若之前有授权，续读时也需带 `allowAhead: true`）。',
  '- 插件页面里的手动检索、原文定位和人物 AI 分析不受这个聊天进度限制。',
  '- 已保存人物档案（姓名、别名、身份、外貌、衣着、性格、关系）**不受阅读进度限制**。`epub_lookup` 的 `savedProfiles` 可独立返回匹配档案；人物档案可以拿来辅助判断，但情节结论要回到当前允许范围内的原文。',
  '',
  '## 会话被世界之声绑定一本书时（“查书原文”）',
  '',
  '- 如果系统提示或工具结果说明本会话已由世界之声绑定一本书，则 `epub_lookup`、`epub_read_context` **自动使用那本书**，不需要传 `book`；不要改用其他书，传其他书会被拒绝（`SESSION_BOOK_LOCKED`）。这只是本会话的固定书，不会修改普通聊天的当前书籍。',
  '- 绑定会话按**那本书自己的已保存阅读进度**限制原文检索与上下文读取，不是按普通聊天当前书的进度。是否允许越过进度由用户在世界之声输入区的“允许查看后文（可能剧透）”开关决定；在绑定会话里传 `allowAhead` 不会生效，不要试图用它绕过，也不要暗示未开放范围内的内容。',
  '- 绑定会话里不要调用 `epub_reading_context` 的 `set_book`、`set_progress`、`clear_progress`（会被拒绝，`SESSION_READING_LOCKED`）。需要换书或调整进度时，请用户到 EPUB 人物检索页面操作，或关闭世界之声的“查书原文”。`get` 可以查看，但普通聊天的阅读记忆不代表本会话的固定书。',
  '- 绑定书若暂时在书库中找不到（`SESSION_BOOK_MISSING`），如实告诉用户并请其检查书库；不要悄悄回退到普通聊天的当前书籍。',
  '',
  '## 定位与阅读流程',
  '',
  '1. **人物出场**：`kind: "character"`，`query` 为人名/简称/别名；首次用 `limit: 1`，前 10 次用 `limit: 10`，`context` 160–300。',
  '2. **口述情节 + 可选章节提示**：从用户描述里提取 1–5 个很可能在原文原样出现的短关键词（人名、地点、物品、动作），调用 `epub_lookup`：`kind: "text"`，传 `keywords: [...]`，用户若说了章节就加 `chapter: "第3章"` 这样的原话，`limit` 可设 3–5。先看 `chapterResolution`（候选/歧义/未匹配）和各候选的 `matchedKeywords`、`chapterLabel`、预览，确定最可能的一段。没找到就换更短、更独特或同义的关键词（语音错字优先试同音/别名）重试；不要拿整句自然语言问题直接当 query，也不要把很多无关词堆进 keywords。关键词候选只是定位候选，不是结论。',
  '3. **原文引文**：把原句作为 `query`（单次最多约 6000 字），`kind: "text"`；精确找不到时会按句子片段近似定位并报匹配度——此时说明是近似位置，并用 `epub_read_context` 核对。',
  '4. **读到锚点附近**：用最可信命中的 `chapterNumber`、`start`、`end` 调 `epub_read_context`（例如 `beforeChars: 2000, afterChars: 3000`，或省略用默认 1600/2400），确认命中与场景。',
  '5. **需要更多上下文**：保留同一锚点，加 `chaptersBefore: 1–2`、`chaptersAfter: 1–2` 和更大的 `maxChars`（常用 12000–20000），工具会在预算内连续扩展到邻章；也可以再单独读某一整章（只传 `chapter`，不传 `start`）或 `chapterRange`。返回 `nextCursor` 时，下一次只传 `cursor` 和 `book`（可改 `maxChars`）续读。不要臆造偏移或把未返回的部分当作没写。',
  '6. **回查伏笔/别处线索**：从锚点提取 1–3 个关键人名/物品/动作，用 `epub_lookup` 配 `chapterRange`（目录单元号，如前置章节范围或后文章节范围；全书有 `book.chapterCount` 个目录单元）或 `keywords` 找别处出现；对候选再用 `epub_read_context` 读前后文。邻近章节不够时，远距离回查很重要。只查过某个范围时，不要断言“全书只有这里写过”。',
   '7. 只有用户明确说“查另一本书里的…”才传 `book`（绑定会话除外：固定书不能换）；这不会切换当前书，必要时提醒用户当前书未变。',
  '',
  '## 回答要求',
  '',
  '- 直接回答用户想知道的，不要把每个工具调用逐条复述给用户。',
  '- 剧情理解要先有原文证据再下结论；区分“原文明确写到”与“根据原文的推断”，并注明 `chapterLabel`、章内字位置或关键原句。没读到证据时直说当前阅读进度/已读范围内没有找到或尚未核实，不要编造情节，也不要把节选里没出现说成全书没写。',
  '- 说明你实际查看了哪些范围（如“读了该段落前后约 5000 字及前后各一章”）；如果只是近似定位、候选或未读部分，明确说明不确定性。若存在多个候选锚点，先核对再选，不要混淆。',
  '- 聊天里的检索卡片会显示书名、查询词、章节和预览，并有“在插件中打开并定位”按钮；上下文读取卡片会显示读取的章节与字数。需要时提醒用户点击卡片查看。',
].join('\n')

function chapterLabel(hit) {
  if (typeof hit.chapterLabel === 'string' && hit.chapterLabel.trim()) return hit.chapterLabel
  const title = typeof hit.chapterTitle === 'string' ? hit.chapterTitle.trim() : ''
  if (!title) return `目录单元 ${hit.chapterNumber}`
  if (/^第\s*[0-9０-９零〇一二三四五六七八九十百千两]+\s*[章节回卷篇部]/.test(title)
    || /^(chapter|ch\.?)\s*\d+/i.test(title) || /^\d+\s*[.、:：]/.test(title)) {
    return `目录单元 ${hit.chapterNumber} · ${title}`
  }
  return `目录单元 ${hit.chapterNumber} · 「${title}」`
}

function formatPreview(preview) {
  const match = typeof preview?.match === 'string' ? preview.match : ''
  const shown = match.length > 160 ? `${match.slice(0, 80)} … ${match.slice(-80)}` : match
  return `${preview?.beforeTruncated ? '…' : ''}${preview?.before || ''}【${shown}】${preview?.after || ''}${preview?.afterTruncated ? '…' : ''}`
}

/** Keep chat-card metadata small while preserving enough source text to preview the jump. */
function compactPreviewForMeta(preview) {
  const before = String(preview?.before || '')
  const match = String(preview?.match || '')
  const after = String(preview?.after || '')
  const maxBefore = 56
  const maxMatch = 96
  const maxAfter = 80
  const shownMatch = match.length > maxMatch ? `${match.slice(0, 62)} … ${match.slice(-24)}` : match
  return {
    before: before.length > maxBefore ? before.slice(-maxBefore) : before,
    beforeTruncated: Boolean(preview?.beforeTruncated) || before.length > maxBefore,
    match: shownMatch,
    after: after.length > maxAfter ? after.slice(0, maxAfter) : after,
    afterTruncated: Boolean(preview?.afterTruncated) || after.length > maxAfter,
  }
}

/** Model-facing summary of the persistent chat reading context. */
export function renderReadingContextValue(value) {
  const context = value.readingContext
  const lines = []
  if (value.sessionBinding) {
    lines.push(`【本会话已绑定】世界之声的“查书原文”已把本会话固定到一本书（书库 ID：${value.sessionBinding.bookId}）。epub_lookup 与 epub_read_context 自动使用这本书，按它自己的已保存阅读进度限制；${value.sessionBinding.allowAhead ? '本会话已开启“允许查看后文（可能剧透）”' : '本会话未允许查看后文'}。这本书不受下面“聊天当前书籍”影响，也不能通过 epub_reading_context 修改。`)
    lines.push('')
  }
  const progressLabel = (book) => book.progressChapterLabel || (book.progressChapter ? `目录单元 ${book.progressChapter}` : '')
  if (!context.activeBook) {
    lines.push('尚未设置聊天当前书籍。')
    if (Array.isArray(context.books) && context.books.length > 0) {
      lines.push('书库里的书：')
      for (const book of context.books) lines.push(`- 《${book.title}》 [${book.id}]${book.progressChapter ? ` · 已存进度 ${progressLabel(book)}` : ''}`)
      lines.push('请先调用 set_book 选择一本书。')
    }
    return lines.join('\n')
  }
  lines.push(`聊天当前书籍：《${context.activeBook.title}》（书库 ID：${context.activeBook.id}）`)
  if (context.progressChapter) {
    lines.push(`阅读进度：已读到 ${progressLabel(context)}（共 ${context.activeBook.chapterCount} 个目录单元）。聊天原文检索与上下文读取只返回目录单元 1–${context.progressChapter}（包含该单元），之后的目录单元不参与；人物档案不受进度限制。`)
  } else {
    lines.push(`阅读进度：未设置限制，聊天可检索全书 ${context.activeBook.chapterCount} 个目录单元的原文与人物档案。`)
  }
  if (!context.explicit) lines.push('当前书库只有这一本书，已自动作为聊天当前书籍；可用 set_book 显式保存。')
  if (value.action === 'set_book') lines.push('已切换并记住当前书籍，之后聊天默认查这本书，直到再次切换。')
  if (value.action === 'set_progress') lines.push(`已记住阅读进度：${progressLabel(context)} 及之前的目录单元可在聊天中检索与读取。`)
  if (value.action === 'clear_progress') lines.push('已清除当前书籍的进度限制，聊天可检索全书；人物档案仍可检索。')
  if (Array.isArray(context.books) && context.books.length > 1) {
    lines.push('书库里的书：')
    for (const book of context.books) {
      lines.push(`- 《${book.title}》 [${book.id}]${book.id === context.activeBookId ? '（当前）' : ''}${book.progressChapter ? ` · 已存进度 ${progressLabel(book)}` : ''}`)
    }
  }
  return lines.join('\n')
}

function chapterResolutionSummary(resolution) {
  if (!resolution) return null
  const hint = String(resolution.hint ?? '')
  const candidates = Array.isArray(resolution.candidates) ? resolution.candidates : []
  if (resolution.status === 'matched' && candidates[0]) {
    return `章节提示“${hint}”定位到 ${candidates[0].chapterLabel}。`
  }
  if (resolution.status === 'ambiguous') {
    const labels = candidates.map((item) => item.chapterLabel).join('；')
    if (resolution.restrictedByProgress) {
      return `章节提示“${hint}”在当前阅读进度内只列出 ${candidates.length} 个候选：${labels}。该提示可能还有其他匹配不在可见范围，不能仅凭此确认；已在当前可见候选内检索。若需更精确，请向用户确认是否就是这一处，或改用具体的目录单元号。`
    }
    return `章节提示“${hint}”匹配 ${resolution.totalCandidates ?? candidates.length} 个目录单元：${labels}。已在全部候选内检索；若命中仍不能判断是哪一处，请向用户确认（可提供标题或附近人物）。`
  }
  if (resolution.note) return `章节提示“${hint}”：${resolution.note}`
  return `章节提示“${hint}”没有匹配到目录单元。可以换用章节标题里的独特字词、印刷章节号，或直接传目录单元号。`
}

function progressBypassedLine(value) {
  const stored = value?.progressStored ?? value?.readingContext?.progressChapter
  const label = value?.progressStoredLabel || (stored ? `目录单元 ${stored}` : '')
  if (value?.progressAheadAllowedBy === 'session') {
    return `本会话已开启“允许查看后文（可能剧透）”，本次越过已保存的阅读进度${label ? `（原进度：${label}）` : ''}，可检索/读取进度之后的内容。`
  }
  return `已按用户明确要求越过已保存的阅读进度${stored ? `（原进度：目录单元 ${stored}）` : ''}，本次可检索/读取进度之后的内容。`
}

/** Say which book a tool call actually used, and whether it changed the global active book. */
function sourceLine(value) {
  if (value?.sessionBinding) {
    return `本次使用本会话“查书原文”绑定的书《${value.book.title}》（书库 ID：${value.book.id}）；聊天当前书籍没有改变。`
  }
  if (value?.readingContext && value.book.id === value.readingContext.activeBookId) {
    return '本次使用已保存的聊天当前书籍。'
  }
  return '本次显式指定了另一本书；聊天当前书籍没有改变。'
}

/** Human/model-readable rendering of one lookup result. */
export function renderLookupValue(value) {
  const lines = []
  lines.push(`【EPUB 本地索引】《${value.book.title}》｜书库 ID：${value.book.id}`)
  lines.push(sourceLine(value))
  if (value.progressApplied) {
    lines.push(`阅读进度限制：当前只检索目录单元 1–${value.progressApplied}（含）的原文，之后的内容不参与本次聊天检索。人物档案不受限制。`)
  } else if (value.progressBypassed) {
    lines.push(progressBypassedLine(value))
  } else if (value.sessionBinding) {
    lines.push('阅读进度：这本书尚未保存阅读进度，本次不限制检索范围。人物档案始终不受限制。')
  }
  if (value.chapterScope?.kind === 'range') {
    lines.push(`章节范围：目录单元 ${value.chapterScope.from}–${value.chapterScope.to}（含两端）${value.chapterScope.clippedByProgress ? '；再往后的范围被当前阅读进度截断' : ''}。`)
  }
  const scopeLine = chapterResolutionSummary(value.chapterResolution)
  if (scopeLine) lines.push(scopeLine)
  const shortQuery = (value.query || '').length > 160 ? `${value.query.slice(0, 160)}…` : (value.query || '')
  if (value.mode === 'keywords') {
    lines.push(`关键词：${(value.keywords || []).map((word) => `“${word}”`).join('、')}`)
  } else {
    lines.push(`查询：${shortQuery}`)
  }
  if (Array.isArray(value.matchedProfiles) && value.matchedProfiles.length > 0) {
    const names = value.matchedProfiles.map((profile) => profile.aliases?.length ? `${profile.name}（别名：${profile.aliases.join('、')}）` : profile.name).join('；')
    lines.push(`已匹配已保存人物档案，并同时检索其姓名与别名：${names}`)
  }
  if (value.hits.length === 0) {
    if (value.mode === 'keywords') {
      lines.push(`关键词候选没有命中（${(value.keywords || []).join('、')}）。`)
      lines.push('可以删去太常见的词、改用更短或更独特的原文词重试；如果用户给了章节，核对 chapter 提示有没有写错。候选只是定位，不要据此编造原文。')
    } else {
      lines.push(`原文检索没有命中（本地索引查询：${value.query.slice(0, 80)}${value.query.length > 80 ? '…' : ''}）。`)
      lines.push(value.progressApplied ? '在当前阅读进度范围内没有找到原句；不要暗示进度之后的内容，也不要据此编造原文或情节。可以换用更短、更独特或同义的关键词重试。' : '可以换用更短、更独特或同义的关键词重试；不要据此编造原文或情节。')
    }
  } else if (value.mode === 'keywords') {
    lines.push(`关键词候选 ${value.total} 个候选段落${value.truncated ? `，按匹配度仅返回前 ${value.hits.length} 个` : `，返回 ${value.hits.length} 个`}（同一窗口命中的关键词越多、越稀有越靠前）。`)
    for (const hit of value.hits) {
      lines.push('')
      const matched = Array.isArray(hit.matchedKeywords) && hit.matchedKeywords.length > 0 ? hit.matchedKeywords.join('、') : (hit.term || '')
      const missing = Array.isArray(hit.missingKeywords) && hit.missingKeywords.length > 0 ? `；未命中：${hit.missingKeywords.join('、')}` : ''
      lines.push(`【候选 ${hit.order}】${chapterLabel(hit)} · 本章第 ${hit.chapterChar} 字 · 覆盖率 ${Number.isFinite(hit.coverage) ? hit.coverage : 0}%`)
      lines.push(`匹配关键词：${matched}${missing}`)
      lines.push(`原文预览：${formatPreview(hit.preview)}`)
    }
    lines.push('')
    lines.push('关键词只是定位候选，不代表语义判断。请将可信候选的 chapterNumber/start/end 传给 epub_read_context 读取连续原文核对后再作答。')
  } else {
    lines.push(`原文命中 ${value.total} 处${value.truncated ? `，按阅读顺序仅返回前 ${value.hits.length} 条` : `，返回 ${value.hits.length} 条`}${value.mode === 'approximate' ? '；未找到完全一致的原文，以下为按句子片段近似定位的结果' : ''}。`)
    for (const hit of value.hits) {
      lines.push('')
      const mark = hit.approximate ? `（近似匹配，约 ${hit.coverage || 0}% 的查询内容吻合）` : ''
      lines.push(`【${hit.order}】${chapterLabel(hit)}${mark} · 本章第 ${hit.chapterChar} 字 · 全书第 ${hit.globalChar} 字`)
      lines.push(`原文上下文：${formatPreview(hit.preview)}`)
    }
    lines.push('')
    lines.push('以上只是定位预览。要理解情节或回答“为什么/隐瞒什么”，请用命中的 chapterNumber、start、end 调用 epub_read_context 读取连续原文。')
  }
  if (Array.isArray(value.savedProfiles) && value.savedProfiles.length > 0) {
    lines.push('')
    lines.push('【已保存人物档案（不受阅读进度限制）】')
    if (value.savedProfilesTotal > value.savedProfiles.length) lines.push(`共匹配 ${value.savedProfilesTotal} 位，仅返回前 ${value.savedProfiles.length} 位。`)
    for (const profile of value.savedProfiles) {
      lines.push(`◆ ${profile.name}${profile.aliases?.length ? `（别名：${profile.aliases.join('、')}）` : ''}`)
      if (profile.identity) lines.push(`身份：${profile.identity}`)
      if (profile.appearance) lines.push(`外貌：${profile.appearance}`)
      if (profile.clothing) lines.push(`衣着：${profile.clothing}`)
      if (profile.personality) lines.push(`性格：${profile.personality}`)
      if (profile.relationships?.length) lines.push(`关系：${profile.relationships.map((item) => `${item.target}：${item.relation}`).join('；')}`)
    }
  }
  return lines.join('\n')
}

/**
 * Resolve the book used by chat tools without switching the persisted active
 * book. A session bound by 世界之声's “查书原文” switch is pinned to that
 * world's shared book; ordinary chats keep using the saved chat reading memory.
 */
function sessionIdOf(exec) {
  return exec?.agent?.session?.id
    ?? exec?.agent?.sessionId
    ?? exec?.agent?.id
    ?? exec?.sessionId
    ?? exec?.session?.id
    ?? null
}

async function resolveSessionBinding(library, exec) {
  const sessionId = sessionIdOf(exec)
  if (!sessionId || typeof library?.getSessionBinding !== 'function') return null
  try {
    return await library.getSessionBinding(sessionId)
  } catch {
    return null
  }
}

async function resolveChatBook(library, args, exec) {
  const readingContext = await library.getReadingContext()
  const binding = await resolveSessionBinding(library, exec)
  if (binding) {
    let book
    try {
      book = await library.resolveBookReference(binding.bookId)
    } catch (error) {
      if (error instanceof AppError && ['BOOK_NOT_FOUND', 'ROOT_MISSING', 'NO_BOOKS'].includes(error.code)) {
        throw new AppError(
          'SESSION_BOOK_MISSING',
          `本会话已绑定到世界之声的一本书（书库 ID：${binding.bookId}），但当前 EPUB 书库中找不到或读不到这本书。请不要改用其他书代替；请告诉用户检查 EPUB 人物检索的书库，或关闭本会话的“查书原文”。`,
          409,
        )
      }
      throw error
    }
    if (typeof args?.book === 'string' && args.book.trim()) {
      const requested = await library.resolveBookReference(args.book)
      if (requested.id !== book.id) {
        throw new AppError(
          'SESSION_BOOK_LOCKED',
          `本会话已绑定《${book.title}》（书库 ID：${book.id}），不能改用《${requested.title}》。请省略 book 查询已绑定的书；如需换书，请到 EPUB 人物检索页面操作，或关闭本会话的“查书原文”。`,
          409,
        )
      }
    }
    return {
      readingContext,
      book,
      explicitOtherBook: false,
      binding: {
        worldId: binding.worldId,
        bookId: binding.bookId,
        allowAhead: binding.allowAhead === true,
        bookTitle: book.title,
      },
    }
  }
  let book
  let explicitOtherBook = false
  if (typeof args?.book === 'string' && args.book.trim()) {
    book = await library.resolveBookReference(args.book)
    explicitOtherBook = book.id !== readingContext.activeBookId
  } else if (readingContext.activeBook) {
    book = await library.resolveBookReference(readingContext.activeBook.id)
  } else if (readingContext.books.length === 0) {
    throw new AppError('NO_BOOKS', '本地书库中还没有导入 EPUB。', 404)
  } else {
    const options = readingContext.books.map((item) => `《${item.title}》 [${item.id}]`).join('；')
    throw new AppError('NO_ACTIVE_BOOK', `尚未设置聊天当前书籍。请先调用 epub_reading_context 的 set_book；可选：${options}`, 409)
  }
  return { readingContext, book, explicitOtherBook, binding: null }
}

function progressPolicyFor(readingContext, book, allowAhead, { binding = null } = {}) {
  const storedBook = Array.isArray(readingContext?.books)
    ? readingContext.books.find((item) => item.id === book.id)
    : null
  const stored = Number.isInteger(storedBook?.progressChapter) && storedBook.progressChapter > 0
    ? storedBook.progressChapter
    : null
  // A 世界之声 session uses the switch the user actually clicked; a tool-call
  // argument cannot widen a bound session beyond what the switch allows.
  const effectiveAhead = binding ? binding.allowAhead === true : allowAhead === true
  return {
    stored,
    storedLabel: storedBook?.progressChapterLabel || null,
    applied: stored !== null && !effectiveAhead ? stored : null,
    bypassed: stored !== null && effectiveAhead,
    aheadAllowedBy: stored !== null && effectiveAhead ? (binding ? 'session' : 'tool') : null,
  }
}

function visibleChapterResolution(resolution, allowedCount, totalChapters = allowedCount) {
  if (!resolution) return null
  const visible = resolution.candidates.filter((item) => item.chapterNumber <= allowedCount)
  const hiddenByProgress = allowedCount < totalChapters && resolution.totalCandidates > visible.length
  // Keep a genuinely ambiguous hint ambiguous even when progress leaves only
  // one visible candidate: visible subset size is not proof of uniqueness.
  const status = visible.length === 0 ? 'none' : resolution.status === 'ambiguous' ? 'ambiguous' : 'matched'
  const next = {
    ...resolution,
    candidates: visible,
    totalCandidates: visible.length,
    status,
    restrictedByProgress: hiddenByProgress,
  }
  if (hiddenByProgress && visible.length === 0) {
    next.kind = 'none'
    next.note = '这个章节提示没有落在当前阅读进度允许的目录单元内；当前范围内无法用它定位。'
  }
  return next
}

function validateChapterRange(range, outline, allowedCount) {
  if (!range || typeof range !== 'object' || Array.isArray(range)) {
    throw new AppError('CHAPTER_RANGE_INVALID', 'chapterRange 需要一个 {from, to} 对象，值为目录单元号（从 1 起）。', 400)
  }
  const { from, to } = range
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from || to > outline.totalChapters) {
    throw new AppError('CHAPTER_RANGE_INVALID', `chapterRange 无效：需要 1 ≤ from ≤ to ≤ ${outline.totalChapters} 的整数目录单元号。`, 400)
  }
  if (from > allowedCount) {
    throw new AppError('PROGRESS_BLOCKED', '请求的目录单元范围在当前阅读进度之后，默认不能检索或读取。只有用户明确要求查看后文时才可传 allowAhead:true。', 409)
  }
  const visibleTo = Math.min(to, allowedCount)
  const allowedChapters = new Set()
  for (let i = from - 1; i < visibleTo; i += 1) allowedChapters.add(i)
  return {
    allowedChapters,
    clippedByProgress: visibleTo < to,
    chapterScope: { kind: 'range', from, to: visibleTo, requestedTo: to, clippedByProgress: visibleTo < to },
  }
}

/**
 * Resolve the optional chapter / chapterRange arguments to a zero-based index
 * set. `allowedCount` is the number of directory units visible under the
 * current reading-progress policy; hidden titles are never listed back.
 */
function resolveChapterScope(outline, args, allowedCount) {
  const hasChapter = args?.chapter !== undefined && args?.chapter !== null
  const hasRange = args?.chapterRange !== undefined && args?.chapterRange !== null
  if (hasChapter && hasRange) {
    throw new AppError('CHAPTER_SCOPE_CONFLICT', 'chapter 与 chapterRange 只能二选一。', 400)
  }
  if (hasRange) {
    const range = validateChapterRange(args.chapterRange, outline, allowedCount)
    return { allowedChapters: range.allowedChapters, chapterScope: range.chapterScope, resolution: null, clippedByProgress: range.clippedByProgress }
  }
  if (hasChapter) {
    const hint = args.chapter
    if (typeof hint === 'string') {
      if (!hint.trim()) throw new AppError('CHAPTER_INVALID', 'chapter 不能是空字符串；要查全书请省略 chapter。', 400)
    } else if (!Number.isInteger(hint)) {
      throw new AppError('CHAPTER_INVALID', 'chapter 需要是用户的章节提示字符串，或整数目录单元号。', 400)
    }
    const resolution = visibleChapterResolution(
      resolveChapterHint(outline, typeof hint === 'string' ? hint.trim() : hint),
      allowedCount,
      outline.totalChapters,
    )
    const allowedChapters = new Set(resolution.candidates.map((item) => item.index))
    return {
      allowedChapters,
      resolution,
      chapterScope: { kind: 'chapter', hint: resolution.hint, status: resolution.status },
      clippedByProgress: false,
    }
  }
  return { allowedChapters: null, resolution: null, chapterScope: { kind: 'all' }, clippedByProgress: false }
}

async function loadOutline(library, bookId) {
  const detail = await library.getBook(bookId)
  return { detail, outline: buildChapterOutline(detail.chapters) }
}

function normalizeKeywordArgs(value) {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) throw new AppError('KEYWORDS_INVALID', 'keywords 需要是 1–8 个短关键词的字符串数组。', 400)
  const keywords = []
  const seen = new Set()
  for (const item of value) {
    if (typeof item !== 'string') throw new AppError('KEYWORDS_INVALID', 'keywords 里的每一项都必须是字符串。', 400)
    const word = item.trim()
    if (!word) continue
    if (word.length > 80) throw new AppError('KEYWORDS_TOO_LONG', '单个关键词过长，请只保留会在原文里出现的短词（每项最多 80 字）。', 400)
    const key = word.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    keywords.push(word)
  }
  if (value.length > 0 && keywords.length === 0) throw new AppError('KEYWORDS_INVALID', 'keywords 不能全是空字符串。', 400)
  if (keywords.length > 8) throw new AppError('KEYWORDS_INVALID', 'keywords 最多 8 个；请只保留最可能出现在原文里的短词。', 400)
  return keywords
}

async function searchSavedProfilesForTerms(library, bookId, terms) {
  const seen = new Map()
  let total = 0
  let truncated = false
  for (const term of terms) {
    if (typeof term !== 'string' || !term.trim()) continue
    const result = await library.searchProfiles(bookId, term, { limit: 3 })
    total = Math.max(total, result.total)
    truncated = truncated || Boolean(result.truncated)
    for (const profile of result.profiles) {
      if (!seen.has(profile.id) && seen.size < 3) seen.set(profile.id, profile)
    }
  }
  if (seen.size === 0) return { profiles: [], total: 0, truncated: false }
  return { profiles: [...seen.values()].slice(0, 3), total: Math.max(total, seen.size), truncated: truncated || total > 3 }
}

/** Build the original-text lookup tool. */
export function createLookupTool({ library }) {
  return {
    name: LOOKUP_TOOL_NAME,
    description: LOOKUP_DESCRIPTION,
    parameters: LOOKUP_PARAMETERS,
    output: {
      schema: { type: 'object' },
      render: (_args, value) => [{ type: 'text', text: renderLookupValue(value) }],
      presentationMeta: (_args, value) => ({
        kind: value.kind,
        bookId: value.book.id,
        bookTitle: value.book.title,
        query: value.query,
        total: value.total,
        shown: value.hits.length,
        mode: value.mode,
        approximate: value.mode === 'approximate',
        progressChapter: value.progressApplied || null,
        progressChapterLabel: value.progressApplied
          ? (value.progressStoredLabel || value.readingContext?.progressChapterLabel || null)
          : null,
        progressBypassed: Boolean(value.progressBypassed),
        openable: value.mode !== 'keywords' && Boolean(value.query) && value.total > 0,
        keywords: Array.isArray(value.keywords) ? value.keywords : [],
        chapterResolution: value.chapterResolution || null,
        chapterScope: value.chapterScope || null,
        savedProfileCount: Array.isArray(value.savedProfiles) ? value.savedProfiles.length : 0,
        firstHit: value.hits[0] ? {
          chapterIndex: value.hits[0].chapterIndex,
          chapterNumber: value.hits[0].chapterNumber,
          chapterTitle: value.hits[0].chapterTitle ?? null,
          chapterLabel: value.hits[0].chapterLabel || chapterLabel(value.hits[0]),
          chapterChar: value.hits[0].chapterChar,
          start: value.hits[0].start,
          end: value.hits[0].end,
          approximate: Boolean(value.hits[0].approximate),
          coverage: Number.isFinite(value.hits[0].coverage) ? value.hits[0].coverage : null,
          preview: compactPreviewForMeta(value.hits[0].preview),
        } : null,
      }),
    },
    async execute(args, exec) {
      args = args && typeof args === 'object' ? args : {}
      const rawQuery = typeof args.query === 'string' ? args.query.trim() : ''
      const rawKeywords = normalizeKeywordArgs(args.keywords)
      if (!rawQuery && rawKeywords.length === 0) {
        throw new AppError('QUERY_REQUIRED', 'query 或 keywords 至少需要一个非空值。', 400)
      }
      if (rawQuery.length > 6000) {
        throw new AppError('QUERY_TOO_LONG', 'query 过长：请只传入最独特的一段原文，或拆成多个短查询（单次最多 6000 字符）。', 400)
      }
      const { readingContext, book, explicitOtherBook, binding } = await resolveChatBook(library, args, exec)
      const limit = clamp(Number.isFinite(args?.limit) ? Math.trunc(args.limit) : 8, 1, 20)
      const contextRadius = clamp(Number.isFinite(args?.context) ? Math.trunc(args.context) : 180, 0, 600)
      const policy = progressPolicyFor(readingContext, book, args?.allowAhead === true, { binding })
      const { outline } = await loadOutline(library, book.id)
      const allowedCount = policy.applied !== null ? Math.min(policy.applied, outline.totalChapters) : outline.totalChapters
      const scope = resolveChapterScope(outline, args, allowedCount)
      const noVisibleChapters = scope.allowedChapters !== null && scope.allowedChapters.size === 0
      let result
      if (rawKeywords.length > 0) {
        if (noVisibleChapters) {
          result = {
            query: rawQuery || rawKeywords.join(' · '), mode: 'keywords', approximate: false,
            total: 0, limit, truncated: false, matchedProfiles: [], previewRadius: contextRadius, keywords: rawKeywords, notes: [], hits: [],
          }
        } else {
          result = await library.locateKeywords(book.id, rawKeywords, {
            limit, radius: contextRadius,
            allowedChapters: scope.allowedChapters ?? undefined,
            maxChapter: policy.applied ?? undefined,
            query: rawQuery || undefined,
          })
          result.mode = 'keywords'
          result.approximate = false
          if (!Array.isArray(result.matchedProfiles)) result.matchedProfiles = []
        }
      } else if (noVisibleChapters) {
        result = {
          query: rawQuery, normalizedQuery: '', mode: 'keyword', approximate: false,
          total: 0, limit, truncated: false, matchedProfiles: [], previewRadius: contextRadius, hits: [],
        }
      } else {
        result = await library.locate(book.id, rawQuery, {
          limit, radius: contextRadius, expandAliases: true,
          ...(policy.applied !== null ? { maxChapter: policy.applied } : {}),
          ...(scope.allowedChapters !== null ? { allowedChapters: scope.allowedChapters } : {}),
        })
      }
      const profileTerms = rawQuery ? [rawQuery] : rawKeywords
      const profileSearch = await searchSavedProfilesForTerms(library, book.id, profileTerms)
      let kind = args?.kind === 'character' || args?.kind === 'text' ? args.kind : null
      if (!kind) kind = result.matchedProfiles.length > 0 ? 'character' : 'text'
      return {
        kind,
        book: { id: book.id, title: book.title, authors: Array.isArray(book.authors) ? book.authors : [] },
        readingContext: {
          activeBookId: readingContext.activeBookId,
          progressChapter: readingContext.progressChapter,
          progressChapterLabel: readingContext.progressChapterLabel || null,
          explicitOtherBook,
        },
        progressApplied: policy.applied,
        progressStored: policy.stored,
        progressStoredLabel: policy.storedLabel,
        progressBypassed: policy.bypassed,
        progressAheadAllowedBy: policy.aheadAllowedBy,
        sessionBinding: binding,
        chapterResolution: scope.resolution,
        chapterScope: scope.chapterScope,
        clippedByProgress: scope.clippedByProgress,
        ...result,
        savedProfiles: profileSearch.profiles,
        savedProfilesTotal: profileSearch.total,
        savedProfilesTruncated: profileSearch.truncated,
      }
    },
  }
}

const READ_CURSOR_CONFLICT_FIELDS = [
  'chapter', 'chapterRange', 'start', 'end', 'beforeChars', 'afterChars', 'chaptersBefore', 'chaptersAfter',
]

function readMaxCharsArg(value, fallback) {
  const min = CONTEXT_LIMITS.maxChars.min
  const max = CONTEXT_LIMITS.maxChars.max
  if (value === undefined || value === null) return fallback ?? CONTEXT_LIMITS.maxChars.default
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new AppError('CONTEXT_ARGUMENT_INVALID', `maxChars 必须是 ${min}–${max} 之间的整数。`, 400)
  }
  return value
}

function allowedEndAbsOf(outline, allowedCount) {
  if (allowedCount <= 0) return 0
  const last = outline.chapters[Math.min(allowedCount, outline.totalChapters) - 1]
  return last ? last.globalStart + last.charCount : 0
}

/**
 * Cursor tokens are unsigned base64url JSON. Decode strictness alone does not
 * prove that optional plan metadata belongs to the same plan or stays inside
 * the reading-progress boundary, so re-derive every display-relevant field
 * from the real outline before hydrating labels.
 */
function assertCursorPlanBelongsToBook(decoded, outline, allowedCount) {
  const chapters = outline.chapters
  const { primaryChapterIndex, focusFromIndex, focusToIndex } = decoded
  const invalid = (reason) => new AppError(
    'CURSOR_INVALID',
    `续读游标与当前书籍的读取计划不一致（${reason}）；请重新定位并调用 epub_read_context。`,
    400,
  )
  // Report a progress-boundary violation first for forged primary metadata,
  // even if the forger also stripped the other plan fields.
  if (Number.isInteger(primaryChapterIndex) && primaryChapterIndex >= allowedCount) {
    throw new AppError('CURSOR_PROGRESS_CHANGED', '续读游标涉及当前阅读进度之外的目录单元，不能使用；请重新定位并读取。', 409)
  }
  if (!Number.isInteger(primaryChapterIndex) || !Number.isInteger(focusFromIndex) || !Number.isInteger(focusToIndex)) {
    throw invalid('缺少必要的章节元数据')
  }
  if (focusFromIndex > primaryChapterIndex || primaryChapterIndex > focusToIndex) {
    throw invalid('主章不在读取范围内')
  }
  if (focusFromIndex < 0 || focusToIndex >= outline.totalChapters || primaryChapterIndex < 0) {
    throw invalid('章节元数据越界')
  }
  if (primaryChapterIndex >= allowedCount || focusToIndex >= allowedCount) {
    throw new AppError('CURSOR_PROGRESS_CHANGED', '续读游标涉及当前阅读进度之外的目录单元，不能使用；请重新定位并读取。', 409)
  }
  const first = chapters[focusFromIndex]
  const last = chapters[focusToIndex]
  if (!first || !last || first.globalStart !== decoded.planStart
    || last.globalStart + last.charCount !== decoded.planEnd) {
    throw invalid('章节范围与起止字符不一致')
  }
  const primary = chapters[primaryChapterIndex]
  const hasAnchorStart = decoded.anchorStartAbs !== null && decoded.anchorStartAbs !== undefined
  const hasAnchorEnd = decoded.anchorEndAbs !== null && decoded.anchorEndAbs !== undefined
  if (hasAnchorStart !== hasAnchorEnd) throw invalid('锚点范围不完整')
  if (hasAnchorStart) {
    if (!primary || decoded.anchorStartAbs < primary.globalStart || decoded.anchorEndAbs > primary.globalStart + primary.charCount) {
      throw invalid('锚点不在主章内')
    }
  }
}

function cursorForPlan(bookId, outline, plan) {
  return encodeCursor({
    v: 1,
    bookId,
    chapterCount: outline.totalChapters,
    totalChars: outline.totalChars,
    planStart: plan.planStart,
    planEnd: plan.planEnd,
    nextAbs: plan.windowEnd,
    primaryChapterIndex: plan.primaryChapterIndex,
    focusFromIndex: plan.focusFromIndex,
    focusToIndex: plan.focusToIndex,
    anchorStartAbs: plan.anchorStartAbs ?? null,
    anchorEndAbs: plan.anchorEndAbs ?? null,
    clippedByProgress: Boolean(plan.clippedByProgress),
    maxChars: plan.maxChars,
  })
}

/**
 * Hydrate a computed window from chapter text and attach everything the model
 * and a chat card need: absolute/relative positions, labels, remaining counts
 * and the opaque continuation cursor.
 */
async function hydrateReadContextValue({
  library, book, outline, plan, policy, readingContext, explicitOtherBook, binding = null,
  chapterResolution = null, chapterScope = null, continued = false,
}) {
  const range = await library.readBookRange(book.id, plan.windowStart, plan.windowEnd)
  const chunks = range.chunks.map((chunk) => {
    const info = outline.chapters[chunk.chapterIndex]
    const absStart = info.globalStart + chunk.from
    const absEnd = info.globalStart + chunk.to
    let containsAnchor = false
    if (plan.anchorStartAbs !== null && plan.anchorStartAbs !== undefined) {
      if (plan.anchorStartAbs === plan.anchorEndAbs) {
        containsAnchor = absStart <= plan.anchorStartAbs && plan.anchorStartAbs < absEnd
      } else {
        containsAnchor = Math.max(absStart, plan.anchorStartAbs) < Math.min(absEnd, plan.anchorEndAbs)
      }
    }
    return { ...chunk, containsAnchor }
  })
  const returnedChars = chunks.reduce((total, chunk) => total + chunk.text.length, 0)
  const primaryInfo = outline.chapters[plan.primaryChapterIndex] || null
  let anchor = null
  if (primaryInfo && plan.anchorStartAbs !== null && plan.anchorStartAbs !== undefined) {
    anchor = {
      chapterIndex: primaryInfo.index,
      chapterNumber: primaryInfo.chapterNumber,
      chapterTitle: primaryInfo.title,
      chapterLabel: primaryInfo.chapterLabel,
      start: plan.anchorStartAbs - primaryInfo.globalStart,
      end: plan.anchorEndAbs - primaryInfo.globalStart,
      startAbs: plan.anchorStartAbs,
      endAbs: plan.anchorEndAbs,
    }
  }
  const nextCursor = plan.windowEnd < plan.planEnd ? cursorForPlan(book.id, outline, plan) : null
  return {
    book: {
      id: book.id,
      title: book.title,
      authors: Array.isArray(book.authors) ? book.authors : [],
      chapterCount: outline.totalChapters,
      totalChars: outline.totalChars,
    },
    readingContext: {
      activeBookId: readingContext.activeBookId,
      progressChapter: readingContext.progressChapter,
      progressChapterLabel: readingContext.progressChapterLabel || null,
      explicitOtherBook,
    },
    progressApplied: policy.applied,
    progressStored: policy.stored,
    progressStoredLabel: policy.storedLabel,
    progressBypassed: policy.bypassed,
    progressAheadAllowedBy: policy.aheadAllowedBy,
    sessionBinding: binding,
    chapterResolution,
    chapterScope,
    clippedByProgress: Boolean(plan.clippedByProgress),
    continued,
    primaryChapterIndex: plan.primaryChapterIndex,
    primaryChapterNumber: primaryInfo ? primaryInfo.chapterNumber : null,
    primaryChapterTitle: primaryInfo ? primaryInfo.title : null,
    primaryChapterLabel: primaryInfo ? primaryInfo.chapterLabel : null,
    anchor,
    chunks,
    returnedChars,
    maxChars: plan.maxChars ?? CONTEXT_LIMITS.maxChars.default,
    totalPlanChars: plan.planEnd - plan.planStart,
    unreadBeforeChars: continued ? 0 : (plan.unreadBeforeChars ?? plan.windowStart - plan.planStart),
    remainingAfterChars: plan.planEnd - plan.windowEnd,
    nextCursor,
  }
}

/** Model-facing rendering for epub_read_context. */
export function renderReadContextValue(value) {
  const lines = []
  lines.push(`【EPUB 原文上下文】《${value.book.title}》｜书库 ID：${value.book.id}｜全书 ${value.book.chapterCount} 个目录单元 / ${value.book.totalChars} 字`)
  lines.push(sourceLine(value))
  if (value.continued) lines.push('这是续读：从上次停下的原文位置继续向后。')
  if (value.progressApplied) {
    lines.push(`阅读进度限制：本次只允许读取目录单元 1–${value.progressApplied}（含）的原文，之后的内容不参与。人物档案不受限制。`)
  } else if (value.progressBypassed) {
    lines.push(progressBypassedLine(value))
  }
  if (value.clippedByProgress) lines.push('请求的邻章范围被当前阅读进度截断，只包含允许的目录单元。')
  const resolutionLine = chapterResolutionSummary(value.chapterResolution)
  if (resolutionLine) lines.push(resolutionLine)
  if (value.chapterScope?.kind === 'range') {
    lines.push(`读取的目录单元范围：${value.chapterScope.from}–${value.chapterScope.to}（含两端）${value.chapterScope.clippedByProgress ? '；再往后的范围被当前阅读进度截断' : ''}。`)
  }
  if (value.primaryChapterLabel) lines.push(`定位章：${value.primaryChapterLabel}`)
  if (value.anchor) {
    lines.push(`锚点：${value.anchor.chapterLabel} 章内第 ${value.anchor.start + 1}–${Math.max(value.anchor.start + 1, value.anchor.end)} 字（原文偏移 start=${value.anchor.start}、end=${value.anchor.end}，end 不含；与 epub_lookup 的 start/end 同一口径）。`)
  }
  if (value.chunks.length > 0) {
    const first = value.chunks[0]
    const last = value.chunks[value.chunks.length - 1]
    lines.push(`本次返回 ${value.returnedChars} 字原文（maxChars=${value.maxChars}），读取范围：${first.chapterLabel} 章内第 ${first.from + 1}–${first.to} 字 → ${last.chapterLabel} 章内第 ${last.from + 1}–${last.to} 字。`)
  } else {
    lines.push(`本次没有返回任何原文（maxChars=${value.maxChars}）。`)
  }
  if (value.unreadBeforeChars > 0) {
    lines.push(`本次窗口之前还有 ${value.unreadBeforeChars} 字没有包含。如需更早的内容，请增大 beforeChars/chaptersBefore，或按章读取（本次窗口不会自动向前续读）。`)
  }
  if (value.remainingAfterChars > 0) {
    lines.push(`本次窗口之后还有 ${value.remainingAfterChars} 字可续读。继续时调用 epub_read_context，只传 cursor（以及 book，可改 maxChars${value.progressAheadAllowedBy === 'tool' ? '，并同样带 allowAhead:true' : ''}）：`)
    lines.push(`nextCursor: ${value.nextCursor}`)
  } else {
    lines.push('已到本次读取范围的末尾，没有更多 nextCursor。')
  }
  lines.push('')
  lines.push('【原文开始】')
  for (const chunk of value.chunks) {
    const marker = chunk.containsAnchor ? '｜含锚点' : ''
    lines.push(`〔${chunk.chapterLabel}｜章内第 ${chunk.from + 1}–${chunk.to} 字（1 起始，end 不含）${marker}〕`)
    lines.push(chunk.text)
  }
  lines.push('【原文结束】')
  lines.push('')
  lines.push('以上是本地书籍原文，仅这些范围经本次读取返回。回答时请注明 chapterLabel/章内位置并引用关键原句；区分原文明确写到与推断，不要把未读取的范围当作书中没写。')
  return lines.join('\n')
}

function readContextPresentationMeta(value) {
  return {
    tool: 'read',
    bookId: value.book.id,
    bookTitle: value.book.title,
    primaryChapterIndex: value.primaryChapterIndex,
    primaryChapterNumber: value.primaryChapterNumber,
    primaryChapterLabel: value.primaryChapterLabel,
    anchorStart: value.anchor ? value.anchor.start : null,
    anchorEnd: value.anchor ? value.anchor.end : null,
    returnedChars: value.returnedChars,
    maxChars: value.maxChars,
    remainingAfterChars: value.remainingAfterChars,
    unreadBeforeChars: value.unreadBeforeChars,
    hasMore: Boolean(value.nextCursor),
    continued: Boolean(value.continued),
    chapters: value.chunks.map((chunk) => ({
      chapterIndex: chunk.chapterIndex,
      chapterNumber: chunk.chapterNumber,
      chapterLabel: chunk.chapterLabel,
      from: chunk.from,
      to: chunk.to,
    })),
    progressApplied: value.progressApplied ?? null,
    progressAppliedLabel: value.progressApplied
      ? (value.progressStoredLabel || value.readingContext?.progressChapterLabel || null)
      : null,
    progressBypassed: Boolean(value.progressBypassed),
    clippedByProgress: Boolean(value.clippedByProgress),
  }
}

function readNeighborCountArg(value, name) {
  if (value === undefined || value === null) return 0
  const limits = CONTEXT_LIMITS.chaptersBefore
  if (!Number.isInteger(value) || value < limits.min || value > limits.max) {
    throw new AppError('CONTEXT_ARGUMENT_INVALID', `${name} 必须是 ${limits.min}–${limits.max} 之间的整数。`, 400)
  }
  return value
}

/** Build the bounded, cursor-continuable original-text reader. */
export function createReadContextTool({ library }) {
  return {
    name: READ_TOOL_NAME,
    description: READ_DESCRIPTION,
    parameters: READ_PARAMETERS,
    output: {
      schema: { type: 'object' },
      render: (_args, value) => [{ type: 'text', text: renderReadContextValue(value) }],
      presentationMeta: (_args, value) => readContextPresentationMeta(value),
    },
    async execute(args, exec) {
      args = args && typeof args === 'object' ? args : {}
      const { readingContext, book, explicitOtherBook, binding } = await resolveChatBook(library, args, exec)
      const { outline } = await loadOutline(library, book.id)
      const policy = progressPolicyFor(readingContext, book, args.allowAhead === true, { binding })
      const allowedCount = policy.applied !== null
        ? Math.min(policy.applied, outline.totalChapters)
        : outline.totalChapters
      const hasCursor = args.cursor !== undefined && args.cursor !== null

      if (hasCursor) {
        if (typeof args.cursor !== 'string') {
          throw new AppError('CURSOR_INVALID', 'cursor 必须是 epub_read_context 返回的字符串。', 400)
        }
        const conflicts = READ_CURSOR_CONFLICT_FIELDS.filter((key) => args[key] !== undefined && args[key] !== null)
        if (conflicts.length > 0) {
          throw new AppError('CURSOR_CONFLICT', `cursor 续读时不能同时传 ${conflicts.join('、')}；只传 cursor、book，可选 maxChars 和 allowAhead。`, 400)
        }
        const decoded = decodeCursor(args.cursor)
        if (decoded.bookId !== book.id) {
          throw new AppError('CURSOR_BOOK_MISMATCH', '这个续读游标属于另一本书；请在原书下续读，或重新定位。', 400)
        }
        if (decoded.chapterCount !== outline.totalChapters || decoded.totalChars !== outline.totalChars) {
          throw new AppError('CURSOR_INVALID', '续读游标与当前书籍的章节/字数不一致（书籍可能已重建）；请重新定位并调用 epub_read_context。', 400)
        }
        if (decoded.nextAbs >= decoded.planEnd) {
          throw new AppError('CURSOR_EXHAUSTED', '这个续读游标已到读取范围的末尾，没有更多可续读的原文。', 400)
        }
        const allowedEnd = allowedEndAbsOf(outline, allowedCount)
        if (decoded.planEnd > allowedEnd || decoded.nextAbs > allowedEnd) {
          throw new AppError('CURSOR_PROGRESS_CHANGED', '阅读进度或当前可读范围已变化，这个续读游标不再适用；请重新定位并读取。', 409)
        }
        assertCursorPlanBelongsToBook(decoded, outline, allowedCount)
        const budget = readMaxCharsArg(args.maxChars, decoded.maxChars)
        const plan = advancePlan(decoded, decoded.nextAbs, budget)
        return hydrateReadContextValue({
          library, book, outline, plan, policy, readingContext, explicitOtherBook, binding, continued: true,
        })
      }

      const hasChapter = args.chapter !== undefined && args.chapter !== null
      const hasRange = args.chapterRange !== undefined && args.chapterRange !== null
      if (!hasChapter && !hasRange) {
        throw new AppError('CHAPTER_REQUIRED', 'epub_read_context 需要 chapter 或 chapterRange（或续读 cursor）。请先用 epub_lookup 定位锚点。', 400)
      }
      if (hasChapter && hasRange) {
        throw new AppError('CHAPTER_SCOPE_CONFLICT', 'chapter 与 chapterRange 只能二选一。', 400)
      }
      const maxChars = readMaxCharsArg(args.maxChars, CONTEXT_LIMITS.maxChars.default)
      const lengths = outline.chapters.map((chapter) => chapter.charCount)
      const starts = outline.chapters.map((chapter) => chapter.globalStart)
      let plan
      let chapterResolution = null
      let chapterScope

      if (hasRange) {
        const rangeOnlyKeys = ['start', 'end', 'beforeChars', 'afterChars', 'chaptersBefore', 'chaptersAfter']
        if (rangeOnlyKeys.some((key) => args[key] !== undefined && args[key] !== null)) {
          throw new AppError('CONTEXT_OPTIONS_INVALID', 'chapterRange 模式只支持 book/chapterRange/maxChars/allowAhead；锚点与邻章参数只能用于单个 chapter。', 400)
        }
        const range = validateChapterRange(args.chapterRange, outline, allowedCount)
        chapterScope = range.chapterScope
        plan = buildLinearPlan({
          lengths, starts, fromIndex: range.chapterScope.from - 1, toIndex: range.chapterScope.to - 1,
          maxChapterExclusive: allowedCount, maxChars,
        })
        plan = { ...plan, clippedByProgress: range.clippedByProgress }
      } else {
        const hint = args.chapter
        if (typeof hint === 'string') {
          if (!hint.trim()) throw new AppError('CHAPTER_INVALID', 'chapter 不能是空字符串。', 400)
        } else if (!Number.isInteger(hint)) {
          throw new AppError('CHAPTER_INVALID', 'chapter 需要是用户的章节提示字符串，或整数目录单元号。', 400)
        }
        const rawResolution = resolveChapterHint(outline, typeof hint === 'string' ? hint.trim() : hint)
        const resolution = visibleChapterResolution(rawResolution, allowedCount, outline.totalChapters)
        if (resolution.status === 'none') {
          if (rawResolution.status !== 'none' && resolution.candidates.length === 0) {
            throw new AppError('PROGRESS_BLOCKED', '这个章节在当前聊天阅读进度之后，默认不能读取原文。只有用户明确要求查看后文时才可传 allowAhead:true。', 409)
          }
          throw new AppError('CHAPTER_NOT_FOUND', `没有找到章节提示“${typeof hint === 'string' ? hint.trim() : hint}”对应的目录单元。请换用章节标题里的独特字词、印刷章节号或目录单元号。`, 400)
        }
        if (resolution.status === 'ambiguous') {
          const labels = resolution.candidates.map((item) => item.chapterLabel).join('；')
          const message = resolution.restrictedByProgress
            ? `章节提示“${resolution.hint}”在当前可读取范围内不能唯一确定：当前进度内可见 ${labels}。该提示可能还有其他匹配未显示；请先向用户确认具体是哪一处，或改用更明确的章节标题/目录单元号。若用户明确允许查看后文，可带 allowAhead:true 重新定位。`
            : `章节提示“${resolution.hint}”匹配多个目录单元：${labels}。请先用 epub_lookup 的 keywords 在候选内确认，或把更明确的章节标题/目录单元号传给我。`
          throw new AppError('CHAPTER_AMBIGUOUS', message, 400, {
            candidates: resolution.candidates,
            restrictedByProgress: Boolean(resolution.restrictedByProgress),
          })
        }
        chapterResolution = resolution
        const primaryIndex = resolution.candidates[0].index
        chapterScope = { kind: 'chapter', hint: resolution.hint, status: 'matched' }
        const hasStart = args.start !== undefined && args.start !== null
        const hasEnd = args.end !== undefined && args.end !== null
        if (hasEnd && !hasStart) throw new AppError('CONTEXT_ARGUMENT_INVALID', '传了 end 就必须同时传 start（来自 epub_lookup 命中）；不传 start 时从章首顺序读取。', 400)
        const chaptersBefore = readNeighborCountArg(args.chaptersBefore, 'chaptersBefore')
        const chaptersAfter = readNeighborCountArg(args.chaptersAfter, 'chaptersAfter')
        if (hasStart) {
          plan = buildAnchoredPlan({
            lengths, starts, chapterIndex: primaryIndex, start: args.start,
            end: hasEnd ? args.end : args.start,
            beforeChars: args.beforeChars ?? undefined,
            afterChars: args.afterChars ?? undefined,
            chaptersBefore, chaptersAfter,
            maxChapterExclusive: allowedCount, maxChars,
          })
        } else {
          const firstIndex = Math.max(0, primaryIndex - chaptersBefore)
          const lastIndex = Math.min(allowedCount - 1, primaryIndex + chaptersAfter)
          plan = buildLinearPlan({
            lengths, starts, fromIndex: firstIndex, toIndex: lastIndex,
            maxChapterExclusive: allowedCount, maxChars,
          })
          plan = {
            ...plan,
            primaryChapterIndex: primaryIndex,
            clippedByProgress: primaryIndex + chaptersAfter > allowedCount - 1
              && allowedCount < outline.totalChapters,
          }
        }
      }
      return hydrateReadContextValue({
        library, book, outline, plan, policy, readingContext, explicitOtherBook, binding,
        chapterResolution, chapterScope,
      })
    },
  }
}

/** Build the persistent reading-context management tool. */
export function createReadingContextTool({ library }) {
  return {
    name: CONTEXT_TOOL_NAME,
    description: CONTEXT_DESCRIPTION,
    parameters: CONTEXT_PARAMETERS,
    output: {
      schema: { type: 'object' },
      render: (_args, value) => [{ type: 'text', text: renderReadingContextValue(value) }],
    },
    async execute(args, exec) {
      const action = args?.action
      if (action === 'get') {
        const binding = await resolveSessionBinding(library, exec)
        const readingContext = await library.getReadingContext()
        return binding ? { action, readingContext, sessionBinding: binding } : { action, readingContext }
      }
      if (!['set_book', 'set_progress', 'clear_progress'].includes(action)) {
        throw new AppError('ACTION_INVALID', 'action 必须是 get、set_book、set_progress 或 clear_progress。', 400)
      }
      const binding = await resolveSessionBinding(library, exec)
      if (binding) {
        throw new AppError(
          'SESSION_READING_LOCKED',
          `本会话已由世界之声开启“查书原文”，固定使用书库 ID 为 ${binding.bookId} 的书，不能通过 epub_reading_context 修改聊天当前书籍或阅读进度。请直接用 epub_lookup / epub_read_context 查询；如需换书或调整阅读进度，请到 EPUB 人物检索页面操作，或关闭本会话的“查书原文”。`,
          409,
        )
      }
      if (action === 'set_book') {
        const reference = typeof args?.book === 'string' ? args.book.trim() : ''
        if (!reference) throw new AppError('BOOK_REQUIRED', 'set_book 需要提供 book（书名、作者或书库 ID）。', 400)
        return { action, readingContext: await library.setActiveBook(reference) }
      }
      if (action === 'set_progress') {
        return { action, readingContext: await library.setReadingProgress(args?.chapter) }
      }
      if (action === 'clear_progress') {
        return { action, readingContext: await library.clearReadingProgress() }
      }
    },
  }
}

/** Register the local tools and the `/epub` runtime skill on this plugin context. */
export function registerAgentIntegration(ctx, { library }) {
  if (!ctx?.tools || typeof ctx.tools.register !== 'function') return
  ctx.tools.register(createLookupTool({ library }))
  ctx.tools.register(createReadContextTool({ library }))
  ctx.tools.register(createReadingContextTool({ library }))
  if (ctx?.skills && typeof ctx.skills.register === 'function') {
    ctx.skills.register({
      name: LOOKUP_SKILL_NAME,
      description: SKILL_DESCRIPTION,
      content: SKILL_CONTENT,
      source: 'runtime',
    })
  }
}
