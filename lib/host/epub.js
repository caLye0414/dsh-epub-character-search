/**
 * EPUB → bibliography + ordered plain-text chapters. The parser reads the
 * container, OPF package document, navigation (EPUB 3 nav or EPUB 2 NCX),
 * and each linear spine document in reading order. It is deliberately
 * dependency-free so the bundle works wherever the DSH Host runs.
 */
import path from 'node:path'
import { openZip } from './zip.js'
import { AppError, cleanString, normalizeText } from './util.js'

const posix = path.posix

const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0',
  mdash: '—', ndash: '–', hellip: '…', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’',
  sbquo: '‚', bdquo: '„', middot: '·', bull: '•', copy: '©', reg: '®', trade: '™',
  deg: '°', plusmn: '±', times: '×', divide: '÷', laquo: '«', raquo: '»', shy: '\u00ad',
  thinsp: '\u2009', ensp: '\u2002', emsp: '\u2003', zwnj: '\u200c', zwj: '\u200d',
  lrm: '\u200e', rlm: '\u200f', euro: '€', pound: '£', yen: '¥', cent: '¢',
  sect: '§', para: '¶', dagger: '†', Dagger: '‡', permil: '‰', prime: '′', Prime: '″',
  lsaquo: '‹', rsaquo: '›', frasl: '⁄', infin: '∞', ne: '≠', le: '≤', ge: '≥',
  larr: '←', uarr: '↑', rarr: '→', darr: '↓', harr: '↔',
  agrave: 'à', aacute: 'á', acirc: 'â', atilde: 'ã', auml: 'ä', aring: 'å', aelig: 'æ',
  ccedil: 'ç', egrave: 'è', eacute: 'é', ecirc: 'ê', euml: 'ë', igrave: 'ì', iacute: 'í',
  icirc: 'î', iuml: 'ï', ntilde: 'ñ', ograve: 'ò', oacute: 'ó', ocirc: 'ô', otilde: 'õ',
  ouml: 'ö', oslash: 'ø', ugrave: 'ù', uacute: 'ú', ucirc: 'û', uuml: 'ü', yacute: 'ý',
  yuml: 'ÿ', szlig: 'ß', Agrave: 'À', Aacute: 'Á', Acirc: 'Â', Atilde: 'Ã', Auml: 'Ä',
  Aring: 'Å', AElig: 'Æ', Ccedil: 'Ç', Egrave: 'È', Eacute: 'É', Ecirc: 'Ê', Euml: 'Ë',
  Igrave: 'Ì', Iacute: 'Í', Icirc: 'Î', Iuml: 'Ï', Ntilde: 'Ñ', Ograve: 'Ò', Oacute: 'Ó',
  Ocirc: 'Ô', Otilde: 'Õ', Ouml: 'Ö', Oslash: 'Ø', Ugrave: 'Ù', Uacute: 'Ú', Ucirc: 'Û',
  Uuml: 'Ü', Yacute: 'Ý',
}

/** Decode numeric and common named HTML/XML entities. */
function decodeEntities(input) {
  return String(input ?? '').replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (match, body) => {
    if (body[0] === '#') {
      const hex = body[1] === 'x' || body[1] === 'X'
      const value = Number.parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10)
      if (!Number.isFinite(value) || value <= 0 || value > 0x10ffff || (value >= 0xd800 && value <= 0xdfff)) return ''
      return String.fromCodePoint(value)
    }
    if (Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, body)) return NAMED_ENTITIES[body]
    const lower = body.toLowerCase()
    if (Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, lower)) return NAMED_ENTITIES[lower]
    return match
  })
}

/** Parse loose XML attributes from a tag's attribute text. */
function parseAttributes(raw) {
  const result = {}
  const re = /([A-Za-z_:][\w:.\-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g
  let match
  while ((match = re.exec(raw)) !== null) {
    result[match[1]] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? '')
  }
  return result
}

/** Turn a fragment of markup into single-line plain text. */
function markupToText(raw) {
  const withoutRuby = String(raw ?? '').replace(/<rt\b[^>]*>[\s\S]*?<\/rt>/gi, ' ').replace(/<rp\b[^>]*>[\s\S]*?<\/rp>/gi, ' ')
  const withoutComments = withoutRuby.replace(/<!--[\s\S]*?-->/g, ' ')
  return decodeEntities(withoutComments.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
}

/** Decode XML/XHTML bytes using BOM, XML declaration, or UTF-8 fallback. */
function decodeMarkup(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(bytes.subarray(3))
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes.subarray(2))
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    try {
      return new TextDecoder('utf-16be').decode(bytes.subarray(2))
    } catch {
      return new TextDecoder('utf-8').decode(bytes)
    }
  }
  const sniff = Buffer.from(bytes.subarray(0, 400)).toString('latin1')
  const match = /<\?xml[^>]*\bencoding\s*=\s*["']([^"']+)["']/i.exec(sniff)
  const label = match ? match[1].trim().toLowerCase() : 'utf-8'
  try {
    return new TextDecoder(label).decode(bytes)
  } catch {
    return new TextDecoder('utf-8').decode(bytes)
  }
}

function findEntryName(zip, candidate) {
  if (!candidate) return null
  const normalized = candidate.normalize('NFC')
  if (zip.has(normalized)) return normalized
  for (const name of zip.names) {
    if (name.normalize('NFC') === normalized) return name
  }
  return null
}

/** Resolve an OPF/NCX/nav href to an archive path. */
function resolveArchivePath(baseFile, href) {
  let raw = decodeEntities(String(href ?? '').trim())
  raw = raw.split('#')[0].split('?')[0]
  if (!raw) return ''
  try {
    raw = decodeURIComponent(raw)
  } catch {
    // Keep the literal href when it is not valid percent-encoding.
  }
  raw = raw.replace(/\\/g, '/')
  const combined = raw.startsWith('/') ? raw.slice(1) : posix.join(posix.dirname(baseFile), raw)
  return posix.normalize(combined).replace(/^\.\//, '').replace(/^\/+/, '')
}

const BLOCK_TAGS = new Set([
  'address', 'article', 'aside', 'blockquote', 'body', 'dd', 'div', 'dl', 'dt',
  'fieldset', 'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'header', 'hr', 'html', 'li', 'main', 'nav', 'ol', 'p', 'pre', 'section', 'table',
  'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'ul',
])

const SKIP_TAGS = new Set([
  'head', 'script', 'style', 'noscript', 'template', 'svg', 'math', 'rt', 'rp',
  'canvas', 'audio', 'video', 'object', 'iframe', 'button', 'select', 'textarea',
])

/** Extract the first h1–h3 text as the chapter heading candidate. */
function extractHeading(html) {
  const match = /<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/i.exec(html)
  if (!match) return ''
  const text = markupToText(match[2])
  return text && text.length <= 160 ? text : ''
}

/**
 * Strip XHTML/HTML to readable plain text, one paragraph per block separated
 * by a blank line. Script/style/ruby annotations and similar non-prose nodes
 * are dropped.
 */
function htmlToText(html) {
  let raw = ''
  let index = 0
  let skipDepth = 0
  const length = html.length
  const appendText = (text) => {
    if (!text) return
    raw += decodeEntities(text).replace(/\s+/g, ' ')
  }
  while (index < length) {
    const lt = html.indexOf('<', index)
    if (lt < 0) {
      if (skipDepth === 0) appendText(html.slice(index))
      break
    }
    if (lt > index && skipDepth === 0) appendText(html.slice(index, lt))
    if (html.startsWith('<!--', lt)) {
      const end = html.indexOf('-->', lt + 4)
      index = end < 0 ? length : end + 3
      continue
    }
    if (html.startsWith('<![CDATA[', lt)) {
      const end = html.indexOf(']]>', lt + 9)
      if (skipDepth === 0) appendText(html.slice(lt + 9, end < 0 ? length : end))
      index = end < 0 ? length : end + 3
      continue
    }
    if (html.startsWith('<!', lt) || html.startsWith('<?', lt)) {
      const end = html.indexOf('>', lt + 2)
      index = end < 0 ? length : end + 1
      continue
    }
    let cursor = lt + 1
    let quote = null
    while (cursor < length) {
      const ch = html[cursor]
      if (quote) {
        if (ch === quote) quote = null
      } else if (ch === '"' || ch === "'") {
        quote = ch
      } else if (ch === '>') {
        break
      }
      cursor += 1
    }
    if (cursor >= length) {
      if (skipDepth === 0) appendText(html.slice(lt))
      break
    }
    const inner = html.slice(lt + 1, cursor)
    index = cursor + 1
    if (inner.startsWith('/')) {
      const nameMatch = /^\/\s*([A-Za-z][\w:.-]*)/.exec(inner)
      if (!nameMatch) continue
      const local = nameMatch[1].toLowerCase().split(':').pop()
      if (SKIP_TAGS.has(local)) {
        if (skipDepth > 0) skipDepth -= 1
        continue
      }
      if (skipDepth === 0 && BLOCK_TAGS.has(local)) raw += '\n'
      continue
    }
    const nameMatch = /^([A-Za-z][\w:.-]*)/.exec(inner)
    if (!nameMatch) continue
    const local = nameMatch[1].toLowerCase().split(':').pop()
    const selfClosing = /\/\s*$/.test(inner)
    if (skipDepth > 0) {
      if (SKIP_TAGS.has(local) && !selfClosing) skipDepth += 1
      continue
    }
    if (SKIP_TAGS.has(local)) {
      if (!selfClosing) skipDepth += 1
      continue
    }
    if (local === 'br' || local === 'hr') {
      raw += '\n'
      continue
    }
    if (BLOCK_TAGS.has(local)) raw += '\n'
  }
  const lines = raw.split('\n').map((line) => line.replace(/ {2,}/g, ' ').trim()).filter(Boolean)
  return lines.join('\n\n')
}

/** Read a chapter title from the EPUB 3 navigation document, if present. */
function readNavTitles(zip, navItem, titles) {
  const name = findEntryName(zip, navItem.archivePath)
  if (!name) return
  const html = decodeMarkup(zip.read(name))
  let inner = ''
  const navRe = /<nav\b([^>]*)>([\s\S]*?)<\/nav>/gi
  let firstInner = ''
  let match
  while ((match = navRe.exec(html)) !== null) {
    const attrs = parseAttributes(match[1])
    const type = `${attrs['epub:type'] ?? ''} ${attrs.type ?? ''} ${attrs.role ?? ''}`.toLowerCase()
    if (!firstInner) firstInner = match[2]
    if (/\btoc\b|\bdoc-toc\b/.test(type)) {
      inner = match[2]
      break
    }
  }
  if (!inner) inner = firstInner
  if (!inner) return
  const anchorRe = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi
  while ((match = anchorRe.exec(inner)) !== null) {
    const attrs = parseAttributes(match[1])
    const title = markupToText(match[2])
    if (!attrs.href || !title) continue
    const target = resolveArchivePath(navItem.archivePath, attrs.href)
    if (target && !titles.has(target)) titles.set(target, title)
  }
}

/** Read chapter titles from an EPUB 2 NCX table of contents, if present. */
function readNcxTitles(zip, ncxItem, titles) {
  const name = findEntryName(zip, ncxItem.archivePath)
  if (!name) return
  const xml = decodeMarkup(zip.read(name))
  const re = /<navLabel\b[^>]*>[\s\S]*?<text\b[^>]*>([\s\S]*?)<\/text>[\s\S]*?<\/navLabel>\s*<content\b([^>]*?)\/?>/gi
  let match
  while ((match = re.exec(xml)) !== null) {
    const attrs = parseAttributes(match[2])
    const title = markupToText(match[1]) || decodeEntities(match[1]).replace(/\s+/g, ' ').trim()
    if (!attrs.src || !title) continue
    const target = resolveArchivePath(ncxItem.archivePath, attrs.src)
    if (target && !titles.has(target)) titles.set(target, title)
  }
}

/**
 * Parse one EPUB buffer into bibliography and ordered chapter text.
 * @param {Buffer} buffer
 * @param {{ fallbackTitle?: string }} [options]
 */
export function parseEpub(buffer, options = {}) {
  const zip = openZip(buffer)
  const containerName = findEntryName(zip, 'META-INF/container.xml')
  if (!containerName) throw new AppError('EPUB_INVALID', '不是有效的 EPUB：缺少 META-INF/container.xml。', 422)
  const containerXml = decodeMarkup(zip.read(containerName))
  const rootfiles = []
  const rootRe = /<rootfile\b([^>]*?)\/?>/gi
  let rootMatch
  while ((rootMatch = rootRe.exec(containerXml)) !== null) {
    const attrs = parseAttributes(rootMatch[1])
    if (attrs['full-path']) rootfiles.push(attrs)
  }
  const rootfile = rootfiles.find((item) => `${item['media-type'] ?? ''}`.includes('oebps-package')) ?? rootfiles[0]
  if (!rootfile) throw new AppError('EPUB_INVALID', '不是有效的 EPUB：container.xml 中没有书目文件。', 422)
  const opfPath = resolveArchivePath('', rootfile['full-path'])
  const opfName = findEntryName(zip, opfPath)
  if (!opfName) throw new AppError('EPUB_INVALID', '不是有效的 EPUB：找不到 OPF 书目文件。', 422)
  const opf = decodeMarkup(zip.read(opfName))

  const metadataBlock = /<(?:(?:\w+):)?metadata\b[^>]*>([\s\S]*?)<\/(?:(?:\w+):)?metadata>/i.exec(opf)?.[1] ?? ''
  const manifestBlock = /<(?:(?:\w+):)?manifest\b[^>]*>([\s\S]*?)<\/(?:(?:\w+):)?manifest>/i.exec(opf)?.[1] ?? ''
  const spineMatch = /<(?:(?:\w+):)?spine\b([^>]*)>([\s\S]*?)<\/(?:(?:\w+):)?spine>/i.exec(opf)
  if (!manifestBlock || !spineMatch) throw new AppError('EPUB_INVALID', '不是有效的 EPUB：OPF 缺少 manifest 或 spine。', 422)

  const valuesOf = (localName) => {
    const results = []
    const re = new RegExp(`<(?:\\w+:)?${localName}\\b[^>]*>([\\s\\S]*?)<\\/(?:\\w+:)?${localName}>`, 'gi')
    let found
    while ((found = re.exec(metadataBlock)) !== null) {
      const value = markupToText(found[1])
      if (value) results.push(value)
    }
    return results
  }
  const titles = valuesOf('title')
  const creators = [...new Set(valuesOf('creator'))]
  const languages = valuesOf('language')
  const identifiers = valuesOf('identifier')
  const publishers = valuesOf('publisher')
  const dates = valuesOf('date')
  // Descriptions often carry escaped HTML (&lt;p&gt;…), so strip again after decoding.
  const descriptions = valuesOf('description').map((value) => markupToText(value))
  const fallback = cleanString(String(options.fallbackTitle ?? '').replace(/\.epub$/i, ''), 240)

  const items = new Map()
  const itemList = []
  const itemRe = /<(?:\w+:)?item\b([^>]*?)\/?>/gi
  let itemMatch
  while ((itemMatch = itemRe.exec(manifestBlock)) !== null) {
    const attrs = parseAttributes(itemMatch[1])
    if (!attrs.id || !attrs.href) continue
    const item = {
      id: attrs.id,
      href: attrs.href,
      mediaType: (attrs['media-type'] ?? '').toLowerCase(),
      properties: attrs.properties ?? '',
      archivePath: resolveArchivePath(opfPath, attrs.href),
    }
    items.set(item.id, item)
    itemList.push(item)
  }

  const spineAttrs = parseAttributes(spineMatch[1])
  const spineRefs = []
  const refRe = /<(?:\w+:)?itemref\b([^>]*?)\/?>/gi
  let refMatch
  while ((refMatch = refRe.exec(spineMatch[2])) !== null) {
    const attrs = parseAttributes(refMatch[1])
    if (attrs.idref) spineRefs.push({ idref: attrs.idref, linear: attrs.linear ?? '' })
  }
  if (spineRefs.length === 0) throw new AppError('EPUB_INVALID', '不是有效的 EPUB：spine 中没有章节。', 422)

  const tocTitles = new Map()
  try {
    const navItem = itemList.find((item) => /\bnav\b/.test(item.properties))
      ?? itemList.find((item) => item.mediaType === 'application/xhtml+xml' && /nav/i.test(item.href))
    if (navItem) readNavTitles(zip, navItem, tocTitles)
    if (tocTitles.size === 0) {
      const ncxItem = itemList.find((item) => item.mediaType === 'application/x-dtbncx+xml')
        ?? (spineAttrs.toc ? items.get(spineAttrs.toc) : undefined)
      if (ncxItem) readNcxTitles(zip, ncxItem, tocTitles)
    }
  } catch {
    // A broken TOC only loses convenience titles; chapters remain readable.
  }

  const warnings = []
  const chapters = []
  let linearRefs = spineRefs.filter((ref) => ref.linear.toLowerCase() !== 'no')
  if (linearRefs.length === 0) linearRefs = spineRefs

  for (const ref of linearRefs) {
    const item = items.get(ref.idref)
    if (!item) {
      warnings.push(`spine 引用了不存在的条目：${ref.idref}`)
      continue
    }
    if (!/html|xml/i.test(item.mediaType) || /ncx|dtbook/i.test(item.mediaType)) continue
    const entryName = findEntryName(zip, item.archivePath)
    if (!entryName) {
      warnings.push(`缺少章节文件：${item.href}`)
      continue
    }
    let markup = ''
    try {
      markup = decodeMarkup(zip.read(entryName))
    } catch (error) {
      if (error instanceof AppError && error.code === 'EPUB_ENCRYPTED') throw error
      warnings.push(`无法读取章节：${item.href}`)
      continue
    }
    const heading = extractHeading(markup)
    let body = htmlToText(markup)
    if (!body) continue
    const tocTitle = tocTitles.get(item.archivePath) ?? ''
    if (heading && body.startsWith(`${heading}\n\n`)) {
      const headingIsTitle = !tocTitle || normalizeText(tocTitle) === normalizeText(heading)
      if (headingIsTitle) body = body.slice(heading.length).replace(/^\n+/, '')
    }
    if (!body) continue
    chapters.push({
      href: item.archivePath,
      title: cleanString(tocTitle || heading, 200) || null,
      text: body,
    })
  }

  if (chapters.length === 0) {
    throw new AppError('EPUB_NO_TEXT', '未能从这本 EPUB 中提取到可读正文（可能是纯图片、加密或格式不受支持）。', 422)
  }

  return {
    metadata: {
      title: cleanString(titles[0] || fallback || '未命名书籍', 240),
      authors: creators.slice(0, 20).map((name) => cleanString(name, 160)),
      language: cleanString(languages[0] ?? '', 80),
      identifier: cleanString(identifiers[0] ?? '', 200),
      publisher: cleanString(publishers[0] ?? '', 160),
      date: cleanString(dates[0] ?? '', 80),
      description: cleanString(descriptions[0] ?? '', 1200),
    },
    chapters,
    warnings,
  }
}
