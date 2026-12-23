/**
 * Minimal in-memory ZIP reader for EPUB containers. It reads the central
 * directory and inflates individual entries on demand; nothing is extracted
 * to disk. Stored (0) and deflate (8) entries, including ZIP64 directory
 * records, are supported. Encrypted archives are rejected.
 */
import { inflateRawSync } from 'node:zlib'
import { AppError } from './util.js'

const EOCD_SIGNATURE = 0x06054b50
const ZIP64_LOCATOR_SIGNATURE = 0x07064b50
const ZIP64_EOCD_SIGNATURE = 0x06064b50
const CENTRAL_SIGNATURE = 0x02014b50
const LOCAL_SIGNATURE = 0x04034b50
const MAX_ENTRY_BYTES = 96 * 1024 * 1024
const MAX_TOTAL_BYTES = 384 * 1024 * 1024

let crcTable

function getCrcTable() {
  if (crcTable) return crcTable
  crcTable = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
    crcTable[n] = c >>> 0
  }
  return crcTable
}

function crc32(buffer) {
  const table = getCrcTable()
  let crc = 0xffffffff
  for (let i = 0; i < buffer.length; i += 1) crc = table[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function invalidZip(message) {
  return new AppError('EPUB_INVALID_ZIP', `无法读取 EPUB 压缩包：${message}`, 422)
}

function readUInt64(buffer, offset) {
  const value = buffer.readBigUInt64LE(offset)
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw invalidZip('数值超出支持范围')
  return Number(value)
}

function decodeName(bytes, flags) {
  if ((flags & 0x800) !== 0) return new TextDecoder('utf-8').decode(bytes)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('latin1').decode(bytes)
  }
}

function normalizeName(name) {
  return name.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '')
}

function findEocd(buffer) {
  const minimum = Math.max(0, buffer.length - 22 - 0xffff)
  for (let offset = buffer.length - 22; offset >= minimum; offset -= 1) {
    if (buffer.readUInt32LE(offset) === EOCD_SIGNATURE) return offset
  }
  throw invalidZip('未找到 ZIP 目录结尾')
}

/**
 * @param {Buffer|Uint8Array} input
 */
export function openZip(input) {
  const buffer = Buffer.isBuffer(input) ? input : Buffer.from(input)
  if (buffer.length < 22) throw invalidZip('文件太短')
  const eocd = findEocd(buffer)
  let entryCount = buffer.readUInt16LE(eocd + 10)
  let directorySize = buffer.readUInt32LE(eocd + 12)
  let directoryOffset = buffer.readUInt32LE(eocd + 16)
  const diskNumber = buffer.readUInt16LE(eocd + 4)
  const directoryDisk = buffer.readUInt16LE(eocd + 6)

  if (entryCount === 0xffff || directorySize === 0xffffffff || directoryOffset === 0xffffffff) {
    const locator = eocd - 20
    if (locator < 0 || buffer.readUInt32LE(locator) !== ZIP64_LOCATOR_SIGNATURE) {
      throw invalidZip('ZIP64 定位记录缺失')
    }
    const zip64Offset = readUInt64(buffer, locator + 8)
    if (zip64Offset + 56 > buffer.length || buffer.readUInt32LE(zip64Offset) !== ZIP64_EOCD_SIGNATURE) {
      throw invalidZip('ZIP64 目录记录损坏')
    }
    entryCount = readUInt64(buffer, zip64Offset + 32)
    directorySize = readUInt64(buffer, zip64Offset + 40)
    directoryOffset = readUInt64(buffer, zip64Offset + 48)
  } else if (diskNumber !== 0 || directoryDisk !== 0) {
    throw invalidZip('不支持分卷压缩包')
  }

  if (directoryOffset + directorySize > buffer.length) throw invalidZip('中央目录超出文件范围')
  const entries = new Map()
  let cursor = directoryOffset
  let totalUncompressed = 0

  for (let index = 0; index < entryCount; index += 1) {
    if (cursor + 46 > buffer.length || buffer.readUInt32LE(cursor) !== CENTRAL_SIGNATURE) {
      throw invalidZip('中央目录条目损坏')
    }
    const flags = buffer.readUInt16LE(cursor + 8)
    const method = buffer.readUInt16LE(cursor + 10)
    const expectedCrc = buffer.readUInt32LE(cursor + 16)
    let compressedSize = buffer.readUInt32LE(cursor + 20)
    let uncompressedSize = buffer.readUInt32LE(cursor + 24)
    const nameLength = buffer.readUInt16LE(cursor + 28)
    const extraLength = buffer.readUInt16LE(cursor + 30)
    const commentLength = buffer.readUInt16LE(cursor + 32)
    let localOffset = buffer.readUInt32LE(cursor + 42)
    const nameStart = cursor + 46
    const extraStart = nameStart + nameLength
    const next = extraStart + extraLength + commentLength
    if (next > buffer.length) throw invalidZip('中央目录条目越界')
    const name = normalizeName(decodeName(buffer.subarray(nameStart, extraStart), flags))

    if (uncompressedSize === 0xffffffff || compressedSize === 0xffffffff || localOffset === 0xffffffff) {
      let extra = extraStart
      const extraEnd = extraStart + extraLength
      while (extra + 4 <= extraEnd) {
        const headerId = buffer.readUInt16LE(extra)
        const size = buffer.readUInt16LE(extra + 2)
        if (headerId === 0x0001) {
          let field = extra + 4
          const fieldEnd = Math.min(extraEnd, field + size)
          if (uncompressedSize === 0xffffffff && field + 8 <= fieldEnd) {
            uncompressedSize = readUInt64(buffer, field)
            field += 8
          }
          if (compressedSize === 0xffffffff && field + 8 <= fieldEnd) {
            compressedSize = readUInt64(buffer, field)
            field += 8
          }
          if (localOffset === 0xffffffff && field + 8 <= fieldEnd) {
            localOffset = readUInt64(buffer, field)
            field += 8
          }
          break
        }
        extra += 4 + size
      }
    }

    if (!name.endsWith('/')) {
      if (uncompressedSize > MAX_ENTRY_BYTES) throw invalidZip(`条目过大：${name}`)
      totalUncompressed += uncompressedSize
      if (totalUncompressed > MAX_TOTAL_BYTES) throw invalidZip('解压后的内容超出大小限制')
      entries.set(name, { name, flags, method, expectedCrc, compressedSize, uncompressedSize, localOffset })
    }
    cursor = next
  }

  function readEntry(nameOrEntry) {
    const entry = typeof nameOrEntry === 'string' ? entries.get(nameOrEntry) : nameOrEntry
    if (!entry) throw invalidZip('条目不存在')
    if ((entry.flags & 0x1) !== 0) throw new AppError('EPUB_ENCRYPTED', '该 EPUB 受加密保护，无法读取正文。', 422)
    const offset = entry.localOffset
    if (offset + 30 > buffer.length || buffer.readUInt32LE(offset) !== LOCAL_SIGNATURE) {
      throw invalidZip(`条目头部损坏：${entry.name}`)
    }
    const nameLength = buffer.readUInt16LE(offset + 26)
    const extraLength = buffer.readUInt16LE(offset + 28)
    const dataStart = offset + 30 + nameLength + extraLength
    const dataEnd = dataStart + entry.compressedSize
    if (dataEnd > buffer.length) throw invalidZip(`条目数据越界：${entry.name}`)
    const compressed = buffer.subarray(dataStart, dataEnd)
    let data
    if (entry.method === 0) {
      data = Buffer.from(compressed)
    } else if (entry.method === 8) {
      try {
        data = inflateRawSync(compressed, { maxOutputLength: Math.max(1, entry.uncompressedSize + 64) })
      } catch {
        throw invalidZip(`条目解压失败：${entry.name}`)
      }
    } else {
      throw new AppError('EPUB_UNSUPPORTED_ZIP', `EPUB 使用了不支持的压缩方式（${entry.method}）。`, 422)
    }
    if (data.length !== entry.uncompressedSize) throw invalidZip(`条目长度不符：${entry.name}`)
    if (crc32(data) !== entry.expectedCrc) throw invalidZip(`条目校验失败：${entry.name}`)
    return data
  }

  return {
    entries,
    names: [...entries.keys()],
    has(name) {
      return entries.has(normalizeName(name))
    },
    read(name) {
      return readEntry(normalizeName(name))
    },
  }
}
