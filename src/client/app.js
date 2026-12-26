function EpubSearchPage({ t, pickDirectory }) {
  const [state, setState] = useState(null)
  const [bootError, setBootError] = useState(null)
  const [bootLoading, setBootLoading] = useState(true)
  const [bootNonce, setBootNonce] = useState(0)

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [rootDraft, setRootDraft] = useState('')
  const [settingsError, setSettingsError] = useState(null)
  const [savingRoot, setSavingRoot] = useState(false)

  const [notice, setNotice] = useState(null)
  const [importing, setImporting] = useState(false)

  const [selectedBookId, setSelectedBookId] = useState(null)
  const [bookDetail, setBookDetail] = useState(null)
  const [bookLoading, setBookLoading] = useState(false)
  const [bookError, setBookError] = useState(null)

  // Saved profiles are kept per book id. The profiles visible in the page are
  // always derived from the currently selected book's own bucket.
  const [profilesByBook, setProfilesByBook] = useState({})
  const [profilesLoading, setProfilesLoading] = useState(false)
  const [profilesError, setProfilesError] = useState(null)
  const [profilesWarnings, setProfilesWarnings] = useState([])

  const [activeTab, setActiveTab] = useState('search')
  const [profileQuery, setProfileQuery] = useState('')

  const [query, setQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState('')
  const [results, setResults] = useState(null)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState(null)
  const [currentHitId, setCurrentHitId] = useState(null)

  const [highlight, setHighlight] = useState(null)
  const [reader, setReader] = useState(null)
  const [readerLoading, setReaderLoading] = useState(false)
  const [readerError, setReaderError] = useState(null)

  const [analysisJobs, setAnalysisJobs] = useState([])
  const [dismissedAnalysisJobs, setDismissedAnalysisJobs] = useState(readStoredDismissedAnalysisJobs)
  const [rebuilding, setRebuilding] = useState(false)
  const [expandedProfiles, setExpandedProfiles] = useState({})

  const [locateQuery, setLocateQuery] = useState('')
  const [locateResults, setLocateResults] = useState(null)
  const [locateSearching, setLocateSearching] = useState(false)
  const [locateError, setLocateError] = useState(null)
  const [sideWidth, setSideWidth] = useState(readStoredSideWidth)
  const [pageIntent, setPageIntent] = useState(null)
  // Display-only book categories. See book-groups.json in the plugin data
  // directory; these never change the library folders on disk.
  const [collapsedGroups, setCollapsedGroups] = useState({})
  const [groupForm, setGroupForm] = useState(null)
  const [groupSaving, setGroupSaving] = useState(false)
  const [groupError, setGroupError] = useState(null)

  const fileInputRef = useRef(null)
  const markRef = useRef(null)
  const bootSeq = useRef(0)
  const bookSeq = useRef(0)
  const chapterSeq = useRef(0)
  const searchSeq = useRef(0)
  const locateSeq = useRef(0)
  const workspaceRef = useRef(null)
  const sideDragRef = useRef(null)
  const analysisStartRef = useRef(null)

  /**
   * Fold host job snapshots into the page: keep the job list current and put
   * every completed profile into the archive bucket of the job's own book.
   * A job for another book updates only that book's bucket; profiles of
   * different books are never merged into one list.
   */
  function applyAnalysisJobs(incoming, options = {}) {
    const list = (Array.isArray(incoming) ? incoming : [])
      .filter((job) => job && typeof job === 'object' && typeof job.id === 'string')
    const reconcile = Boolean(options && options.reconcile)
    if (list.length === 0 && !reconcile) return
    setAnalysisJobs((previous) => (reconcile ? reconcileAnalysisJobs(previous, list) : mergeAnalysisJobs(previous, list)))
    const finishedByBook = new Map()
    for (const job of list) {
      if (!job || job.status !== 'done' || !job.profile || typeof job.bookId !== 'string' || !job.bookId) continue
      const group = finishedByBook.get(job.bookId) || []
      group.push(job.profile)
      finishedByBook.set(job.bookId, group)
    }
    if (finishedByBook.size > 0) {
      // Concurrent analyses can finish out of start order (e.g. two aliases
      // of a not-yet-saved character); mergeSavedProfiles keeps the newest
      // updatedAt per character inside each book's own bucket.
      setProfilesByBook((previous) => {
        let next = previous
        for (const [bookId, finished] of finishedByBook) {
          next = mergeProfilesForBook(next, bookId, finished)
        }
        return next
      })
    }
  }

  async function loadChapter(bookId, chapterIndex) {
    const token = ++chapterSeq.current
    setReaderLoading(true)
    setReaderError(null)
    try {
      const payload = await apiPost('chapter', { bookId, chapterIndex })
      if (token !== chapterSeq.current) return
      setReader({
        index: payload.index,
        number: payload.number,
        title: payload.title,
        chapterLabel: chapterTextValue(payload.chapterLabel) || null,
        text: payload.text || '',
        charCount: payload.charCount,
        chapterCount: payload.chapterCount,
      })
      setReaderLoading(false)
    } catch (error) {
      if (token !== chapterSeq.current) return
      if (error && error.name === 'AbortError') return
      setReaderError({ error, chapterIndex })
      setReaderLoading(false)
    }
  }

  function resetBookView() {
    ++bookSeq.current
    ++chapterSeq.current
    ++searchSeq.current
    ++locateSeq.current
    setSelectedBookId(null)
    setBookDetail(null)
    setBookLoading(false)
    setBookError(null)
    setProfilesByBook({})
    setProfilesLoading(false)
    setProfilesError(null)
    setProfilesWarnings([])
    setActiveTab('search')
    setProfileQuery('')
    setExpandedProfiles({})
    setQuery('')
    setSubmittedQuery('')
    setResults(null)
    setSearching(false)
    setSearchError(null)
    setCurrentHitId(null)
    setHighlight(null)
    setReader(null)
    setReaderLoading(false)
    setReaderError(null)
    setLocateQuery('')
    setLocateResults(null)
    setLocateSearching(false)
    setLocateError(null)
    setGroupForm(null)
    setGroupError(null)
    setCollapsedGroups({})
  }

  function selectBook(bookId) {
    if (!bookId) return
    const bookToken = ++bookSeq.current
    ++chapterSeq.current
    ++searchSeq.current
    ++locateSeq.current
    setSelectedBookId(bookId)
    setBookDetail(null)
    setBookError(null)
    setBookLoading(true)
    // Keep other books' cached buckets: they are never displayed under this
    // book, and switching back can show its own archive immediately.
    setProfilesError(null)
    setProfilesWarnings([])
    setProfilesLoading(true)
    setActiveTab('search')
    setProfileQuery('')
    setExpandedProfiles({})
    setQuery('')
    setSubmittedQuery('')
    setResults(null)
    setSearchError(null)
    setSearching(false)
    setCurrentHitId(null)
    setHighlight(null)
    setReader(null)
    setReaderError(null)
    setReaderLoading(false)
    setLocateQuery('')
    setLocateResults(null)
    setLocateSearching(false)
    setLocateError(null)

    apiPost('book', { bookId }).then((payload) => {
      if (bookToken !== bookSeq.current) return
      setBookDetail({ book: payload.book, chapters: payload.chapters || [], index: payload.index })
      setBookLoading(false)
      loadChapter(bookId, 0)
    }).catch((error) => {
      if (bookToken !== bookSeq.current || (error && error.name === 'AbortError')) return
      setBookError(error)
      setBookLoading(false)
    })

    apiPost('profiles', { bookId }).then((payload) => {
      if (bookToken !== bookSeq.current) return
      setProfilesByBook((previous) => mergeProfilesForBook(previous, bookId, Array.isArray(payload.profiles) ? payload.profiles : []))
      setProfilesWarnings(Array.isArray(payload.warnings) ? payload.warnings : [])
      setProfilesLoading(false)
    }).catch((error) => {
      if (bookToken !== bookSeq.current || (error && error.name === 'AbortError')) return
      setProfilesError(error)
      setProfilesLoading(false)
    })

    // Reconnect to analysis jobs the host kept running (or finished) while
    // this page was away. An older response must not overwrite a newer book.
    apiPost('analysis-status', {}).then((payload) => {
      if (bookToken !== bookSeq.current) return
      applyAnalysisJobs(Array.isArray(payload.jobs) ? payload.jobs : [], { reconcile: true })
    }).catch(() => {
      // Job status is best-effort: the rest of the library stays usable.
    })
  }

  async function refreshProfiles() {
    const bookId = selectedBookId
    if (!bookId) return
    const token = bookSeq.current
    setProfilesLoading(true)
    setProfilesError(null)
    try {
      const payload = await apiPost('profiles', { bookId })
      if (token !== bookSeq.current) return
      setProfilesByBook((previous) => mergeProfilesForBook(previous, bookId, Array.isArray(payload.profiles) ? payload.profiles : []))
      setProfilesWarnings(Array.isArray(payload.warnings) ? payload.warnings : [])
    } catch (error) {
      if (token !== bookSeq.current || (error && error.name === 'AbortError')) return
      setProfilesError(error)
    } finally {
      if (token === bookSeq.current) setProfilesLoading(false)
    }
  }

  async function saveRoot() {
    const value = rootDraft.trim()
    if (!value) {
      setSettingsError({ code: 'ROOT_REQUIRED', message: '' })
      return
    }
    setSavingRoot(true)
    setSettingsError(null)
    try {
      const payload = await apiPost('settings', { libraryRoot: value })
      const next = normalizeState(payload)
      setState(next)
      setRootDraft(next.libraryRoot || value)
      setSettingsOpen(false)
      setBootError(null)
      setNotice({ kind: 'success', text: t('setup.saved') })
      if (next.configured && next.rootExists) {
        const preferred = next.books.find((book) => book.id === selectedBookId) || preferredBookId(next)
        if (preferred) selectBook(preferred.id)
        else resetBookView()
      } else {
        resetBookView()
      }
    } catch (error) {
      if (error && error.name === 'AbortError') return
      setSettingsError(error)
    } finally {
      setSavingRoot(false)
    }
  }

  function changeRootDraft(value) {
    setRootDraft(value)
    if (settingsError) setSettingsError(null)
  }

  async function chooseRoot() {
    if (typeof pickDirectory !== 'function') {
      setSettingsError({ code: 'PICKER_UNAVAILABLE', message: t('setup.pickerUnavailable') })
      return
    }
    try {
      const picked = await pickDirectory()
      if (typeof picked === 'string' && picked) {
        changeRootDraft(picked)
      }
    } catch (error) {
      if (error && error.name === 'AbortError') return
      setSettingsError({ code: 'PICKER_UNAVAILABLE', message: t('setup.pickerUnavailable') })
    }
  }

  function toggleSettings() {
    if (!state || !state.configured || !state.rootExists) return
    if (settingsOpen) {
      setSettingsOpen(false)
      setSettingsError(null)
      setRootDraft(state.libraryRoot || '')
    } else {
      setRootDraft(state.libraryRoot || '')
      setSettingsError(null)
      setSettingsOpen(true)
    }
  }

  function applyReadingContext(raw) {
    const readingContext = normalizeReadingContext(raw)
    setState((previous) => previous ? { ...previous, readingContext } : previous)
    return readingContext
  }

  async function rememberCurrentBook() {
    const bookId = selectedBookId
    if (!bookId) return
    setNotice(null)
    try {
      const payload = await apiPost('context-set-book', { book: bookId })
      const reading = applyReadingContext(payload.readingContext)
      if (!reading.activeBook) return
      const progressLabel = reading.progressChapterLabel
      setNotice({
        kind: 'success',
        text: reading.progressChapter
          ? (progressLabel
            ? t('context.bookSavedWithProgressLabel', { title: reading.activeBook.title, label: progressLabel })
            : t('context.bookSavedWithProgress', { title: reading.activeBook.title, chapter: reading.progressChapter }))
          : t('context.bookSaved', { title: reading.activeBook.title }),
      })
    } catch (error) {
      if (error && error.name === 'AbortError') return
      setNotice({ kind: 'error', text: textError(error) })
    }
  }

  async function saveReadingProgress(event) {
    event.preventDefault()
    const form = event.currentTarget
    const field = form && form.elements ? form.elements.chapter : null
    const rawValue = field ? field.value : ''
    if (String(rawValue).trim() === '') {
      setNotice({ kind: 'error', text: t('error.chapterInvalid') })
      return
    }
    setNotice(null)
    try {
      const payload = await apiPost('context-set-progress', { chapter: Number(rawValue) })
      const reading = applyReadingContext(payload.readingContext)
      if (!reading.activeBook || !reading.progressChapter) return
      setNotice({
        kind: 'success',
        text: reading.progressChapterLabel
          ? t('context.progressSavedLabel', { title: reading.activeBook.title, label: reading.progressChapterLabel })
          : t('context.progressSaved', { title: reading.activeBook.title, chapter: reading.progressChapter }),
      })
    } catch (error) {
      if (error && error.name === 'AbortError') return
      setNotice({ kind: 'error', text: textError(error) })
    }
  }

  async function clearReadingProgress() {
    setNotice(null)
    try {
      const payload = await apiPost('context-clear-progress', {})
      const reading = applyReadingContext(payload.readingContext)
      setNotice({ kind: 'success', text: reading.activeBook ? t('context.progressCleared', { title: reading.activeBook.title }) : t('context.progressClearedGeneric') })
    } catch (error) {
      if (error && error.name === 'AbortError') return
      setNotice({ kind: 'error', text: textError(error) })
    }
  }

  async function handleFileChange(event) {
    const file = event.target.files && event.target.files[0]
    event.target.value = ''
    if (!file) return
    if (!/\.epub$/i.test(file.name || '')) {
      setNotice({ kind: 'error', text: t('import.invalidType') })
      return
    }
    if (typeof file.size === 'number' && file.size > MAX_EPUB_BYTES) {
      setNotice({ kind: 'error', text: t('import.tooLarge') })
      return
    }
    setImporting(true)
    setNotice(null)
    try {
      const payload = await apiUploadEpub(file)
      const next = normalizeState(await apiPost('state', {}))
      setState(next)
      const book = payload.book
      const text = payload.duplicate
        ? t('import.duplicate', { title: book.title })
        : t('import.success', {
          title: book.title,
          chapters: formatNumber(book.chapterCount),
          chars: formatNumber(book.charCount),
        })
      setNotice({ kind: payload.duplicate ? 'info' : 'success', text })
      selectBook(book.id)
    } catch (error) {
      if (error && error.name === 'AbortError') return
      setNotice({ kind: 'error', text: textError(error) })
    } finally {
      setImporting(false)
    }
  }

  function textError(error) {
    return errorText(t, error)
  }

  async function rebuildIndex() {
    const bookId = selectedBookId
    if (!bookId || rebuilding) return
    const token = bookSeq.current
    setRebuilding(true)
    setNotice(null)
    try {
      const payload = await apiPost('rebuild', { bookId })
      setState((previous) => previous
        ? { ...previous, books: previous.books.map((book) => book.id === payload.book.id ? payload.book : book) }
        : previous)
      if (token !== bookSeq.current) return
      setBookDetail({ book: payload.book, chapters: payload.chapters || [], index: payload.index })
      setNotice({
        kind: 'success',
        text: t('books.rebuildSuccess', {
          chapters: formatNumber(payload.chapters.length),
          chars: formatNumber(payload.book.charCount),
        }),
      })
      if (submittedQuery) runSearch(submittedQuery)
    } catch (error) {
      if (error && error.name === 'AbortError') return
      setNotice({ kind: 'error', text: textError(error) })
    } finally {
      setRebuilding(false)
    }
  }

  async function runSearch(raw, options = {}) {
    const value = typeof raw === 'string' ? raw : query
    const bookId = selectedBookId
    if (!bookId) {
      setSearchError({ code: 'BOOK_NOT_FOUND', message: '' })
      return
    }
    const trimmed = value.trim()
    if (!trimmed) {
      setSearchError({ code: 'QUERY_REQUIRED', message: '' })
      return
    }
    const token = ++searchSeq.current
    setQuery(trimmed)
    setSubmittedQuery(trimmed)
    setSearching(true)
    setSearchError(null)
    setResults(null)
    setCurrentHitId(null)
    setHighlight(null)
    try {
      const payload = await apiPost('search', { bookId, query: trimmed })
      if (token !== searchSeq.current) return
      setResults(payload)
      if (options.openFirst && Array.isArray(payload.hits) && payload.hits[0]) openHit(payload.hits[0])
    } catch (error) {
      if (token !== searchSeq.current || (error && error.name === 'AbortError')) return
      setSearchError(error)
    } finally {
      if (token === searchSeq.current) setSearching(false)
    }
  }

  function handleSearchSubmit(event) {
    event.preventDefault()
    runSearch(query)
  }

  async function runLocate(raw, options = {}) {
    const value = typeof raw === 'string' ? raw : locateQuery
    const bookId = selectedBookId
    if (!bookId) {
      setLocateError({ code: 'BOOK_NOT_FOUND', message: '' })
      return
    }
    const trimmed = value.trim()
    if (!trimmed) {
      setLocateError({ code: 'QUERY_REQUIRED', message: '' })
      return
    }
    const token = ++locateSeq.current
    setActiveTab('locate')
    setLocateQuery(trimmed)
    setLocateSearching(true)
    setLocateError(null)
    setLocateResults(null)
    setCurrentHitId(null)
    setHighlight(null)
    try {
      const payload = await apiPost('locate', { bookId, query: trimmed })
      if (token !== locateSeq.current) return
      setLocateResults(payload)
      if (options.openFirst && Array.isArray(payload.hits) && payload.hits[0]) openHit(payload.hits[0])
    } catch (error) {
      if (token !== locateSeq.current || (error && error.name === 'AbortError')) return
      setLocateError(error)
    } finally {
      if (token === locateSeq.current) setLocateSearching(false)
    }
  }

  function handleLocateSubmit(event) {
    event.preventDefault()
    runLocate(locateQuery)
  }

  // Explicit shortcut from a saved profile to global original-text search.
  function searchBookFromProfiles(term) {
    const value = String(term == null ? '' : term).trim()
    if (!value) return
    setActiveTab('search')
    runSearch(value)
  }

  // Name and alias chips filter saved profiles in place; they never switch to
  // the global original-text search.
  function filterProfilesByTerm(term) {
    const value = String(term == null ? '' : term).trim()
    if (!value) return
    setActiveTab('profiles')
    setProfileQuery(value)
  }

  function handleProfileSubmit(event) {
    event.preventDefault()
    setProfileQuery((previous) => previous.trim())
  }

  function openHit(hit) {
    if (!selectedBookId) return
    setCurrentHitId(hit.id)
    setHighlight({ hitId: hit.id, chapterIndex: hit.chapterIndex, start: hit.start, end: hit.end })
    if (!reader || reader.index !== hit.chapterIndex || readerLoading || readerError) {
      loadChapter(selectedBookId, hit.chapterIndex)
    }
  }

  function selectChapter(index) {
    if (!selectedBookId || !bookDetail) return
    if (!Number.isInteger(index) || index < 0 || index >= bookDetail.chapters.length) return
    setCurrentHitId(null)
    setHighlight(null)
    loadChapter(selectedBookId, index)
  }

  async function runAnalysis() {
    const bookId = selectedBookId
    const term = submittedQuery
    const currentAnalysisProfile = analyzedProfile
    if (!bookId || !term || !results || !results.hits || results.hits.length === 0) return
    if (!analysisStartRef.current) analysisStartRef.current = new Set()
    const startKey = `${bookId}:${currentAnalysisProfile ? `profile:${currentAnalysisProfile.id}` : `query:${normalizeKey(term)}`}`
    if (analysisForQuery.status === 'running' || analysisStartRef.current.has(startKey)) return
    analysisStartRef.current.add(startKey)
    try {
      const payload = await apiPost('analyze', {
        bookId,
        query: term,
        profileId: currentAnalysisProfile ? currentAnalysisProfile.id : undefined,
      })
      if (payload && payload.job) applyAnalysisJobs([payload.job])
    } catch (error) {
      if (error && error.name === 'AbortError') return
      // The start request itself failed (e.g. the host is unreachable). Show
      // it on this character just like an error the job reported later.
      const at = new Date().toISOString()
      applyAnalysisJobs([{
        id: `analysis-start-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        bookId,
        query: term,
        status: 'error',
        startedAt: at,
        finishedAt: at,
        error: {
          code: error && error.code ? String(error.code) : 'AI_FAILED',
          message: error && error.message ? String(error.message) : '',
        },
      }])
    } finally {
      analysisStartRef.current.delete(startKey)
    }
  }

  function dismissAnalysisJob(jobId) {
    setDismissedAnalysisJobs((previous) => {
      if (previous && previous[jobId]) return previous
      const next = { ...previous, [jobId]: true }
      storeDismissedAnalysisJobs(next)
      return next
    })
  }

  function toggleProfile(profileId) {
    setExpandedProfiles((previous) => ({ ...previous, [profileId]: !previous[profileId] }))
  }

  function viewProfile(profileId) {
    setExpandedProfiles((previous) => ({ ...previous, [profileId]: true }))
    setActiveTab('profiles')
  }

  /** Open the saved profile of a (possibly other-book) finished job. */
  function openAnalysisProfile(job) {
    if (!job || !job.profile || typeof job.profile.id !== 'string') return
    if (job.bookId !== selectedBookId) selectBook(job.bookId)
    viewProfile(job.profile.id)
  }

  function maxSideWidth() {
    const workspace = workspaceRef.current
    const rect = workspace && typeof workspace.getBoundingClientRect === 'function'
      ? workspace.getBoundingClientRect()
      : null
    if (!rect || !Number.isFinite(rect.width) || rect.width <= 0) return SIDE_WIDTH_MAX
    // Keep at least ~470px for the splitter and the reading column.
    return Math.max(SIDE_WIDTH_MIN, Math.min(SIDE_WIDTH_MAX, rect.width - 470))
  }

  function startSideDrag(event) {
    if (event && event.button !== undefined && event.button !== 0) return
    const start = clampSideWidth(sideWidth, maxSideWidth())
    sideDragRef.current = { pointerId: event ? event.pointerId : undefined, startX: event ? event.clientX : 0, startWidth: start }
    setSideWidth(start)
    try {
      if (event && event.currentTarget && typeof event.currentTarget.setPointerCapture === 'function') {
        event.currentTarget.setPointerCapture(event.pointerId)
      }
    } catch { /* Pointer capture is an enhancement; dragging still works without it. */ }
    if (event && typeof event.preventDefault === 'function') event.preventDefault()
  }

  function moveSideDrag(event) {
    const drag = sideDragRef.current
    if (!drag || !event) return
    if (drag.pointerId !== undefined && event.pointerId !== undefined && drag.pointerId !== event.pointerId) return
    setSideWidth(clampSideWidth(drag.startWidth + (event.clientX - drag.startX), maxSideWidth()))
  }

  function endSideDrag() {
    sideDragRef.current = null
  }

  function handleSplitterKeyDown(event) {
    if (!event) return
    if (event.key === 'Home') {
      setSideWidth(SIDE_WIDTH_MIN)
      event.preventDefault()
      return
    }
    if (event.key === 'End') {
      setSideWidth(clampSideWidth(maxSideWidth(), maxSideWidth()))
      event.preventDefault()
      return
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    const step = event.shiftKey ? 48 : 24
    const delta = event.key === 'ArrowLeft' ? -step : step
    setSideWidth(clampSideWidth(sideWidth + delta, maxSideWidth()))
    event.preventDefault()
  }

  const hasRunningAnalysis = analysisJobs.some((job) => job && job.status === 'running')

  // Initial load and explicit retry.
  useEffect(() => {
    const controller = new AbortController()
    let alive = true
    const token = ++bootSeq.current
    setBootLoading(true)
    setBootError(null)
    apiPost('state', {}, controller.signal).then((payload) => {
      if (!alive || token !== bootSeq.current) return
      const next = normalizeState(payload)
      setState(next)
      setRootDraft(next.libraryRoot || next.suggestedRoot || '')
      setBootLoading(false)
      if (next.configured && next.rootExists && next.books.length > 0) {
        // Open on the saved current chat book so this page starts in the same
        // book the reader is focused on; fall back to the first book only when
        // no usable chat book has been saved yet.
        const preferred = preferredBookId(next)
        if (preferred) selectBook(preferred)
      }
    }).catch((error) => {
      if (!alive || token !== bootSeq.current || (error && error.name === 'AbortError')) return
      setBootError(error)
      setBootLoading(false)
    })
    return () => {
      alive = false
      controller.abort()
    }
  }, [bootNonce])

  // Leaving the page never aborts an analysis: the Host owns the job. Poll
  // its snapshots while something is in flight (a remount or reload reconnects
  // through selectBook's analysis-status request and resumes this loop).
  useEffect(() => {
    if (!hasRunningAnalysis) return undefined
    if (typeof window === 'undefined' || typeof window.setTimeout !== 'function') return undefined
    let cancelled = false
    let timer = 0
    const poll = async () => {
      timer = 0
      try {
        const payload = await apiPost('analysis-status', {})
        if (cancelled) return
        applyAnalysisJobs(Array.isArray(payload.jobs) ? payload.jobs : [], { reconcile: true })
      } catch (error) {
        if (error && error.name === 'AbortError') return
      }
      if (!cancelled) timer = window.setTimeout(poll, ANALYSIS_JOB_POLL_MS)
    }
    timer = window.setTimeout(poll, ANALYSIS_JOB_POLL_MS)
    return () => {
      cancelled = true
      if (timer) window.clearTimeout(timer)
    }
  }, [hasRunningAnalysis])

  // Receive navigation intents from chat tool cards, either live or on mount.
  useEffect(() => {
    function receive(intent) {
      if (!intent || typeof intent !== 'object') return
      pageIntentBus.pending = null
      setPageIntent({ ...intent })
    }
    const unsubscribe = pageIntentBus.subscribe(receive)
    const pending = pageIntentBus.take()
    if (pending) receive(pending)
    return unsubscribe
  }, [])

  // Remember the user's preferred divider position on this origin.
  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(SIDE_WIDTH_STORAGE_KEY, JSON.stringify(sideWidth))
      }
    } catch { /* Private mode or storage quota must not break the page. */ }
  }, [sideWidth])

  // If a fresh library state has books but no valid selection, open the saved
  // current chat book first (or the first listed book when none is saved).
  useEffect(() => {
    if (pageIntent) return
    if (!state || !state.configured || !state.rootExists) return
    if (state.books.length === 0) return
    if (selectedBookId && state.books.some((book) => book.id === selectedBookId)) return
    if (bookLoading) return
    const preferred = preferredBookId(state)
    if (preferred) selectBook(preferred)
  }, [state, selectedBookId, bookLoading, pageIntent])

  // Turn a chat card's intent into a selected book, tab, query and first hit.
  useEffect(() => {
    if (!pageIntent || !state || !state.configured || !state.rootExists) return
    if (state.books.length === 0) return
    let target = pageIntent.bookId ? state.books.find((book) => book.id === pageIntent.bookId) : null
    if (!target && typeof pageIntent.bookTitle === 'string' && pageIntent.bookTitle) {
      const wanted = normalizeKey(pageIntent.bookTitle)
      target = state.books.find((book) => normalizeKey(book.title) === wanted) || null
    }
    if (!target) target = state.books[0]
    if (!target) return
    if (selectedBookId !== target.id) {
      selectBook(target.id)
      return
    }
    if (bookLoading || !bookDetail || !bookDetail.book || bookDetail.book.id !== target.id) return
    const intent = pageIntent
    setPageIntent(null)
    const wantedQuery = typeof intent.query === 'string' ? intent.query.trim() : ''
    if (!wantedQuery) return
    if (intent.kind === 'character') {
      setProfileQuery('')
      setActiveTab('search')
      setQuery(wantedQuery)
      runSearch(wantedQuery, { openFirst: true })
    } else {
      runLocate(wantedQuery, { openFirst: true })
    }
  }, [pageIntent, state, selectedBookId, bookDetail, bookLoading])

  // Scroll the in-reader highlight into view after its chapter is painted.
  useEffect(() => {
    if (!highlight || !reader || readerLoading || readerError) return
    if (reader.index !== highlight.chapterIndex) return
    let firstFrame = 0
    let secondFrame = 0
    firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        const element = markRef.current
        if (!element || typeof element.scrollIntoView !== 'function') return
        const reduce = typeof window.matchMedia === 'function'
          && window.matchMedia('(prefers-reduced-motion: reduce)').matches
        element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
      })
    })
    return () => {
      window.cancelAnimationFrame(firstFrame)
      window.cancelAnimationFrame(secondFrame)
    }
  }, [highlight, reader, readerLoading, readerError])

  const books = state ? state.books : []
  // Only this book's archive bucket is visible; no other book's profiles can
  // leak into the tab count, filter, heading, analysis matching or profile list.
  const profiles = savedProfilesForBook(profilesByBook, selectedBookId)
  const selectedBook = bookDetail
    ? bookDetail.book
    : (books.find((book) => book.id === selectedBookId) || null)
  const chapters = bookDetail ? bookDetail.chapters : []

  const analyzedProfile = useMemo(() => {
    if (!submittedQuery) return null
    return profiles.find((profile) => profileMatchesQuery(profile, submittedQuery)) || null
  }, [profiles, submittedQuery])

  // What the first hit should show for the character currently on screen.
  // Derived from host job snapshots, so choosing another name never clears it.
  const analysisForQuery = analysisStateForQuery(analysisJobs, selectedBookId, submittedQuery, profiles)

  function renderSetupCard() {
    return h('div', { className: 'epubx-setup-wrap' },
      h('section', { className: 'epubx-setup-card', 'aria-labelledby': 'epubx-setup-title' },
        h('span', { className: 'epubx-setup-icon' }, h(Icon, { name: 'folder', size: 24 })),
        h('h2', { className: 'epubx-setup-title', id: 'epubx-setup-title' }, t('setup.title')),
        h('p', { className: 'epubx-setup-desc' }, t('setup.desc')),
        h('div', { className: 'epubx-setup-field' },
          h('label', { className: 'epubx-label', htmlFor: 'epubx-setup-path' }, t('setup.pathLabel')),
          h('div', { className: 'epubx-field-row' },
            h('input', {
              id: 'epubx-setup-path',
              className: 'epubx-input epubx-input-grow',
              type: 'text',
              value: rootDraft,
              placeholder: t('setup.placeholder'),
              spellCheck: false,
              autoComplete: 'off',
              disabled: savingRoot,
              onChange: (event) => changeRootDraft(event.target.value),
              onKeyDown: (event) => {
                if (event.key === 'Enter' && !savingRoot) {
                  event.preventDefault()
                  saveRoot()
                }
              },
            }),
            h('button', { type: 'button', className: 'epubx-btn', onClick: chooseRoot, disabled: savingRoot },
              h(Icon, { name: 'folder', size: 15 }), t('common.chooseFolder')),
            h('button', {
              type: 'button', className: 'epubx-btn epubx-btn-primary', onClick: saveRoot,
              disabled: savingRoot || !rootDraft.trim(),
            }, savingRoot ? t('setup.saving') : t('setup.save')))),
        savingRoot ? h(ProgressBar, { label: t('progress.settings') }) : null,
        settingsError ? h('p', { className: 'epubx-inline-error', role: 'alert' }, errorText(t, settingsError)) : null,
        h('p', { className: 'epubx-setup-hint' }, t('setup.hint'))))
  }

  function renderSettingsPanel() {
    return h('section', { className: 'epubx-settings', 'aria-labelledby': 'epubx-settings-title' },
      h('h2', { className: 'epubx-settings-title', id: 'epubx-settings-title' }, t('settings.title')),
      h('p', { className: 'epubx-settings-desc' }, t('setup.desc')),
      h('label', { className: 'epubx-label', htmlFor: 'epubx-settings-path' }, t('setup.pathLabel')),
      h('div', { className: 'epubx-field-row' },
        h('input', {
          id: 'epubx-settings-path',
          className: 'epubx-input epubx-input-grow',
          type: 'text',
          value: rootDraft,
          placeholder: t('setup.placeholder'),
          spellCheck: false,
          autoComplete: 'off',
          disabled: savingRoot,
          onChange: (event) => changeRootDraft(event.target.value),
          onKeyDown: (event) => {
            if (event.key === 'Enter' && !savingRoot) {
              event.preventDefault()
              saveRoot()
            }
          },
        }),
        h('button', { type: 'button', className: 'epubx-btn', onClick: chooseRoot, disabled: savingRoot },
          h(Icon, { name: 'folder', size: 15 }), t('common.chooseFolder')),
        h('button', {
          type: 'button', className: 'epubx-btn epubx-btn-primary', onClick: saveRoot,
          disabled: savingRoot || !rootDraft.trim(),
        }, savingRoot ? t('settings.saving') : t('settings.save')),
        h('button', { type: 'button', className: 'epubx-btn epubx-btn-ghost', onClick: toggleSettings, disabled: savingRoot },
          t('common.cancel'))),
      savingRoot ? h(ProgressBar, { label: t('progress.settings') }) : null,
      settingsError ? h('p', { className: 'epubx-inline-error', role: 'alert' }, errorText(t, settingsError)) : null,
      h('p', { className: 'epubx-setup-hint' }, t('setup.hint')))
  }

  function renderPlaceholder(iconName, title, description, key) {
    return h('div', { key, className: 'epubx-placeholder' },
      h('span', { className: 'epubx-placeholder-icon' }, h(Icon, { name: iconName, size: 17 })),
      h('p', { className: 'epubx-placeholder-title' }, title),
      h('p', { className: 'epubx-placeholder-desc' }, description))
  }

  function adoptBookGroups(raw) {
    const bookGroups = normalizeBookGroups(raw)
    setState((previous) => previous ? { ...previous, bookGroups } : previous)
    return bookGroups
  }

  /**
   * Save the whole display-only grouping state. Controls are disabled while
   * this is in flight, and a failure keeps the previous visible grouping so
   * the page never shows categories that were not persisted.
   */
  async function persistBookGroups(next) {
    if (groupSaving) return false
    setGroupSaving(true)
    setGroupError(null)
    try {
      const payload = await apiPost('book-groups-save', { groups: next.groups, viewMode: next.viewMode })
      adoptBookGroups(payload.bookGroups)
      return true
    } catch (error) {
      if (error && error.name === 'AbortError') return false
      setGroupError(error)
      return false
    } finally {
      setGroupSaving(false)
    }
  }

  function cancelGroupForm() {
    if (groupSaving) return
    setGroupForm(null)
    setGroupError(null)
  }

  function changeBookView(viewMode) {
    if (!state || groupSaving) return
    const current = normalizeBookGroups(state.bookGroups)
    if (current.viewMode === viewMode) return
    setGroupForm(null)
    setGroupError(null)
    persistBookGroups({ ...current, viewMode })
  }

  function startCreateGroup() {
    setGroupError(null)
    setGroupForm({ mode: 'create', name: '' })
  }

  function startRenameGroup(group) {
    setGroupError(null)
    setGroupForm({ mode: 'rename', groupId: group.id, name: group.name })
  }

  function requestDeleteGroup(group) {
    setGroupError(null)
    setCollapsedGroups((previous) => previous[group.id] ? { ...previous, [group.id]: false } : previous)
    setGroupForm({ mode: 'delete', groupId: group.id })
  }

  function changeGroupName(value) {
    setGroupError(null)
    setGroupForm((previous) => previous && previous.mode !== 'delete' ? { ...previous, name: value } : previous)
  }

  function toggleGroupShelf(shelfId) {
    setCollapsedGroups((previous) => ({ ...previous, [shelfId]: !previous[shelfId] }))
  }

  function validateGroupDraft(rawName, groups, exceptId = null) {
    const name = String(rawName || '').replace(/\s+/g, ' ').trim()
    if (!name) return { name, error: { code: 'GROUP_NAME_REQUIRED', message: '' } }
    if (Array.from(name).length > BOOK_GROUP_NAME_LIMIT) {
      return { name, error: { code: 'GROUP_NAME_TOO_LONG', message: '' } }
    }
    const key = name.toLocaleLowerCase()
    if (groups.some((group) => group.id !== exceptId && group.name.toLocaleLowerCase() === key)) {
      return { name, error: { code: 'GROUP_NAME_DUPLICATE', message: '' } }
    }
    return { name, error: null }
  }

  async function submitGroupForm(event) {
    if (event && typeof event.preventDefault === 'function') event.preventDefault()
    if (!state || !groupForm || groupForm.mode === 'delete' || groupSaving) return
    const current = normalizeBookGroups(state.bookGroups)
    const form = groupForm
    const draft = validateGroupDraft(form.name, current.groups, form.mode === 'rename' ? form.groupId : null)
    if (draft.error) {
      setGroupError(draft.error)
      return
    }
    let groups
    if (form.mode === 'create') {
      if (current.groups.length >= BOOK_GROUPS_LIMIT) {
        setGroupError({ code: 'BOOK_GROUPS_LIMIT', message: '' })
        return
      }
      groups = [...current.groups, { id: createBookGroupId(), name: draft.name, bookIds: [] }]
    } else if (form.mode === 'rename') {
      const target = current.groups.find((group) => group.id === form.groupId)
      if (!target) {
        setGroupForm(null)
        return
      }
      if (target.name === draft.name) {
        setGroupForm(null)
        return
      }
      groups = current.groups.map((group) => group.id === target.id ? { ...group, name: draft.name } : group)
    } else {
      return
    }
    if (await persistBookGroups({ ...current, groups })) setGroupForm(null)
  }

  async function confirmDeleteGroup() {
    if (!state || groupSaving || !groupForm || groupForm.mode !== 'delete') return
    const current = normalizeBookGroups(state.bookGroups)
    const removedId = groupForm.groupId
    const groups = current.groups.filter((group) => group.id !== removedId)
    if (groups.length === current.groups.length) {
      setGroupForm(null)
      return
    }
    if (!(await persistBookGroups({ ...current, groups }))) return
    setGroupForm(null)
    setCollapsedGroups((previous) => {
      if (!(removedId in previous)) return previous
      const next = { ...previous }
      delete next[removedId]
      return next
    })
  }

  function putSelectedBook(targetId) {
    const bookId = selectedBookId
    const target = typeof targetId === 'string' && targetId ? targetId : null
    if (!state || !bookId || groupSaving) return
    const current = normalizeBookGroups(state.bookGroups)
    if (target !== null && !current.groups.some((group) => group.id === target)) return
    if (bookGroupIdFor(current, bookId) === target) return
    const groups = current.groups.map((group) => {
      const withoutBook = group.bookIds.filter((id) => id !== bookId)
      return { ...group, bookIds: group.id === target ? [...withoutBook, bookId] : withoutBook }
    })
    return persistBookGroups({ ...current, groups })
  }

  function moveSelectedBook(event) {
    const target = event && event.target && typeof event.target.value === 'string' ? event.target.value : ''
    return putSelectedBook(target || null)
  }

  function renderGroupNameForm() {
    if (!groupForm || groupForm.mode === 'delete') return null
    const creating = groupForm.mode === 'create'
    return h('form', {
      key: creating ? 'create-group-form' : `rename-group-form-${groupForm.groupId}`,
      className: `epubx-group-form ${creating ? 'epubx-group-create' : 'epubx-group-rename'}`,
      onSubmit: submitGroupForm,
      noValidate: true,
    },
    h('input', {
      className: 'epubx-input epubx-group-name-input',
      type: 'text',
      value: groupForm.name || '',
      maxLength: BOOK_GROUP_NAME_LIMIT,
      placeholder: t('groups.namePlaceholder'),
      'aria-label': creating ? t('groups.createAria') : t('groups.renameAria'),
      disabled: groupSaving,
      autoFocus: true,
      autoComplete: 'off',
      onChange: (event) => changeGroupName(event.target.value),
      onKeyDown: (event) => {
        if (event.key === 'Escape' && !groupSaving) {
          event.preventDefault()
          cancelGroupForm()
        }
      },
    }),
    h('button', {
      type: 'submit', className: 'epubx-btn epubx-btn-primary epubx-btn-sm',
      disabled: groupSaving || !String(groupForm.name || '').trim(),
    }, groupSaving ? t('groups.saving') : creating ? t('groups.create') : t('groups.save')),
    h('button', {
      type: 'button', className: 'epubx-btn epubx-btn-sm epubx-btn-ghost',
      disabled: groupSaving, onClick: cancelGroupForm,
    }, t('common.cancel')),
    groupError ? h('p', { key: 'form-error', className: 'epubx-group-form-error', role: 'alert' }, textError(groupError)) : null)
  }

  function renderGroupShelf(shelf, ungrouped) {
    const collapsed = Boolean(collapsedGroups[shelf.id])
    const name = ungrouped ? t('groups.ungrouped') : shelf.name
    const count = shelf.books.length
    const containsSelected = Boolean(selectedBookId && shelf.books.some((book) => book.id === selectedBookId))
    const renaming = Boolean(groupForm && groupForm.mode === 'rename' && groupForm.groupId === shelf.id)
    const deleting = Boolean(groupForm && groupForm.mode === 'delete' && groupForm.groupId === shelf.id)
    const putTitle = selectedBook
      ? (ungrouped
        ? t('groups.moveOutTitle', { title: selectedBook.title })
        : t('groups.putHereTitle', { title: selectedBook.title, name }))
      : ''
    const putButton = selectedBook && !containsSelected && !deleting
      ? h('button', {
        type: 'button',
        className: `epubx-btn epubx-btn-sm epubx-group-put${ungrouped ? '' : ' epubx-btn-primary'}`,
        disabled: groupSaving,
        title: putTitle,
        'aria-label': putTitle,
        onClick: () => { putSelectedBook(ungrouped ? null : shelf.id) },
      }, ungrouped ? null : h(Icon, { name: 'plus', size: 12 }), t(ungrouped ? 'groups.moveOut' : 'groups.putHere'))
      : null
    const parts = []
    if (renaming) {
      parts.push(renderGroupNameForm())
    } else {
      parts.push(h('div', { key: 'head', className: 'epubx-group-head' },
        h('button', {
          type: 'button', className: 'epubx-group-toggle',
          'aria-expanded': collapsed ? 'false' : 'true',
          title: collapsed ? t('groups.expand') : t('groups.collapse'),
          onClick: () => toggleGroupShelf(shelf.id),
        },
        h(Icon, { name: collapsed ? 'chevronRight' : 'chevronDown', size: 13 }),
        h(Icon, { name: 'folder', size: 15 }),
        h('span', { className: 'epubx-group-name', title: name }, name),
        h('span', { className: 'epubx-group-count' }, formatNumber(count))),
        putButton,
        containsSelected ? h('span', { key: 'current', className: 'epubx-group-current', title: selectedBook ? selectedBook.title : '' }, t('groups.current')) : null,
        !ungrouped ? h('div', { key: 'actions', className: 'epubx-group-actions' },
          h('button', {
            type: 'button', className: 'epubx-icon-btn', disabled: groupSaving,
            title: t('groups.rename'), 'aria-label': t('groups.renameNamed', { name }),
            onClick: () => startRenameGroup(shelf),
          }, h(Icon, { name: 'pencil', size: 13 })),
          h('button', {
            type: 'button', className: 'epubx-icon-btn epubx-icon-btn-danger', disabled: groupSaving,
            title: t('groups.delete'), 'aria-label': t('groups.deleteNamed', { name }),
            onClick: () => requestDeleteGroup(shelf),
          }, h(Icon, { name: 'trash', size: 13 }))) : null))
    }
    if (deleting) {
      parts.push(h('div', {
        key: 'delete-confirm', className: 'epubx-group-confirm', role: 'alertdialog', 'aria-label': t('groups.deleteTitle'),
        onKeyDown: (event) => {
          if (event.key === 'Escape' && !groupSaving) {
            event.preventDefault()
            cancelGroupForm()
          }
        },
      },
        h('p', null, t('groups.deleteConfirm', { name })),
        groupError ? h('p', { key: 'confirm-error', className: 'epubx-group-confirm-error', role: 'alert' }, textError(groupError)) : null,
        h('div', { className: 'epubx-group-confirm-actions' },
          h('button', {
            type: 'button', className: 'epubx-btn epubx-btn-sm epubx-btn-danger',
            disabled: groupSaving, onClick: confirmDeleteGroup,
          }, t('groups.delete')),
          h('button', {
            type: 'button', className: 'epubx-btn epubx-btn-sm epubx-btn-ghost',
            disabled: groupSaving, autoFocus: true, onClick: cancelGroupForm,
          }, t('common.cancel')))))
    }
    if (!collapsed) {
      if (shelf.books.length === 0) {
        parts.push(h('p', { key: 'empty', className: 'epubx-group-empty' },
          ungrouped ? t('groups.emptyUngrouped') : t('groups.emptyGroup')))
      } else {
        parts.push(h('ul', { key: 'books', className: 'epubx-group-books' }, shelf.books.map((book) => {
          const active = book.id === selectedBookId
          const authors = Array.isArray(book.authors) ? book.authors.filter(Boolean).join(' / ') : ''
          return h('li', { key: book.id },
            h('button', {
              type: 'button',
              'data-book-id': book.id,
              className: `epubx-group-book${active ? ' is-selected' : ''}`,
              'aria-current': active ? 'true' : undefined,
              title: authors ? `${book.title} — ${authors}` : book.title,
              onClick: () => { if (!groupSaving) selectBook(book.id) },
            },
            h('span', { className: 'epubx-group-book-mark', 'aria-hidden': true },
              active ? h(Icon, { name: 'check', size: 13 }) : null),
            h('span', { className: 'epubx-group-book-text' },
              h('span', { className: 'epubx-group-book-title' }, book.title),
              authors ? h('span', { className: 'epubx-group-book-authors' }, authors) : null)))
        })))
      }
    }
    return h('section', {
      key: `shelf-${shelf.id}`,
      'data-group-id': shelf.id,
      className: `epubx-group-shelf${ungrouped ? ' epubx-group-shelf-ungrouped' : ''}`,
      'aria-label': t('groups.shelfAria', { name, count: formatNumber(count) }),
    }, parts)
  }

  function renderBookGroupPicker(bookGroups, shelves) {
    const parts = []
    if (groupForm && groupForm.mode === 'create') {
      parts.push(h('div', { key: 'create', className: 'epubx-group-toolbar' }, renderGroupNameForm()))
    } else {
      parts.push(h('div', { key: 'toolbar', className: 'epubx-group-toolbar' },
        h('button', {
          type: 'button', className: 'epubx-btn epubx-btn-sm', disabled: groupSaving || bookGroups.groups.length >= BOOK_GROUPS_LIMIT,
          onClick: startCreateGroup,
        }, h(Icon, { name: 'plus', size: 13 }), t('groups.new'))))
    }
    if (selectedBook && bookGroups.groups.length > 0) {
      parts.push(h('div', { key: 'assign', className: 'epubx-book-assign' },
        h('label', { className: 'epubx-assign-label', htmlFor: 'epubx-book-group-select' }, t('groups.assignLabel')),
        h('select', {
          id: 'epubx-book-group-select', className: 'epubx-select epubx-group-assign-select',
          value: bookGroupIdFor(bookGroups, selectedBook.id) || '',
          disabled: groupSaving,
          onChange: moveSelectedBook,
        },
        h('option', { value: '' }, t('groups.ungrouped')),
        bookGroups.groups.map((group) => h('option', { key: group.id, value: group.id }, group.name)))))
    }
    if (bookGroups.groups.length === 0) {
      parts.push(h('p', { key: 'no-groups', className: 'epubx-group-intro' }, t('groups.empty')))
    }
    const shelfNodes = shelves.shelves.map((shelf) => renderGroupShelf(shelf, false))
    // Keep the Ungrouped shelf visible even when empty: it is also the
    // explicit “Move back to Ungrouped” destination for the selected book.
    shelfNodes.push(renderGroupShelf(shelves.ungrouped, true))
    parts.push(h('div', { key: 'shelves', className: 'epubx-group-shelves' }, shelfNodes))
    parts.push(h('p', { key: 'display-note', className: 'epubx-note epubx-groups-note' }, t('groups.displayNote')))
    return h('div', { key: 'group-picker', className: 'epubx-group-picker' }, parts)
  }

  function renderBooksSection() {
    const children = []
    const bookGroups = normalizeBookGroups(state ? state.bookGroups : null)
    const groupedView = bookGroups.viewMode === 'grouped'
    children.push(h('div', { key: 'heading', className: 'epubx-book-picker-head' },
      h('label', { className: 'epubx-label', htmlFor: groupedView ? undefined : 'epubx-book-select' }, t('books.selectLabel')),
      books.length > 0 ? h('div', { className: 'epubx-view-switch', role: 'group', 'aria-label': t('groups.viewAria') },
        h('button', {
          type: 'button', className: `epubx-view-btn${!groupedView ? ' is-active' : ''}`,
          'aria-pressed': !groupedView ? 'true' : 'false', disabled: groupSaving,
          onClick: () => changeBookView('flat'),
        }, t('groups.viewFlat')),
        h('button', {
          type: 'button', className: `epubx-view-btn${groupedView ? ' is-active' : ''}`,
          'aria-pressed': groupedView ? 'true' : 'false', disabled: groupSaving,
          onClick: () => changeBookView('grouped'),
        }, t('groups.viewGrouped'))) : null))
    if (groupError && !groupForm) {
      children.push(h('p', { key: 'group-error', className: 'epubx-inline-error', role: 'alert' }, textError(groupError)))
    }
    if (books.length > 0) {
      if (groupedView) {
        children.push(renderBookGroupPicker(bookGroups, bookGroupShelves(books, bookGroups)))
      } else {
        children.push(h('select', {
          key: 'select',
          id: 'epubx-book-select',
          className: 'epubx-select',
          value: selectedBookId || '',
          disabled: importing,
          onChange: (event) => { if (event.target.value) selectBook(event.target.value) },
        }, books.map((book) => h('option', { key: book.id, value: book.id },
          book.authors && book.authors.length > 0 ? `${book.title} — ${book.authors.join('、')}` : book.title))))
      }
    }
    if (books.length === 0) {
      children.push(renderPlaceholder('book', t('books.emptyTitle'), t('books.emptyDesc'), 'empty'))
    } else if (selectedBook) {
      const ready = selectedBook.indexStatus === 'ready'
      const bookChildren = [
        h('h2', { key: 'title', className: 'epubx-book-title' }, selectedBook.title),
        h('p', { key: 'authors', className: 'epubx-book-authors' },
          selectedBook.authors && selectedBook.authors.length > 0 ? selectedBook.authors.join(' / ') : t('books.unknownAuthor')),
        h('div', { key: 'meta', className: 'epubx-book-meta' },
          h('span', null, t('books.stats', {
            chapters: formatNumber(selectedBook.chapterCount),
            chars: formatNumber(selectedBook.charCount),
          })),
          selectedBook.language ? h('span', null, selectedBook.language) : null),
        h('div', { key: 'actions', className: 'epubx-book-actions' },
          ready
            ? h('span', { className: 'epubx-status' },
              h('span', { className: 'epubx-dot', 'aria-hidden': true }),
              selectedBook.indexBuiltAt
                ? t('books.indexReadyAt', { time: formatDateTime(selectedBook.indexBuiltAt) })
                : t('books.indexReady'))
            : h('span', { className: 'epubx-status epubx-status-warn', role: 'status' },
              h('span', { className: 'epubx-dot epubx-dot-warn', 'aria-hidden': true }),
              t('books.indexMissing')),
          h('button', {
            type: 'button', className: 'epubx-btn epubx-btn-sm', onClick: rebuildIndex,
            disabled: rebuilding || bookLoading || importing,
          }, h(Icon, { name: 'refresh', size: 13 }), rebuilding ? t('books.rebuilding') : t('books.rebuild'))),
      ]
      if (!ready) bookChildren.push(h('p', { key: 'missing-hint', className: 'epubx-note' }, t('books.indexMissingHint')))
      if (rebuilding || bookLoading) {
        bookChildren.push(h('div', { key: 'progress' }, h(ProgressBar, { label: rebuilding ? t('progress.rebuild') : t('progress.book') })))
      }
      if (bookError) {
        bookChildren.push(h('div', { key: 'book-error', className: 'epubx-inline-error', role: 'alert' },
          h('span', null, textError(bookError)),
          h('button', {
            type: 'button', className: 'epubx-btn epubx-btn-sm', onClick: () => { if (selectedBookId) selectBook(selectedBookId) },
          }, t('boot.retry'))))
      }
      bookChildren.push(h('p', { key: 'note', className: 'epubx-note' }, t('books.folderNote')))
      children.push(h('div', { key: 'card', className: 'epubx-book-card' }, bookChildren))
    } else if (bookLoading) {
      children.push(h('div', { key: 'loading', className: 'epubx-inline-loading', role: 'status' },
        h(ProgressBar, { label: t('progress.book') }), h('span', null, t('reader.loadingBook'))))
    }
    return h('section', {
      className: 'epubx-book-section', 'aria-label': t('books.label'),
      'aria-busy': groupSaving ? 'true' : undefined,
    }, children)
  }

  function renderTabs() {
    return h('div', { className: 'epubx-tabs', role: 'tablist', 'aria-label': t('tabs.ariaLabel') },
      h('button', {
        type: 'button', role: 'tab', id: 'epubx-tab-search', className: 'epubx-tab',
        'aria-selected': activeTab === 'search' ? 'true' : 'false',
        'aria-controls': 'epubx-panel-search',
        onClick: () => setActiveTab('search'),
      }, t('tab.search')),
      h('button', {
        type: 'button', role: 'tab', id: 'epubx-tab-profiles', className: 'epubx-tab',
        'aria-selected': activeTab === 'profiles' ? 'true' : 'false',
        'aria-controls': 'epubx-panel-profiles',
        onClick: () => setActiveTab('profiles'),
      }, t('tab.profiles'), h('span', { className: 'epubx-tab-count' }, String(profiles.length))),
      h('button', {
        type: 'button', role: 'tab', id: 'epubx-tab-locate', className: 'epubx-tab',
        'aria-selected': activeTab === 'locate' ? 'true' : 'false',
        'aria-controls': 'epubx-panel-locate',
        onClick: () => setActiveTab('locate'),
      }, t('tab.locate')))
  }

  /**
   * Background analysis strip. The job shown on the current character's hit
   * card is omitted while that card is on screen; everything else that is
   * running or that finished/failed (any book) gets a compact row with its
   * own actions.
   */
  function renderAnalysisQueue() {
    if (!selectedBookId) return null
    // The hit card is rendered only inside the visible search results. On
    // other tabs (or before results exist) the queue carries the state too.
    const searchOnScreen = activeTab === 'search' && !searching && Boolean(results)
      && Array.isArray(results.hits) && results.hits.length > 0
    const currentJobId = searchOnScreen && analysisForQuery && analysisForQuery.job ? analysisForQuery.job.id : null
    const entries = []
    let runningCount = 0
    for (const job of analysisJobs) {
      if (!job || typeof job !== 'object' || typeof job.id !== 'string') continue
      if (job.status === 'running') {
        if (job.id === currentJobId) continue
        runningCount += 1
        const otherBook = job.bookId !== selectedBookId
        entries.push(h('div', { key: job.id, className: 'epubx-analysis-queue-item', role: 'status' },
          h('div', { className: 'epubx-analysis-queue-line' },
            h(Icon, { name: 'sparkle', size: 13 }),
            h('span', { className: 'epubx-analysis-queue-text' },
              otherBook && job.bookTitle
                ? t('ai.backgroundRunningBook', { book: job.bookTitle, query: job.query })
                : t('ai.backgroundRunning', { query: job.query }))),
          h('div', { className: 'epubx-analysis-queue-progress' }, h(ProgressBar, { label: t('progress.analyze') }))))
        continue
      }
      if (job.id === currentJobId || dismissedAnalysisJobs[job.id]) continue
      // Older finished attempts for a character stay in the job list (and in
      // /analysis-status) for history; only the latest attempt is a notice.
      const latestForCharacter = latestAnalysisJob(analysisJobs, job.bookId, job.query, profiles)
      if (!latestForCharacter || latestForCharacter.id !== job.id) continue
      const otherBook = job.bookId !== selectedBookId
      if (job.status === 'done') {
        entries.push(h('div', { key: job.id, className: 'epubx-analysis-queue-item epubx-analysis-queue-done', role: 'status' },
          h('div', { className: 'epubx-analysis-queue-line' },
            h(Icon, { name: 'check', size: 13 }),
            h('span', { className: 'epubx-analysis-queue-text' },
              otherBook && job.bookTitle
                ? t('ai.backgroundDoneBook', { book: job.bookTitle, query: job.query })
                : t('ai.backgroundDone', { query: job.query }))),
          h('div', { className: 'epubx-analysis-queue-actions' },
            job.profile && job.profile.id
              ? h('button', { type: 'button', className: 'epubx-btn epubx-btn-sm', onClick: () => openAnalysisProfile(job) }, t('ai.viewProfile'))
              : null,
            h('button', {
              type: 'button', className: 'epubx-btn epubx-btn-sm epubx-btn-ghost',
              onClick: () => dismissAnalysisJob(job.id),
              'aria-label': t('ai.backgroundDismiss'), title: t('ai.backgroundDismiss'),
            }, h(Icon, { name: 'close', size: 12 }), t('ai.backgroundDismiss')))))
      } else if (job.status === 'error') {
        entries.push(h('div', { key: job.id, className: 'epubx-analysis-queue-item epubx-analysis-queue-error', role: 'alert' },
          h('div', { className: 'epubx-analysis-queue-line' },
            h(Icon, { name: 'warn', size: 13 }),
            h('span', { className: 'epubx-analysis-queue-text' },
              otherBook && job.bookTitle
                ? t('ai.backgroundFailedBook', { book: job.bookTitle, query: job.query, message: errorText(t, job.error) })
                : t('ai.backgroundFailed', { query: job.query, message: errorText(t, job.error) }))),
          h('div', { className: 'epubx-analysis-queue-actions' },
            h('button', {
              type: 'button', className: 'epubx-btn epubx-btn-sm epubx-btn-ghost',
              onClick: () => dismissAnalysisJob(job.id),
              'aria-label': t('ai.backgroundDismiss'), title: t('ai.backgroundDismiss'),
            }, h(Icon, { name: 'close', size: 12 }), t('ai.backgroundDismiss')))))
      }
    }
    if (entries.length === 0) return null
    return h('section', { className: 'epubx-analysis-queue', 'aria-label': t('ai.backgroundTitle'), 'data-running': runningCount > 0 ? 'true' : 'false' },
      h('div', { className: 'epubx-analysis-queue-head' },
        h('span', { className: 'epubx-analysis-queue-title' }, t('ai.backgroundTitle')),
        runningCount > 0 ? h('span', { className: 'epubx-analysis-queue-count' }, String(runningCount)) : null),
      entries)
  }

  function renderSearchPanel() {
    const parts = []
    parts.push(h('form', { key: 'form', className: 'epubx-search-form', role: 'search', onSubmit: handleSearchSubmit },
      h('div', { className: 'epubx-search-box' },
        h('span', { className: 'epubx-search-icon' }, h(Icon, { name: 'search', size: 15 })),
        h('input', {
          id: 'epubx-query', className: 'epubx-input', type: 'search', value: query,
          placeholder: t('search.placeholder'), 'aria-label': t('search.label'),
          autoComplete: 'off', spellCheck: false, enterKeyHint: 'search',
          disabled: searching || importing || !selectedBookId,
          onChange: (event) => setQuery(event.target.value),
        })),
      h('button', {
        type: 'submit', className: 'epubx-btn epubx-btn-primary epubx-search-submit',
        disabled: searching || !query.trim() || !selectedBookId,
      }, t('search.button'))))
    parts.push(h('p', { key: 'local-note', className: 'epubx-local-note' },
      h(Icon, { name: 'lock', size: 12 }), h('span', null, t('search.localOnly'))))

    if (searching) {
      parts.push(h('div', { key: 'searching', className: 'epubx-inline-loading', role: 'status' },
        h(ProgressBar, { label: t('progress.search') }), h('span', null, t('search.searching'))))
    }
    if (searchError) {
      const indexIssue = searchError.code && String(searchError.code).startsWith('INDEX_')
      parts.push(h('div', { key: 'search-error', className: 'epubx-inline-error', role: 'alert' },
        h('span', null, errorText(t, searchError)),
        indexIssue ? h('button', {
          type: 'button', className: 'epubx-btn epubx-btn-sm', onClick: rebuildIndex, disabled: rebuilding || bookLoading,
        }, rebuilding ? t('books.rebuilding') : t('books.rebuild')) : null))
    }
    if (!searching && !searchError && !results) {
      parts.push(renderPlaceholder('people', t('search.hintTitle'), t('search.hintDesc'), 'search-hint'))
    }
    if (!searching && results) {
      if (results.total === 0) {
        parts.push(renderPlaceholder('search', t('search.noHitsTitle', { query: results.query }), t('search.noHitsDesc'), 'no-hits'))
      } else {
        parts.push(h('p', { key: 'summary', className: 'epubx-search-summary' },
          results.truncated
            ? t('search.summaryWithLimit', { query: results.query, total: formatNumber(results.total), limit: results.limit })
            : t('search.summaryAll', { query: results.query, total: formatNumber(results.total) })))
        if (Array.isArray(results.matchedProfiles) && results.matchedProfiles.length > 0) {
          const names = results.matchedProfiles.map((profile) => profile.name).join('、')
          parts.push(h('p', { key: 'matched', className: 'epubx-search-expanded' },
            results.matchedProfiles.length === 1
              ? t('search.matchedOne', { name: names })
              : t('search.matchedMany', { count: results.matchedProfiles.length, names })))
        }
        parts.push(h('ol', { key: 'hits', className: 'epubx-hits' },
          results.hits.map((hit) => h(HitCard, {
            key: hit.id,
            hit,
            active: currentHitId === hit.id,
            showAliasTerm: normalizeKey(hit.term) !== normalizeKey(results.query),
            matchedProfile: hit.first ? analyzedProfile : null,
            analysis: hit.first ? analysisForQuery : null,
            onOpen: openHit,
            onAnalyze: runAnalysis,
            onViewProfile: viewProfile,
            t,
          }))))
      }
    }
    return parts
  }

  function renderProfilesPanel() {
    const parts = []
    const profileBookTitle = selectedBook && typeof selectedBook.title === 'string' ? selectedBook.title : ''
    const hasProfileFilter = normalizeKey(profileQuery).length > 0
    const visibleProfiles = hasProfileFilter
      ? profiles.filter((profile) => profileMatchesArchive(profile, profileQuery))
      : profiles
    // The archive is grouped by book title: this heading names the one book
    // whose profiles are listed, filtered and counted below.
    if (profileBookTitle) {
      parts.push(h('section', {
        key: 'book-group', className: 'epubx-profile-book',
        'aria-label': t('profiles.bookGroupAria', { title: profileBookTitle }),
      },
        h('span', { className: 'epubx-profile-book-icon', 'aria-hidden': true }, h(Icon, { name: 'book', size: 16 })),
        h('div', { className: 'epubx-profile-book-main' },
          h('div', { className: 'epubx-profile-book-head' },
            h('span', { className: 'epubx-profile-book-label' }, t('profiles.bookGroupLabel')),
            h('span', { className: 'epubx-profile-book-count' }, t('profiles.bookCount', { count: profiles.length }))),
          h('h2', { className: 'epubx-profile-book-title', title: profileBookTitle }, '《' + profileBookTitle + '》'))))
    }
    parts.push(h('p', { key: 'desc', className: 'epubx-search-summary' }, t('profiles.description')))
    parts.push(h('form', { key: 'form', className: 'epubx-search-form', role: 'search', onSubmit: handleProfileSubmit },
      h('div', { className: 'epubx-search-box' },
        h('span', { className: 'epubx-search-icon' }, h(Icon, { name: 'search', size: 15 })),
        h('input', {
          id: 'epubx-profile-query', className: 'epubx-input', type: 'search', value: profileQuery,
          placeholder: t('profiles.searchPlaceholder'), 'aria-label': t('profiles.searchLabel'),
          autoComplete: 'off', spellCheck: false, enterKeyHint: 'search',
          disabled: profilesLoading || importing || !selectedBookId,
          onChange: (event) => setProfileQuery(event.target.value),
        })),
      h('button', {
        type: 'submit', className: 'epubx-btn epubx-btn-primary epubx-search-submit',
        disabled: importing || !profileQuery.trim() || !selectedBookId,
      }, t('profiles.searchButton'))))

    if (profilesLoading) {
      parts.push(h('div', { key: 'loading', className: 'epubx-inline-loading', role: 'status' },
        h(ProgressBar, { label: t('progress.profiles') }), h('span', null, t('profiles.loading'))))
    }
    if (profilesError) {
      parts.push(h('div', { key: 'error', className: 'epubx-inline-error', role: 'alert' },
        h('span', null, errorText(t, profilesError)),
        h('button', { type: 'button', className: 'epubx-btn epubx-btn-sm', onClick: refreshProfiles }, t('boot.retry'))))
    }
    if (profilesWarnings.length > 0) {
      parts.push(h('p', { key: 'warnings', className: 'epubx-note' }, t('profiles.warnings', { count: profilesWarnings.length })))
    }
    if (!profilesLoading && !profilesError && profiles.length === 0) {
      parts.push(renderPlaceholder('people',
        profileBookTitle ? t('profiles.emptyTitleForBook', { title: profileBookTitle }) : t('profiles.emptyTitle'),
        profileBookTitle ? t('profiles.emptyDescForBook', { title: profileBookTitle }) : t('profiles.emptyDesc'),
        'profiles-empty'))
    }
    if (profiles.length > 0 && hasProfileFilter) {
      if (visibleProfiles.length > 0) {
        parts.push(h('p', { key: 'filter-summary', className: 'epubx-search-summary' },
          t('profiles.filterSummary', { query: profileQuery.trim(), count: visibleProfiles.length, total: profiles.length })))
      } else {
        parts.push(renderPlaceholder('people',
          t('profiles.noMatchesTitle', { query: profileQuery.trim() }),
          t('profiles.noMatchesDesc'), 'profiles-no-matches'))
      }
    }
    if (visibleProfiles.length > 0) {
      parts.push(h('div', { key: 'profiles', className: 'epubx-profiles' },
        visibleProfiles.map((profile) => h(ProfileCard, {
          key: profile.id,
          profile,
          expanded: Boolean(expandedProfiles[profile.id]),
          onToggle: toggleProfile,
          onSearch: searchBookFromProfiles,
          onFilter: filterProfilesByTerm,
          t,
        }))))
    }
    return parts
  }

  function renderLocatePanel() {
    const parts = []
    parts.push(h('p', { key: 'desc', className: 'epubx-search-summary' }, t('locate.description')))
    parts.push(h('form', { key: 'form', className: 'epubx-locate-form', role: 'search', onSubmit: handleLocateSubmit },
      h('label', { className: 'epubx-visually-hidden', htmlFor: 'epubx-locate-input' }, t('locate.inputLabel')),
      h('textarea', {
        id: 'epubx-locate-input', className: 'epubx-locate-input', rows: 4, value: locateQuery,
        placeholder: t('locate.placeholder'), 'aria-label': t('locate.inputLabel'),
        spellCheck: false, autoComplete: 'off',
        disabled: locateSearching || importing || !selectedBookId,
        onChange: (event) => { setLocateQuery(event.target.value); if (locateError) setLocateError(null) },
        onKeyDown: (event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && !locateSearching && locateQuery.trim() && selectedBookId) {
            event.preventDefault()
            runLocate(locateQuery)
          }
        },
      }),
      h('div', { className: 'epubx-locate-actions' },
        h('span', { className: 'epubx-local-note' },
          h(Icon, { name: 'lock', size: 12 }), h('span', null, t('search.localOnly'))),
        h('button', {
          type: 'submit', className: 'epubx-btn epubx-btn-primary epubx-locate-submit',
          disabled: locateSearching || !locateQuery.trim() || !selectedBookId || importing,
        }, t('locate.button')))))

    if (locateSearching) {
      parts.push(h('div', { key: 'locate-searching', className: 'epubx-inline-loading', role: 'status' },
        h(ProgressBar, { label: t('progress.search') }), h('span', null, t('locate.searching'))))
    }
    if (locateError) {
      const indexIssue = locateError.code && String(locateError.code).startsWith('INDEX_')
      parts.push(h('div', { key: 'locate-error', className: 'epubx-inline-error', role: 'alert' },
        h('span', null, errorText(t, locateError)),
        indexIssue ? h('button', {
          type: 'button', className: 'epubx-btn epubx-btn-sm', onClick: rebuildIndex, disabled: rebuilding || bookLoading,
        }, rebuilding ? t('books.rebuilding') : t('books.rebuild')) : null))
    }
    if (!locateSearching && !locateError && !locateResults) {
      parts.push(renderPlaceholder('search', t('locate.hintTitle'), t('locate.hintDesc'), 'locate-hint'))
    }
    if (!locateSearching && locateResults) {
      if (locateResults.total === 0 || !Array.isArray(locateResults.hits) || locateResults.hits.length === 0) {
        parts.push(renderPlaceholder('search', t('locate.noHitsTitle'), t('locate.noHitsDesc'), 'locate-no-hits'))
      } else {
        const fullQuery = String(locateResults.query || '')
        const shortQuery = fullQuery.length > 44 ? `${fullQuery.slice(0, 44)}…` : fullQuery
        const shown = locateResults.hits.length
        let summary
        if (locateResults.approximate) {
          const coverage = Math.max(...locateResults.hits.map((item) => Number(item.coverage) || 0))
          summary = t('locate.summaryApprox', { total: formatNumber(locateResults.total), coverage })
        } else if (locateResults.mode === 'passage') {
          summary = t('locate.summaryPassage', { total: formatNumber(locateResults.total), shown })
        } else {
          summary = t('locate.summaryKeyword', { query: shortQuery, total: formatNumber(locateResults.total), shown })
        }
        parts.push(h('p', { key: 'locate-summary', className: 'epubx-search-summary' }, summary))
        parts.push(h('ol', { key: 'locate-hits', className: 'epubx-hits' },
          locateResults.hits.map((hit) => h(LocateHitCard, {
            key: hit.id,
            hit,
            active: currentHitId === hit.id,
            onOpen: openHit,
            t,
          }))))
      }
    }
    return parts
  }

  function renderReadingContextCard() {
    if (!state) return null
    const reading = normalizeReadingContext(state.readingContext)
    const activeBook = reading.activeBook
    const selectedIsActive = Boolean(activeBook && selectedBookId === activeBook.id)
    const chapterCount = activeBook ? activeBook.chapterCount : 0
    const children = []
    children.push(h('div', { key: 'head', className: 'epubx-context-head' },
      h('span', { className: 'epubx-context-title' }, h(Icon, { name: 'book', size: 13 }), t('context.title')),
      activeBook
        ? h('span', { className: 'epubx-context-badge' + (reading.progressChapter ? ' epubx-context-badge-limited' : '') },
          reading.progressChapter
            ? (reading.progressChapterLabel
              ? t('context.limitedBadgeLabel', { label: reading.progressChapterLabel })
              : t('context.limitedBadge', { chapter: reading.progressChapter }))
            : t('context.fullBadge'))
        : h('span', { className: 'epubx-context-badge epubx-context-badge-warn' }, t('context.unsetBadge'))))
    if (!activeBook) {
      children.push(h('p', { key: 'unset', className: 'epubx-context-desc' }, t('context.unsetDesc')))
    } else {
      children.push(h('p', { key: 'book', className: 'epubx-context-book', title: activeBook.title }, '《' + activeBook.title + '》'))
      children.push(h('p', { key: 'progress', className: 'epubx-context-desc' }, reading.progressChapter
        ? (reading.progressChapterLabel
          ? t('context.progressLimitedLabel', { label: reading.progressChapterLabel, chapter: reading.progressChapter, total: chapterCount })
          : t('context.progressLimited', { chapter: reading.progressChapter, total: chapterCount }))
        : t('context.progressFull', { total: chapterCount })))
    }
    const actionChildren = []
    if (selectedBookId) {
      const alreadyRemembered = selectedIsActive && reading.explicit
      actionChildren.push(h('button', {
        key: 'set-book', type: 'button', className: 'epubx-btn epubx-btn-sm',
        onClick: rememberCurrentBook, disabled: alreadyRemembered,
        title: alreadyRemembered ? t('context.alreadyCurrentTitle') : t('context.setBookTitle'),
      }, h(Icon, { name: alreadyRemembered ? 'check' : 'book', size: 13 }),
      alreadyRemembered ? t('context.currentBookButton') : t('context.setBookButton')))
    }
    actionChildren.push(h('span', { key: 'profile-note', className: 'epubx-context-note' }, t('context.profilesAlways')))
    children.push(h('div', { key: 'actions', className: 'epubx-context-actions' }, actionChildren))
    if (activeBook) {
      children.push(h('form', { key: 'progress-form', className: 'epubx-context-progress-form', onSubmit: saveReadingProgress },
        h('label', { className: 'epubx-context-progress-label', htmlFor: 'epubx-progress-chapter' }, t('context.progressLabel')),
        h('input', {
          key: activeBook.id + ':' + (reading.progressChapter || 0),
          id: 'epubx-progress-chapter', name: 'chapter', className: 'epubx-input epubx-progress-input',
          type: 'number', min: 1, max: chapterCount || undefined, step: 1,
          defaultValue: reading.progressChapter || 1, 'aria-label': t('context.progressInputAria'),
          disabled: !chapterCount,
        }),
        h('span', { className: 'epubx-context-progress-total' }, t('context.ofChapters', { total: chapterCount })),
        h('button', { type: 'submit', className: 'epubx-btn epubx-btn-sm', disabled: !chapterCount }, t('context.saveProgress'))))
      children.push(h('span', { key: 'progress-hint', className: 'epubx-context-note epubx-progress-hint', style: { display: 'block' } }, t('context.progressHint')))
      if (reading.progressChapter) {
        children.push(h('div', { key: 'clear-wrap', className: 'epubx-context-clear' },
          h('button', { type: 'button', className: 'epubx-btn epubx-btn-sm epubx-btn-ghost', onClick: clearReadingProgress }, t('context.clearProgress'))))
      }
    }
    return h('section', { className: 'epubx-context-card', 'aria-label': t('context.ariaLabel') }, children)
  }

  function renderWorkspace() {
    return h('div', {
      className: 'epubx-workspace',
      ref: workspaceRef,
      style: { '--epubx-side-width': `${sideWidth}px` },
    },
      h('aside', { className: 'epubx-side', 'aria-label': t('books.label') },
        renderBooksSection(),
        books.length > 0 ? renderReadingContextCard() : null,
        books.length > 0 ? h(React.Fragment, null,
          renderTabs(),
          renderAnalysisQueue(),
          h('div', {
            className: 'epubx-tabpanel', id: 'epubx-panel-search', role: 'tabpanel',
            'aria-labelledby': 'epubx-tab-search', hidden: activeTab !== 'search',
          }, renderSearchPanel()),
          h('div', {
            className: 'epubx-tabpanel', id: 'epubx-panel-profiles', role: 'tabpanel',
            'aria-labelledby': 'epubx-tab-profiles', hidden: activeTab !== 'profiles',
          }, renderProfilesPanel()),
          h('div', {
            className: 'epubx-tabpanel', id: 'epubx-panel-locate', role: 'tabpanel',
            'aria-labelledby': 'epubx-tab-locate', hidden: activeTab !== 'locate',
          }, renderLocatePanel())) : null),
      h('div', {
        className: 'epubx-splitter', role: 'separator', tabIndex: 0,
        'aria-label': t('layout.resizeAria'), 'aria-orientation': 'vertical',
        'aria-valuemin': SIDE_WIDTH_MIN, 'aria-valuemax': SIDE_WIDTH_MAX, 'aria-valuenow': Math.round(sideWidth),
        title: t('layout.resizeTitle'),
        onPointerDown: startSideDrag, onPointerMove: moveSideDrag, onPointerUp: endSideDrag,
        onPointerCancel: endSideDrag, onLostPointerCapture: endSideDrag,
        onDoubleClick: () => setSideWidth(SIDE_WIDTH_DEFAULT),
        onKeyDown: handleSplitterKeyDown,
      }, h('span', { className: 'epubx-splitter-grip', 'aria-hidden': true })),
      h(ReaderPane, {
        book: selectedBook,
        chapters,
        reader,
        loading: bookLoading || readerLoading,
        error: readerError,
        bookError,
        highlight,
        markRef,
        onSelectChapter: selectChapter,
        onRetryChapter: () => { if (selectedBookId && readerError) loadChapter(selectedBookId, readerError.chapterIndex) },
        onRetryBook: () => { if (selectedBookId) selectBook(selectedBookId) },
        t,
      }))
  }

  function renderNotices() {
    const banners = []
    if (state && state.configured && !state.rootExists) {
      banners.push(h(NoticeBanner, {
        key: 'root-missing', notice: { kind: 'error', text: t('warning.rootUnavailable') }, t,
      }))
    }
    if (state && state.configured && state.rootExists && !state.rootWritable) {
      banners.push(h(NoticeBanner, {
        key: 'root-readonly', notice: { kind: 'warn', text: t('warning.rootReadonly') }, t,
      }))
    }
    if (state && state.warnings && state.warnings.length > 0) {
      banners.push(h(NoticeBanner, {
        key: 'unrecognized', notice: { kind: 'warn', text: t('warning.unrecognizedFolders', { count: state.warnings.length }) }, t,
      }))
    }
    if (notice) {
      banners.push(h(NoticeBanner, { key: 'notice', notice, onDismiss: () => setNotice(null), t }))
    }
    if (banners.length === 0) return null
    return h('div', { className: 'epubx-notices' }, banners)
  }

  let bodyNode = null
  if (!state && bootLoading) {
    bodyNode = h('div', { className: 'epubx-center-state' },
      h('div', { className: 'epubx-center-card', role: 'status' },
        h(ProgressBar, { label: t('progress.boot') }),
        h('p', { className: 'epubx-center-desc' }, t('boot.loading'))))
  } else if (!state && bootError) {
    bodyNode = h('div', { className: 'epubx-center-state' },
      h('div', { className: 'epubx-center-card', role: 'alert' },
        h('h2', { className: 'epubx-center-title' }, t('boot.errorTitle')),
        h('p', { className: 'epubx-center-desc' }, errorText(t, bootError)),
        h('button', { type: 'button', className: 'epubx-btn', onClick: () => setBootNonce((value) => value + 1) }, t('boot.retry'))))
  } else if (state && (!state.configured || !state.rootExists)) {
    bodyNode = renderSetupCard()
  } else if (state) {
    bodyNode = h(React.Fragment, null,
      settingsOpen ? renderSettingsPanel() : null,
      renderWorkspace())
  }

  const showHeaderActions = Boolean(state && state.configured && state.rootExists)
  const importLabel = importing ? t('header.importing') : t('header.import')

  return h(React.Fragment, null,
    h('style', { key: 'epubx-style' }, CLIENT_STYLES),
    h('div', { className: 'epubx-page' },
      h('header', { className: 'epubx-header' },
        h('div', { className: 'epubx-titleblock' },
          h('div', { className: 'epubx-title-row' },
            h('h1', { className: 'epubx-title' }, t('page.title')),
            h('span', { className: 'epubx-badge' }, t('page.badge'))),
          h('p', { className: 'epubx-subtitle' }, t('page.subtitle'))),
        showHeaderActions ? h('div', { className: 'epubx-header-actions' },
          h('span', { className: 'epubx-rootpill', title: state.libraryRoot },
            h(Icon, { name: 'folder', size: 14 }),
            h('span', { className: 'epubx-rootpill-text' }, state.libraryRoot)),
          h('button', {
            type: 'button', className: 'epubx-btn', onClick: toggleSettings,
            'aria-expanded': settingsOpen ? 'true' : 'false',
          }, h(Icon, { name: 'settings', size: 15 }), t('header.changeLibrary')),
          h('button', {
            type: 'button', className: 'epubx-btn epubx-btn-primary', onClick: () => { if (fileInputRef.current) fileInputRef.current.click() },
            disabled: importing || !state.rootWritable,
          }, h(Icon, { name: importing ? 'refresh' : 'upload', size: 15 }), importLabel),
          h('input', {
            ref: fileInputRef, type: 'file', accept: '.epub,application/epub+zip',
            style: { display: 'none' }, tabIndex: -1, 'aria-hidden': 'true',
            onChange: handleFileChange,
          })) : null),
      importing ? h('div', { className: 'epubx-top-progress' }, h(ProgressBar, { label: t('progress.import') })) : null,
      renderNotices(),
      bodyNode))
}

function applyClient(ctx) {
  ctx.effect(
    () => ctx.locale.register(LOCALE_NS, { zh: DICT_ZH, en: DICT_EN }),
    'epub-character-search: locale dictionaries',
  )
  const t = ctx.locale.bind(LOCALE_NS)

  function openSearchPanel(intent) {
    pageIntentBus.publish(intent)
    try {
      const layout = typeof ctx.get === 'function' ? ctx.get('layout') : ctx.layout
      if (layout && typeof layout.selectPanel === 'function') layout.selectPanel(PANEL_ID)
    } catch {
      // The intent stays queued for the next time the panel mounts.
    }
  }

  // Leaving the page on unload only when this plugin owns the current panel.
  ctx.effect(() => () => {
    try {
      const layout = typeof ctx.get === 'function' ? ctx.get('layout') : undefined
      if (!layout || !layout.panelInfo || typeof layout.panelInfo.getSnapshot !== 'function') return
      if (layout.panelInfo.getSnapshot().activePanelId === PANEL_ID) layout.selectPanel(null)
    } catch {
      // Layout may already be tearing down; never block this plugin's unload.
    }
  }, 'epub-character-search: panel ownership')

  async function pickDirectory() {
    const workspace = typeof ctx.get === 'function' ? ctx.get('uiWorkspace') : undefined
    if (!workspace || typeof workspace.pickDirectory !== 'function') {
      throw new ApiError('PICKER_UNAVAILABLE', '')
    }
    return workspace.pickDirectory()
  }

  ctx.slots.inject('main', () => ctx.slots.register({
    name: 'main',
    key: PANEL_ID,
    locale: LOCALE_NS,
    inject: () => ({ pickDirectory }),
  }, EpubSearchPage))

  ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({
    name: 'tool.call.toolview',
    key: TOOL_NAME,
    locale: LOCALE_NS,
    inject: () => ({ openSearchPanel }),
  }, EpubLookupToolView))

  ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({
    name: 'tool.call.toolview',
    key: READ_TOOL_NAME,
    locale: LOCALE_NS,
  }, EpubReadContextToolView))

  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist',
    id: PANEL_ID,
    order: 20,
    locale: LOCALE_NS,
    label: () => t('nav.label'),
  }, PanelIcon))
}
