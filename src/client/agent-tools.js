// Chat-side custom views for the EPUB tools. They are appended to the same client module by scripts/build-client.py.
const TOOL_VIEW_STYLES = [
  '.epubx-toolcard { display: flex; flex-direction: column; gap: 7px; width: 100%; margin: 6px 0; padding: 10px 12px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font-size: 13px; line-height: 19px; text-align: left; box-sizing: border-box; }',
  '.epubx-toolcard * { box-sizing: border-box; }',
  '.epubx-toolcard-head { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 8px 10px; min-width: 0; }',
  '.epubx-toolcard-icon { display: inline-flex; flex: none; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 8px; background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent); color: var(--dsw-alias-label-secondary); }',
  '.epubx-toolcard-heading { min-width: 0; flex: 1 1 220px; }',
  '.epubx-toolcard-title { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 7px; color: var(--dsw-alias-label-primary); font-size: 13px; font-weight: 600; line-height: 19px; }',
  '.epubx-toolcard-badge { display: inline-flex; flex: none; align-items: center; min-height: 19px; padding: 0 6px; border-radius: 999px; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent); color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 18px; font-weight: 500; white-space: nowrap; }',
  '.epubx-toolcard-badge-keywords { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent); color: var(--dsw-alias-label-primary); }',
  '.epubx-toolcard-badge-bypass { background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 22%, transparent); color: var(--dsw-alias-label-primary); }',
  '.epubx-toolcard-dot { color: var(--dsw-alias-label-tertiary); font-size: 12px; font-weight: 400; }',
  '.epubx-toolcard-book { margin-top: 1px; overflow: hidden; color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 17px; text-overflow: ellipsis; white-space: nowrap; }',
  '.epubx-toolcard-open { display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 5px; min-height: 28px; margin-left: auto; padding: 0 10px; border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 70%, var(--dsw-alias-border-l2)); border-radius: 7px; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; line-height: 18px; font-weight: 500; white-space: nowrap; cursor: pointer; }',
  '.epubx-toolcard-open:hover { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, var(--dsw-alias-bg-layer-1)); border-color: var(--dsw-alias-brand-primary); }',
  '.epubx-toolcard-open:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }',
  '.epubx-toolcard-running, .epubx-toolcard-error, .epubx-toolcard-summary { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; overflow-wrap: anywhere; }',
  '.epubx-toolcard-error { color: var(--dsw-alias-state-error-primary); }',
  '.epubx-toolcard-hitline { display: flex; flex-wrap: wrap; align-items: center; gap: 3px 6px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; overflow-wrap: anywhere; }',
  '.epubx-toolcard-hitline strong { color: var(--dsw-alias-label-primary); font-weight: 600; }',
  '.epubx-toolcard-sep { color: var(--dsw-alias-label-caption); }',
  '.epubx-toolcard-preview { display: -webkit-box; margin: 0; padding: 8px 10px; overflow: hidden; border-radius: 8px; background: color-mix(in srgb, var(--dsw-alias-label-primary) 4%, transparent); color: var(--dsw-alias-label-primary); font-size: 13px; line-height: 1.75; overflow-wrap: anywhere; white-space: pre-wrap; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }',
  '.epubx-toolcard-preview mark { padding: 1px 2px; border-radius: 3px; background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 38%, transparent); color: var(--dsw-alias-label-primary); font-weight: 600; }',
  '.epubx-toolcard-ranges { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; min-width: 0; }',
  '.epubx-toolcard-ranges-caption { color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 17px; }',
  '.epubx-toolcard-range { display: inline-flex; align-items: center; max-width: 100%; min-height: 21px; padding: 1px 7px; border-radius: 6px; background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent); color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 17px; overflow-wrap: anywhere; }',
  '.epubx-toolcard-range-primary { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent); color: var(--dsw-alias-label-primary); font-weight: 600; }',
  '.epubx-toolcard-range-more { color: var(--dsw-alias-label-tertiary); }',
  '.epubx-toolcard-notes { display: flex; flex-wrap: wrap; gap: 3px 10px; color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 16px; }',
  '.epubx-toolcard-note { display: inline-flex; align-items: center; gap: 4px; }',
  '@media (max-width: 560px) { .epubx-toolcard-open { margin-left: 38px; } }',
].join('\n')

function toolViewArgs(block) {
  if (!block || typeof block !== 'object') return null
  const raw = block.call && typeof block.call.argsRaw === 'string'
    ? block.call.argsRaw
    : (typeof block.argsRaw === 'string' ? block.argsRaw : '')
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null
  } catch { return null }
}

function toolViewText(block) {
  if (!block || !Array.isArray(block.content)) return ''
  return block.content
    .filter((item) => item && item.type === 'text' && typeof item.text === 'string')
    .map((item) => item.text)
    .join('\n')
}

function toolViewState(phase, block) {
  const isResult = phase === 'result' || Boolean(block && typeof block === 'object' && 'kind' in block)
  const failed = Boolean(isResult && block && (block.isError || (block.meta && block.meta.stopped)))
  const meta = isResult && block && block.meta && typeof block.meta === 'object' && !Array.isArray(block.meta) ? block.meta : null
  return { isResult, failed, meta }
}

function toolViewString(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : ''
}

/** Metadata is optional; accept finite numbers or numeric strings and ignore anything else. */
function toolViewNumber(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim()) {
    const numeric = Number(value)
    if (Number.isFinite(numeric)) return numeric
  }
  return null
}

function toolViewErrorLine(block, t) {
  return toolViewText(block).split('\n').find((line) => line.trim()) || t('error.generic')
}

function ToolCardSeparator() {
  return h('span', { className: 'epubx-toolcard-sep', 'aria-hidden': true }, '·')
}

function EpubLookupToolView({ phase, block, t, openSearchPanel }) {
  const args = toolViewArgs(block) || {}
  const query = typeof args.query === 'string' ? args.query.trim() : ''
  const argKeywords = Array.isArray(args.keywords)
    ? args.keywords.map((item) => toolViewString(typeof item === 'string' ? item : '')).filter(Boolean)
    : []
  const shortQuery = (value, max = 44) => {
    const text = String(value || '')
    return text.length > max ? `${text.slice(0, max)}…` : text
  }
  const { isResult, failed, meta } = toolViewState(phase, block)
  const errorMessage = failed ? toolViewErrorLine(block, t) : ''
  const total = meta ? Number(meta.total) || 0 : 0
  const shown = meta ? Number(meta.shown) || 0 : 0
  const first = meta && meta.firstHit && typeof meta.firstHit === 'object' ? meta.firstHit : null
  const preview = first && first.preview && typeof first.preview === 'object' ? first.preview : null
  const hitTitle = first ? chapterDisplay(t, first.chapterNumber, first.chapterTitle, first.chapterLabel) : ''
  const isKeywordsMode = Boolean(meta && meta.mode === 'keywords')
  const metaKeywords = meta && Array.isArray(meta.keywords) ? meta.keywords.map((item) => toolViewString(item)).filter(Boolean) : []
  const shownKeywords = metaKeywords.length > 0 ? metaKeywords : (isKeywordsMode ? argKeywords : [])
  // Keyword mode cannot jump to one passage; honour openable=false from any mode too.
  const canOpen = Boolean(isResult && !failed && meta && meta.openable !== false && meta.bookId && meta.query && total > 0 && typeof openSearchPanel === 'function')
  function handleOpen() {
    if (!canOpen) return
    openSearchPanel({
      kind: meta.kind === 'character' ? 'character' : 'text',
      bookId: meta.bookId,
      query: meta.query,
      firstHit: first ? { chapterIndex: first.chapterIndex, start: first.start, end: first.end } : null,
    })
  }

  const title = t('tool.title')
  let badge = null
  let badgeClass = 'epubx-toolcard-badge'
  let bodyNodes = []
  if (!isResult) {
    const label = query
      ? t('tool.runningQuery', { query: shortQuery(query) })
      : argKeywords.length > 0
        ? t('tool.runningKeywords', { keywords: shortQuery(argKeywords.join('、')) })
        : t('tool.running')
    bodyNodes.push(h('div', { key: 'running', className: 'epubx-toolcard-running', role: 'status' }, label))
  } else if (failed) {
    bodyNodes.push(h('div', { key: 'error', className: 'epubx-toolcard-error', role: 'alert' }, errorMessage))
  } else if (meta) {
    const modeKey = isKeywordsMode ? 'tool.modeKeywords' : meta.mode === 'approximate' ? 'tool.modeApprox' : meta.kind === 'character' ? 'tool.modeCharacter' : 'tool.modeLocate'
    badge = t(modeKey)
    if (isKeywordsMode) badgeClass = 'epubx-toolcard-badge epubx-toolcard-badge-keywords'
    if (total === 0) {
      bodyNodes.push(h('div', { key: 'nohits', className: 'epubx-toolcard-summary' }, t('tool.noHits')))
    } else if (preview) {
      const hitLine = []
      if (shownKeywords.length > 0) {
        hitLine.push(h('span', { key: 'kw' }, t('tool.keywordsInline', { keywords: shortQuery(shownKeywords.join('、'), 70) })), h(ToolCardSeparator, { key: 's0' }))
      }
      if (meta.query) hitLine.push(h('span', { key: 'q' }, t('tool.hitQuery', { query: shortQuery(meta.query, 60) })), h(ToolCardSeparator, { key: 's1' }))
      hitLine.push(h('strong', { key: 'chapter' }, hitTitle))
      if (Number.isFinite(first.chapterChar)) {
        hitLine.push(h(ToolCardSeparator, { key: 's2' }))
        hitLine.push(h('span', { key: 'char' }, t('tool.charAt', { char: formatNumber(first.chapterChar) })))
      }
      hitLine.push(h(ToolCardSeparator, { key: 's3' }))
      hitLine.push(h('span', { key: 'count' }, t('tool.hitCount', { shown, total })))
      bodyNodes.push(h('div', { key: 'hitline', className: 'epubx-toolcard-hitline' }, hitLine))
      bodyNodes.push(h('p', { key: 'preview', className: 'epubx-toolcard-preview' },
        preview.beforeTruncated ? '…' : '',
        preview.before || '',
        h('mark', { key: 'match' }, preview.match || ''),
        preview.after || '',
        preview.afterTruncated ? '…' : ''))
    } else if (isKeywordsMode) {
      const keywordSummary = shownKeywords.length > 0 ? shownKeywords.join('、') : String(meta.query || query || '')
      bodyNodes.push(h('div', { key: 'summary', className: 'epubx-toolcard-summary' },
        t('tool.summaryKeywords', { title: meta.bookTitle || 'EPUB', mode: t(modeKey), keywords: shortQuery(keywordSummary, 90), shown, total })))
    } else {
      const fullQuery = String(meta.query || query || '')
      bodyNodes.push(h('div', { key: 'summary', className: 'epubx-toolcard-summary' },
        t('tool.summary', { title: meta.bookTitle || 'EPUB', mode: t(modeKey), query: shortQuery(fullQuery), shown, total })))
    }
    const notes = []
    if (meta.mode === 'approximate' && first && Number.isFinite(first.coverage)) {
      notes.push(h('span', { key: 'coverage', className: 'epubx-toolcard-note' }, t('locate.coverage', { percent: first.coverage })))
    }
    const progressLabel = toolViewString(meta.progressChapterLabel)
    if (progressLabel) {
      notes.push(h('span', { key: 'progress', className: 'epubx-toolcard-note' }, t('tool.limitNoteLabel', { label: progressLabel })))
    } else if (meta.progressChapter) {
      notes.push(h('span', { key: 'progress', className: 'epubx-toolcard-note' }, t('tool.limitNote', { chapter: meta.progressChapter })))
    }
    if (meta.progressBypassed === true) {
      notes.push(h('span', { key: 'bypass', className: 'epubx-toolcard-note' }, t('tool.read.progressBypassed')))
    }
    if (meta.clippedByProgress === true || (meta.chapterScope && meta.chapterScope.clippedByProgress === true)) {
      notes.push(h('span', { key: 'clipped', className: 'epubx-toolcard-note' }, t('tool.scopeClipped')))
    }
    if (Number(meta.savedProfileCount) > 0) {
      notes.push(h('span', { key: 'profiles', className: 'epubx-toolcard-note' }, t('tool.profileMatches', { count: meta.savedProfileCount })))
    }
    if (notes.length > 0) bodyNodes.push(h('div', { key: 'notes', className: 'epubx-toolcard-notes' }, notes))
  } else {
    bodyNodes.push(h('div', { key: 'summary', className: 'epubx-toolcard-summary' }, t('tool.running')))
  }

  return h(React.Fragment, null,
    h('style', { key: 'epubx-tool-style' }, TOOL_VIEW_STYLES),
    h('div', { className: 'epubx-toolcard', 'data-state': failed ? 'error' : isResult ? 'ok' : 'running' },
      h('div', { className: 'epubx-toolcard-head' },
        h('span', { className: 'epubx-toolcard-icon' }, h(Icon, { name: 'book', size: 15 })),
        h('div', { className: 'epubx-toolcard-heading' },
          h('div', { className: 'epubx-toolcard-title' }, title, badge ? h('span', { className: badgeClass }, badge) : null,
            !isResult ? h('span', { className: 'epubx-toolcard-dot' }, ` · ${t('tool.searching')}`) : null),
          meta && meta.bookTitle ? h('div', { className: 'epubx-toolcard-book', title: meta.bookTitle }, `《${meta.bookTitle}》`) : null),
        canOpen ? h('button', {
          type: 'button', className: 'epubx-toolcard-open', onClick: handleOpen,
          title: t('tool.openTitle'), 'aria-label': t('tool.openTitle'),
        }, t('tool.open'), h(Icon, { name: 'arrowUpRight', size: 13 })) : null),
      bodyNodes))
}

/**
 * Custom chat card for epub_read_context. It summarizes the reading plan
 * (primary unit, characters returned vs. budget, covered units, continuation)
 * and never repeats the returned source text, which can be thousands of
 * characters long. Every metadata field is optional and degrades gracefully.
 */
function EpubReadContextToolView({ phase, block, t }) {
  const args = toolViewArgs(block) || {}
  const { isResult, failed, meta } = toolViewState(phase, block)
  const errorMessage = failed ? toolViewErrorLine(block, t) : ''
  const title = t('tool.read.title')
  let badge = null
  let badgeClass = 'epubx-toolcard-badge'
  const bodyNodes = []

  if (!isResult) {
    const hasCursor = Boolean(toolViewString(args.cursor))
    bodyNodes.push(h('div', { key: 'running', className: 'epubx-toolcard-running', role: 'status' },
      hasCursor ? t('tool.read.runningCursor') : t('tool.read.running')))
  } else if (failed) {
    bodyNodes.push(h('div', { key: 'error', className: 'epubx-toolcard-error', role: 'alert' }, errorMessage))
  } else if (!meta) {
    bodyNodes.push(h('div', { key: 'nometa', className: 'epubx-toolcard-summary' }, t('tool.read.noMeta')))
  } else {
    badge = t('tool.read.badge')
    const rawChapters = Array.isArray(meta.chapters) ? meta.chapters.filter((item) => item && typeof item === 'object') : []
    const primaryIndex = toolViewNumber(meta.primaryChapterIndex)
    const primaryNumber = toolViewNumber(meta.primaryChapterNumber)
    let primaryLabel = toolViewString(meta.primaryChapterLabel)
    if (!primaryLabel && primaryIndex !== null) {
      const match = rawChapters.find((item) => toolViewNumber(item.chapterIndex) === primaryIndex && toolViewString(item.chapterLabel))
      if (match) primaryLabel = toolViewString(match.chapterLabel)
    }
    if (!primaryLabel && primaryNumber !== null) primaryLabel = unitOnlyLabel(t, primaryNumber)
    if (!primaryLabel) primaryLabel = t('tool.read.unknownChapter')

    const returnedChars = toolViewNumber(meta.returnedChars)
    const maxChars = toolViewNumber(meta.maxChars)
    const remainingAfterChars = toolViewNumber(meta.remainingAfterChars)
    const unreadBeforeChars = toolViewNumber(meta.unreadBeforeChars)
    const anchorStart = toolViewNumber(meta.anchorStart)
    const anchorEnd = toolViewNumber(meta.anchorEnd)
    const progressApplied = toolViewNumber(meta.progressApplied)
    const progressLabel = toolViewString(meta.progressAppliedLabel) || toolViewString(meta.progressChapterLabel)
    const hasMoreKnown = typeof meta.hasMore === 'boolean'
    const hasMore = meta.hasMore === true

    if (meta.progressBypassed === true) {
      badge = t('tool.read.badgeBypass')
      badgeClass = 'epubx-toolcard-badge epubx-toolcard-badge-bypass'
    }

    const hitLine = [h('strong', { key: 'chapter' }, primaryLabel)]
    if (returnedChars !== null && maxChars !== null) {
      hitLine.push(h(ToolCardSeparator, { key: 's1' }))
      hitLine.push(h('span', { key: 'budget' }, t('tool.read.budget', { returned: formatNumber(returnedChars), max: formatNumber(maxChars) })))
    } else if (returnedChars !== null) {
      hitLine.push(h(ToolCardSeparator, { key: 's1' }))
      hitLine.push(h('span', { key: 'budget' }, t('tool.read.returnedOnly', { returned: formatNumber(returnedChars) })))
    } else if (maxChars !== null) {
      hitLine.push(h(ToolCardSeparator, { key: 's1' }))
      hitLine.push(h('span', { key: 'budget' }, t('tool.read.maxOnly', { max: formatNumber(maxChars) })))
    }
    bodyNodes.push(h('div', { key: 'hitline', className: 'epubx-toolcard-hitline' }, hitLine))

    const rangeNodes = []
    for (let position = 0; position < rawChapters.length; position += 1) {
      const item = rawChapters[position]
      const chapterIndex = toolViewNumber(item.chapterIndex)
      const chapterNumber = toolViewNumber(item.chapterNumber)
      let label = toolViewString(item.chapterLabel)
      if (!label) {
        const resolvedNumber = chapterNumber !== null ? chapterNumber : chapterIndex !== null ? chapterIndex + 1 : null
        if (resolvedNumber !== null) label = unitOnlyLabel(t, resolvedNumber)
      }
      if (!label) continue
      const from = toolViewNumber(item.from)
      const to = toolViewNumber(item.to)
      const isPrimary = primaryIndex !== null && chapterIndex === primaryIndex
      const props = { key: `range-${position}`, className: 'epubx-toolcard-range' + (isPrimary ? ' epubx-toolcard-range-primary' : '') }
      if (from !== null && to !== null) props.title = t('tool.read.rangeTitle', { from: formatNumber(from), to: formatNumber(to) })
      rangeNodes.push(h('span', props, label))
    }
    if (rangeNodes.length > 0) {
      let visible = rangeNodes
      if (rangeNodes.length > 4) {
        visible = rangeNodes.slice(0, 3).concat([
          h('span', { key: 'range-gap', className: 'epubx-toolcard-range epubx-toolcard-range-more', 'aria-hidden': true }, '…'),
          rangeNodes[rangeNodes.length - 1],
        ])
      }
      bodyNodes.push(h('div', { key: 'ranges', className: 'epubx-toolcard-ranges' },
        [h('span', { key: 'caption', className: 'epubx-toolcard-ranges-caption' }, t('tool.read.rangeCaption', { count: rangeNodes.length }))].concat(visible)))
    }

    const notes = []
    if (hasMoreKnown) {
      notes.push(h('span', { key: 'more', className: 'epubx-toolcard-note' }, hasMore ? t('tool.read.hasMore') : t('tool.read.reachedEnd')))
    }
    if (remainingAfterChars !== null && remainingAfterChars > 0) {
      notes.push(h('span', { key: 'remaining', className: 'epubx-toolcard-note' }, t('tool.read.remaining', { chars: formatNumber(remainingAfterChars) })))
    }
    if (unreadBeforeChars !== null && unreadBeforeChars > 0) {
      notes.push(h('span', { key: 'unread', className: 'epubx-toolcard-note' }, t('tool.read.unreadBefore', { chars: formatNumber(unreadBeforeChars) })))
    }
    if (meta.progressBypassed === true) {
      notes.push(h('span', { key: 'bypass', className: 'epubx-toolcard-note' }, t('tool.read.progressBypassed')))
    } else if (progressLabel) {
      notes.push(h('span', { key: 'limit', className: 'epubx-toolcard-note' }, t('tool.read.limitNoteLabel', { label: progressLabel })))
    } else if (progressApplied !== null && progressApplied > 0) {
      notes.push(h('span', { key: 'limit', className: 'epubx-toolcard-note' }, t('tool.read.limitNote', { chapter: formatNumber(progressApplied) })))
    }
    if (meta.clippedByProgress === true) {
      notes.push(h('span', { key: 'clipped', className: 'epubx-toolcard-note' }, t('tool.read.clipped')))
    }
    if (anchorStart !== null && anchorEnd !== null) {
      notes.push(h('span', { key: 'anchor', className: 'epubx-toolcard-note' }, t('tool.read.anchor', { from: formatNumber(anchorStart), to: formatNumber(anchorEnd) })))
    }
    notes.push(h('span', { key: 'source', className: 'epubx-toolcard-note' }, t('tool.read.notExpanded')))
    bodyNodes.push(h('div', { key: 'notes', className: 'epubx-toolcard-notes' }, notes))
  }

  return h(React.Fragment, null,
    h('style', { key: 'epubx-tool-style' }, TOOL_VIEW_STYLES),
    h('div', { className: 'epubx-toolcard', 'data-state': failed ? 'error' : isResult ? 'ok' : 'running', 'data-tool': 'read-context' },
      h('div', { className: 'epubx-toolcard-head' },
        h('span', { className: 'epubx-toolcard-icon' }, h(Icon, { name: 'book', size: 15 })),
        h('div', { className: 'epubx-toolcard-heading' },
          h('div', { className: 'epubx-toolcard-title' }, title, badge ? h('span', { className: badgeClass }, badge) : null,
            !isResult ? h('span', { className: 'epubx-toolcard-dot' }, ` · ${t('tool.read.searching')}`) : null),
          meta && toolViewString(meta.bookTitle) ? h('div', { className: 'epubx-toolcard-book', title: meta.bookTitle }, `《${meta.bookTitle}》`) : null)),
      bodyNodes))
}
