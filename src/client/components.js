const PROFILE_TOPICS = [
  ['identity', 'field.identity'],
  ['appearance', 'field.appearance'],
  ['clothing', 'field.clothing'],
  ['personality', 'field.personality'],
]

function evidenceList(evidence) {
  if (!Array.isArray(evidence) || evidence.length === 0) return null
  return h('ul', { className: 'epubx-evidence' },
    evidence.map((quote, index) => h('li', { key: index }, quote)))
}

function HitCard({ hit, active, showAliasTerm, matchedProfile, analysis, onOpen, onAnalyze, onViewProfile, t }) {
  const first = Boolean(hit.first)
  const preview = hit.preview || {}
  const chapterText = chapterDisplay(t, hit.chapterNumber, hit.chapterTitle, hit.chapterLabel)
  const analyzing = Boolean(first && analysis && analysis.status === 'running')
  const className = ['epubx-hit', first ? 'epubx-hit-first' : '', active ? 'epubx-hit-active' : ''].filter(Boolean).join(' ')
  let statusNode = null
  if (first && analysis && analysis.status !== 'idle') {
    const parts = []
    if (analysis.status === 'running') {
      parts.push(h('div', { key: 'progress', className: 'epubx-analysis-progress' }, h(ProgressBar, { label: t('progress.analyze') })))
      parts.push(h('div', { key: 'running', className: 'epubx-analysis-running', role: 'status' }, t('ai.runningHint')))
    } else if (analysis.status === 'done' && analysis.profile) {
      parts.push(h('div', { key: 'done', className: 'epubx-analysis-done', role: 'status' }, analysisSuccessText(t, analysis.profile)))
    } else if (analysis.status === 'error') {
      parts.push(h('div', { key: 'error', className: 'epubx-analysis-error', role: 'alert' }, t('ai.failedPrefix', { message: errorText(t, analysis.error) })))
    }
    statusNode = h('div', { className: 'epubx-analysis-state' }, parts)
  }

  return h('li', { className },
    h('article', null,
      h('button', {
        type: 'button',
        className: 'epubx-hit-main',
        onClick: () => onOpen(hit),
        'aria-label': t('hit.openAria', { number: hit.chapterNumber, char: formatNumber(hit.chapterChar) }),
        'aria-current': active ? 'location' : undefined,
      },
      h('span', { className: 'epubx-hit-head' },
        h('span', { className: 'epubx-hit-order', 'aria-hidden': true }, String(hit.order)),
        first ? h('span', { className: 'epubx-first-badge' }, t('hit.first')) : null,
        h('span', { className: 'epubx-hit-chapter' }, chapterText),
        h('span', { className: 'epubx-hit-pos' }, t('hit.position', { char: formatNumber(hit.chapterChar), global: formatNumber(hit.globalChar) })),
        showAliasTerm ? h('span', { className: 'epubx-hit-term' }, t('hit.alias', { term: hit.term })) : null),
      h('p', { className: 'epubx-preview' },
        preview.beforeTruncated ? '…' : '',
        preview.before || '',
        h('mark', { key: 'match', className: 'epubx-preview-match' }, preview.match || ''),
        preview.after || '',
        preview.afterTruncated ? '…' : '')),
      first ? h('div', { className: 'epubx-hit-foot' },
        h('span', { className: 'epubx-hit-foot-note' },
          matchedProfile ? t('ai.profileFoundNote', { name: matchedProfile.name }) : t('ai.costHint')),
        matchedProfile ? h('button', {
          type: 'button',
          className: 'epubx-btn epubx-btn-sm epubx-btn-ghost',
          onClick: () => onViewProfile(matchedProfile.id),
        }, t('ai.viewProfile')) : null,
        h('button', {
          type: 'button',
          className: 'epubx-btn epubx-btn-sm epubx-btn-ai',
          onClick: onAnalyze,
          disabled: analyzing,
          title: matchedProfile ? t('ai.reanalyzeTitle') : t('ai.analyzeTitle'),
        }, h(Icon, { name: 'sparkle', size: 13 }), analyzing ? t('ai.analyzing') : matchedProfile ? t('ai.reanalyze') : t('ai.analyze'))) : null,
      statusNode))
}

function ProfileCard({ profile, expanded, onToggle, onSearch, onFilter, t }) {
  const aliases = Array.isArray(profile.aliases) ? profile.aliases : []
  const filterBy = typeof onFilter === 'function' ? onFilter : () => {}
  const identity = profile.identity && typeof profile.identity.summary === 'string' ? profile.identity.summary : ''
  const analysis = profile.analysis && typeof profile.analysis === 'object' ? profile.analysis : null
  const scope = analysis && analysis.evidenceScope && typeof analysis.evidenceScope === 'object' ? analysis.evidenceScope : null
  const metaText = analysis
    ? t('profile.meta', {
      provider: analysis.provider || '?',
      model: analysis.model || '?',
      time: formatDateTime(analysis.analyzedAt),
    })
    : ''
  let scopeText = ''
  if (scope) {
    scopeText = scope.mode === 'full'
      ? t('profile.scopeFull', { chars: formatNumber(scope.bookChars || scope.evidenceChars || 0) })
      : t('profile.scopeExcerpts', {
        count: scope.excerptCount || 0,
        chars: formatNumber(scope.evidenceChars || 0),
        bookChars: formatNumber(scope.bookChars || 0),
      })
  }

  const body = []
  for (const [key, labelKey] of PROFILE_TOPICS) {
    const field = profile[key]
    const has = field && typeof field === 'object' && typeof field.summary === 'string' && field.summary.trim()
    body.push(h('section', { key, className: 'epubx-field' },
      h('h4', { className: 'epubx-field-label' }, t(labelKey)),
      has
        ? h(React.Fragment, null, h('p', { className: 'epubx-field-text' }, field.summary), evidenceList(field.evidence))
        : h('p', { className: 'epubx-field-none' }, t('field.none'))))
  }
  const relationships = Array.isArray(profile.relationships) ? profile.relationships : []
  body.push(h('section', { key: 'relationships', className: 'epubx-field' },
    h('h4', { className: 'epubx-field-label' }, t('field.relationships')),
    relationships.length > 0
      ? h('ul', { className: 'epubx-rel-list' }, relationships.map((item, index) => h('li', { key: `${item.target}-${item.relation}-${index}`, className: 'epubx-rel-item' },
        h('p', { className: 'epubx-rel-line' }, t('relationship.line', { target: item.target, relation: item.relation })),
        evidenceList(item.evidence))))
      : h('p', { className: 'epubx-field-none' }, t('field.none'))))
  if (metaText) body.push(h('p', { key: 'meta', className: 'epubx-analysis-meta' }, metaText))
  if (scopeText) body.push(h('p', { key: 'scope', className: 'epubx-analysis-meta' }, scopeText))

  return h('article', { className: 'epubx-profile' },
    h('div', { className: 'epubx-profile-head' },
      h('button', {
        type: 'button', className: 'epubx-profile-name-btn', onClick: () => filterBy(profile.name),
        title: t('profiles.filterNameAria', { name: profile.name }),
      }, profile.name),
      h('div', { className: 'epubx-alias-row' },
        h('span', { className: 'epubx-alias-caption' }, t('profiles.aliasCaption')),
        aliases.length > 0
          ? aliases.map((alias) => h('button', {
            key: alias, type: 'button', className: 'epubx-chip-btn', onClick: () => filterBy(alias),
            title: t('profiles.searchAliasAria', { alias }),
          }, alias))
          : h('span', { className: 'epubx-field-none' }, t('profiles.noAliases'))),
      identity ? h('p', { className: 'epubx-profile-identity' }, identity) : null,
      h('div', { className: 'epubx-profile-actions' },
        h('button', {
          type: 'button', className: 'epubx-btn epubx-btn-sm epubx-btn-ghost',
          'aria-expanded': expanded ? 'true' : 'false',
          onClick: () => onToggle(profile.id),
        }, h(Icon, { name: expanded ? 'chevronDown' : 'chevronRight', size: 14 }), expanded ? t('profiles.detailsHide') : t('profiles.detailsShow')),
        h('button', {
          type: 'button', className: 'epubx-btn epubx-btn-sm', onClick: () => onSearch(profile.name),
          title: t('profiles.searchNameAria', { name: profile.name }),
        }, h(Icon, { name: 'search', size: 13 }), t('profiles.searchNameButton')))),
    expanded ? h('div', { className: 'epubx-profile-body' }, body) : null)
}

function locateMatchText(match, max = 150) {
  const value = String(match || '')
  if (value.length <= max) return value
  const tail = Math.min(28, Math.floor(max / 4))
  return `${value.slice(0, max - tail)} … ${value.slice(-tail)}`
}

function LocateHitCard({ hit, active, onOpen, t }) {
  const preview = hit.preview || {}
  const approximate = typeof hit.coverage === 'number'
  const chapterText = chapterDisplay(t, hit.chapterNumber, hit.chapterTitle, hit.chapterLabel)
  const className = ['epubx-hit', 'epubx-locate-hit', active ? 'epubx-hit-active' : ''].filter(Boolean).join(' ')
  return h('li', { className },
    h('article', null,
      h('button', {
        type: 'button',
        className: 'epubx-hit-main',
        onClick: () => onOpen(hit),
        'aria-label': t('locate.openAria', { chapter: hit.chapterNumber, char: formatNumber(hit.chapterChar) }),
        'aria-current': active ? 'location' : undefined,
      },
      h('span', { className: 'epubx-hit-head' },
        h('span', { className: 'epubx-hit-order', 'aria-hidden': true }, String(hit.order)),
        approximate ? h('span', { className: 'epubx-approx-badge' }, t('locate.coverage', { percent: hit.coverage })) : null,
        h('span', { className: 'epubx-hit-chapter' }, chapterText),
        h('span', { className: 'epubx-hit-pos' }, t('hit.position', { char: formatNumber(hit.chapterChar), global: formatNumber(hit.globalChar) }))),
      h('p', { className: 'epubx-preview' },
        preview.beforeTruncated ? '…' : '',
        preview.before || '',
        h('mark', { key: 'match', className: 'epubx-preview-match' }, locateMatchText(preview.match)),
        preview.after || '',
        preview.afterTruncated ? '…' : ''))))
}

function ReaderPane({ book, chapters, reader, loading, error, bookError, highlight, markRef, onSelectChapter, onRetryChapter, onRetryBook, t }) {
  const scrollRef = useRef(null)
  const currentIndex = reader ? reader.index : 0

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    if (!highlight || highlight.chapterIndex !== (reader ? reader.index : -1)) el.scrollTop = 0
  }, [reader ? reader.index : -1, highlight ? highlight.hitId : null, highlight ? highlight.chapterIndex : -1])

  let heading = t('reader.emptyTitle')
  if (loading) heading = t('reader.loadingBook')
  else if (reader) heading = chapterDisplay(t, reader.number, reader.title, reader.chapterLabel)

  let bodyNode
  if (!book) {
    bodyNode = h('div', { className: 'epubx-reader-empty' },
      h('span', { className: 'epubx-reader-empty-icon' }, h(Icon, { name: 'book', size: 26 })),
      h('p', { className: 'epubx-reader-empty-title' }, t('reader.emptyTitle')),
      h('p', { className: 'epubx-reader-empty-desc' }, t('reader.emptyDesc')))
  } else if (bookError) {
    bodyNode = h('div', { className: 'epubx-reader-error', role: 'alert' },
      h('p', { className: 'epubx-center-title' }, t('reader.bookErrorTitle')),
      h('p', { className: 'epubx-center-desc' }, errorText(t, bookError)),
      onRetryBook ? h('button', { type: 'button', className: 'epubx-btn', onClick: onRetryBook }, t('boot.retry')) : null)
  } else if (loading) {
    bodyNode = h('div', { className: 'epubx-reader-loading', role: 'status' },
      h(ProgressBar, { label: t('progress.reader') }),
      h('span', null, t('reader.loading')))
  } else if (error) {
    bodyNode = h('div', { className: 'epubx-reader-error', role: 'alert' },
      h('p', { className: 'epubx-center-title' }, t('reader.errorTitle')),
      h('p', { className: 'epubx-center-desc' }, errorText(t, error.error || error)),
      onRetryChapter ? h('button', { type: 'button', className: 'epubx-btn', onClick: onRetryChapter }, t('boot.retry')) : null)
  } else if (reader) {
    const text = reader.text || ''
    let content = text
    if (highlight && highlight.chapterIndex === reader.index) {
      const start = Math.max(0, Math.min(text.length, highlight.start))
      const end = Math.max(start, Math.min(text.length, highlight.end))
      if (end > start) {
        content = h(React.Fragment, null,
          text.slice(0, start),
          h('mark', { key: 'highlight', ref: markRef, className: 'epubx-hl', id: 'epubx-active-highlight' }, text.slice(start, end)),
          text.slice(end))
      }
    }
    const subtitle = [t('reader.position', { current: formatNumber(reader.number), total: formatNumber(chapters.length) })]
    if (highlight && highlight.chapterIndex === reader.index) {
      subtitle.push(t('reader.located', { char: formatNumber(highlight.start + 1) }))
    }
    bodyNode = h('div', { className: 'epubx-reader-scroll', ref: scrollRef },
      h('article', { className: 'epubx-reader-body' },
        h('h2', { className: 'epubx-reader-title' }, chapterDisplay(t, reader.number, reader.title, reader.chapterLabel)),
        h('div', { className: 'epubx-reader-sub' }, subtitle.map((line, index) => h('span', { key: index }, line))),
        h('p', { className: 'epubx-reader-text' }, content)))
  } else {
    bodyNode = h('div', { className: 'epubx-reader-empty' },
      h('span', { className: 'epubx-reader-empty-icon' }, h(Icon, { name: 'book', size: 26 })),
      h('p', { className: 'epubx-reader-empty-title' }, t('reader.emptyTitle')),
      h('p', { className: 'epubx-reader-empty-desc' }, t('reader.emptyDesc')))
  }

  return h('section', { className: 'epubx-reader', 'aria-label': t('reader.ariaLabel') },
    book ? h('div', { className: 'epubx-reader-toolbar' },
      h('div', { className: 'epubx-reader-heading' },
        h('span', { className: 'epubx-reader-book', title: book.title }, book.title),
        h('span', { className: 'epubx-reader-chapter-label' }, heading)),
      chapters.length > 0 ? h('div', { className: 'epubx-reader-controls' },
        h('button', {
          type: 'button', className: 'epubx-btn epubx-btn-sm',
          disabled: loading || !reader || reader.index <= 0,
          onClick: () => onSelectChapter(currentIndex - 1),
        }, h(Icon, { name: 'chevronLeft', size: 14 }), t('reader.prev')),
        h('select', {
          className: 'epubx-chapter-select',
          'aria-label': t('reader.chapterSelectAria'),
          value: reader ? String(reader.index) : '0',
          disabled: loading || chapters.length === 0,
          onChange: (event) => onSelectChapter(Number(event.target.value)),
        }, chapters.map((chapter) => h('option', { key: chapter.index, value: String(chapter.index) },
          chapterDisplay(t, chapter.number, chapter.title, chapter.chapterLabel)))),
        h('button', {
          type: 'button', className: 'epubx-btn epubx-btn-sm',
          disabled: loading || !reader || reader.index >= chapters.length - 1,
          onClick: () => onSelectChapter(currentIndex + 1),
        }, t('reader.next'), h(Icon, { name: 'chevronRight', size: 14 }))) : null) : null,
    bodyNode)
}

function PanelIcon({ size }) {
  const px = size || 18
  return h('svg', {
    width: px, height: px, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': true, focusable: 'false',
    style: { display: 'block', flex: 'none' },
  },
  h('path', { d: 'M12 6.6C10.1 5.4 7.6 5.1 4.5 5.9V18.2C7.6 17.4 10.1 17.7 12 18.9C13.9 17.7 16.4 17.4 19.5 18.2V5.9C16.4 5.1 13.9 5.4 12 6.6Z' }),
  h('path', { d: 'M12 6.7V18.9' }),
  h('circle', { cx: 15.7, cy: 11.7, r: 2.8, fill: 'var(--dsw-alias-bg-base)' }),
  h('path', { d: 'M17.8 13.8L20 16.1' }))
}
