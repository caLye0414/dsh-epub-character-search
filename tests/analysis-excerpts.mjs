import assert from 'node:assert/strict'
import { analyzeCharacter } from '../lib/host/analysis.js'

// A synthetic 4-chapter book larger than a small model's evidence budget.
const filler = '雾港的街道沿着山坡起伏，石阶上常年留着潮湿的水迹，远处的钟声在暮色里传得很远。'
const paragraph = (name) => `清晨的港口刚刚醒来，${name}提着一只旧皮箱走下码头。他今年十一岁，瘦小而安静，额前有一道细细的伤疤，身上穿着灰色的羊毛外套。`
const chapters = [0, 1, 2, 3].map((i) => {
  const name = ['哈利·波特', '哈利', '哈利波特', '哈利'][i]
  return {
    index: i,
    number: i + 1,
    title: `第${i + 1}章 雾港`,
    text: [
      `第${i + 1}章的港口仍然被雾笼罩。`,
      filler.repeat(18),
      paragraph(name),
      filler.repeat(8),
      `${name}回头看了一眼钟楼，没有说话。${filler.repeat(6)}`,
    ].join('\n\n'),
  }
})
const totalChars = chapters.reduce((sum, chapter) => sum + chapter.text.length, 0)
assert.ok(totalChars > 5000)

let saved = null
let prompt = ''
let systemPrompt = ''
const library = {
  async readAllChapterTexts() {
    return { book: { id: 'long-book', title: '雾港长书', authors: ['测试作者'] }, chapters }
  },
  async listProfiles() { return { profiles: [] } },
  async saveProfile(bookId, profile) {
    assert.equal(bookId, 'long-book')
    saved = profile
    return profile
  },
}
const llm = {
  listProviders: () => [{ id: 'small', name: 'Small context' }],
  async resolveModelInfo() { return { context: { contextWindow: 4000 } } },
  async *stream(options) {
    systemPrompt = options.system
    prompt = options.messages[0].content[0].text
    const result = {
      name: '哈利·波特',
      aliases: ['哈利', '哈利波特', '小哈'],
      identity: {
        summary: '雾港的少年。',
        evidence: ['他今年十一岁，瘦小而安静'],
      },
      appearance: { summary: '额前有伤疤。', evidence: ['额前有一道细细的伤疤'] },
      clothing: { summary: '穿灰色羊毛外套。', evidence: ['身上穿着灰色的羊毛外套'] },
      personality: { summary: '', evidence: [] },
      relationships: [],
    }
    yield { type: 'text-delta', index: 0, text: JSON.stringify(result) }
    yield { type: 'finish', reason: { kind: 'stop' } }
  },
}
const defaultModel = { currentSelection: () => ({ provider: 'small', model: 'small-model' }) }
const result = await analyzeCharacter({ library, llm, defaultModel, bookId: 'long-book', query: '哈利' })
const scope = result.evidenceScope
assert.equal(scope.mode, 'excerpts')
assert.ok(scope.evidenceChars < scope.bookChars, 'excerpt evidence is smaller than the whole book')
assert.ok(scope.evidenceChars <= Math.floor(4000 * 0.58), 'evidence stays within the context-derived budget')
assert.ok(scope.excerptCount >= 2 && scope.excerptCount <= 8)
assert.equal(scope.totalChapters, 4)
assert.equal(scope.totalOccurrences, 8)
assert.ok(scope.includedChapters.includes(1), 'the first appearance window is included')
assert.ok(scope.includedChapters.length >= 2, 'other windows are spread beyond the first appearance')
assert.ok(prompt.includes('本次提供的原文证据范围：原文节选'))
assert.ok(prompt.includes('〔第1章 第1章 雾港｜原文第'))
assert.ok(!prompt.includes('【原文开始】\n〔第1章') || prompt.split('〔第').length - 1 === scope.excerptCount, 'prompt carries exactly the selected excerpt count')
assert.ok(systemPrompt.includes('只能依据'))
assert.equal(saved.name, '哈利·波特')
assert.ok(saved.aliases.includes('哈利'))
assert.ok(!saved.aliases.includes('哈利波特'), 'an alias equal to the canonical name after normalization is deduplicated')
assert.ok(!saved.aliases.includes('小哈'), 'aliases absent from the book are filtered')
assert.ok(saved.identity && saved.appearance && saved.clothing)
assert.equal(saved.personality, null, 'empty evidence yields no saved claim')
assert.deepEqual(saved.relationships, [])
assert.equal(saved.analysis.evidenceScope.mode, 'excerpts')
assert.equal(saved.analysis.evidenceScope.excerptCount, scope.excerptCount)
assert.equal(saved.analysis.evidenceScope.bookChars, totalChars)
console.log('excerpt analysis test passed:', {
  totalChars,
  evidenceChars: scope.evidenceChars,
  excerpts: scope.excerptCount,
  includedChapters: scope.includedChapters,
  occurrences: scope.totalOccurrences,
})
