// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import { createHash } from 'crypto'
import { XMLParser } from 'fast-xml-parser'
import type { DiscoveredFeed, DiscoveryResult } from '../shared/types'
import { OpenRssError, errorMessage } from './errors'

const MAX_REDIRECTS = 5
const TIMEOUT_MS = 15000
const MAX_BODY_BYTES = 10 * 1024 * 1024
const USER_AGENT = 'OpenRSS/1.1 (+https://github.com/yin1us03/OpenRSS)'

export interface ParsedArticle {
  guid: string
  title: string
  author: string
  summary: string
  content: string
  content_html: string
  url: string
  image_url: string
  published_at: string
}

export interface ParsedFeed {
  title: string
  description: string
  icon: string
  site_url: string
  feed_url: string
  articles: ParsedArticle[]
}

export interface OpmlFeed {
  title: string
  url: string
  feed_url: string
  category: string | null
}

export interface FetchedText {
  text: string
  finalUrl: string
  contentType: string
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
  processEntities: true,
  htmlEntities: true,
  ignoreDeclaration: true,
  ignorePiTags: true,
  stopNodes: ['*.content', '*.summary'],
})

const opmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
  processEntities: true,
  htmlEntities: true,
  ignoreDeclaration: true,
  ignorePiTags: true,
})

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
  hellip: '\u2026',
  mdash: '\u2014',
  ndash: '\u2013',
  lsquo: '\u2018',
  rsquo: '\u2019',
  ldquo: '\u201c',
  rdquo: '\u201d',
  laquo: '\u00ab',
  raquo: '\u00bb',
  copy: '\u00a9',
  reg: '\u00ae',
  trade: '\u2122',
  middot: '\u00b7',
  bull: '\u2022',
}

export function decodeEntities(input: string): string {
  if (!input) return ''
  return input.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (match, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = parseInt(entity.slice(2), 16)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match
    }
    if (entity.startsWith('#')) {
      const code = parseInt(entity.slice(1), 10)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match
    }
    const named = NAMED_ENTITIES[entity.toLowerCase()]
    return named !== undefined ? named : match
  })
}

function toArray<T = unknown>(value: T | T[] | null | undefined): T[] {
  if (value === null || value === undefined) return []
  return Array.isArray(value) ? value : [value]
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

function attr(node: unknown, name: string): string {
  const obj = asRecord(node)
  if (!obj) return ''
  const wanted = name.toLowerCase()
  for (const key of Object.keys(obj)) {
    if (key.startsWith('@_') && key.slice(2).toLowerCase() === wanted) {
      const v = obj[key]
      return typeof v === 'string' || typeof v === 'number' ? String(v).trim() : ''
    }
  }
  return ''
}

function nodeText(node: unknown): string {
  if (node === null || node === undefined) return ''
  if (typeof node === 'string') return node.trim()
  if (typeof node === 'number' || typeof node === 'boolean') return String(node)
  if (Array.isArray(node)) return node.length > 0 ? nodeText(node[0]) : ''
  const obj = asRecord(node)
  if (!obj) return ''
  const raw = obj['#text']
  if (typeof raw === 'string' || typeof raw === 'number') {
    return decodeEntities(String(raw)).trim()
  }
  return ''
}

export function stripHtml(input: string): string {
  if (!input) return ''
  const withoutBlocks = input.replace(/<(script|style|noscript)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
  const withSpaces = withoutBlocks.replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/blockquote|\/tr|\/td)[^>]*>/gi, ' ')
  const stripped = withSpaces.replace(/<[^>]*>/g, '')
  return decodeEntities(stripped).replace(/\s+/g, ' ').trim()
}

function resolveHttpUrl(value: string, base?: string): string {
  const raw = (value ?? '').trim()
  if (!raw) return ''
  try {
    const parsed = base ? new URL(raw, base) : new URL(raw)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.href
  } catch {
    // invalid URL
  }
  return ''
}

export function normalizeUrl(input: string): string {
  const raw = (input ?? '').trim()
  if (!raw) throw new OpenRssError('INVALID_URL', 'Introduce una URL de feed.')
  const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw) ? raw : `https://${raw}`
  let parsed: URL
  try {
    parsed = new URL(withScheme)
  } catch {
    throw new OpenRssError('INVALID_URL', 'La URL no es válida. Ejemplo: https://ejemplo.com/feed.xml')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new OpenRssError('INVALID_URL', 'Solo se admiten URLs http:// o https://.')
  }
  if (!parsed.hostname) {
    throw new OpenRssError('INVALID_URL', 'La URL no es válida.')
  }
  parsed.hash = ''
  return parsed.href
}

function formatDate(value: string): string {
  const raw = (value ?? '').trim()
  if (!raw) return ''
  try {
    const date = new Date(raw)
    return Number.isNaN(date.getTime()) ? '' : date.toISOString()
  } catch {
    return ''
  }
}

export function buildGuid(
  feedUrl: string,
  fields: { guid?: string; link?: string; title?: string; published?: string; author?: string }
): string {
  const rawGuid = (fields.guid ?? '').trim()
  if (rawGuid) return rawGuid.slice(0, 1000)
  const link = (fields.link ?? '').trim()
  if (link) return link.slice(0, 1000)
  const basis = [
    normalizeUrl(feedUrl).toLowerCase(),
    (fields.title ?? '').trim(),
    (fields.published ?? '').trim(),
    (fields.author ?? '').trim(),
  ].join('|')
  return `openrss:${createHash('sha256').update(basis).digest('hex').slice(0, 32)}`
}

function decodeBuffer(buffer: Uint8Array, contentType: string): string {
  let label = 'utf-8'
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    label = 'utf-8'
  } else if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    label = 'utf-16le'
  } else if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    label = 'utf-16be'
  } else {
    const headerCharset = /charset\s*=\s*["']?([^;"'\s]+)/i.exec(contentType)
    if (headerCharset) {
      label = headerCharset[1]
    } else {
      const prefix = Array.from(buffer.slice(0, 300))
        .map((b) => String.fromCharCode(b))
        .join('')
      const decl = /<\?xml[^>]*encoding\s*=\s*["']([^"']+)["']/i.exec(prefix)
      if (decl) label = decl[1]
    }
  }
  try {
    return new TextDecoder(label).decode(buffer)
  } catch {
    return new TextDecoder('utf-8').decode(buffer)
  }
}

async function readBody(res: Response): Promise<Uint8Array> {
  const reader = res.body?.getReader()
  if (!reader) {
    const buf = new Uint8Array(await res.arrayBuffer())
    if (buf.byteLength > MAX_BODY_BYTES) {
      throw new OpenRssError('RESPONSE_TOO_LARGE', 'La respuesta del feed es demasiado grande (máximo 10 MB).')
    }
    return buf
  }
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (!value) continue
    total += value.byteLength
    if (total > MAX_BODY_BYTES) {
      try {
        await reader.cancel()
      } catch {
        // ignore
      }
      throw new OpenRssError('RESPONSE_TOO_LARGE', 'La respuesta del feed es demasiado grande (máximo 10 MB).')
    }
    chunks.push(value)
  }
  const out = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.byteLength
  }
  return out
}

function isRedirect(status: number): boolean {
  return status === 301 || status === 302 || status === 303 || status === 307 || status === 308
}

function rejectBinaryContentType(contentType: string): void {
  const value = contentType.toLowerCase()
  if (!value) return
  if (
    value.startsWith('image/') ||
    value.startsWith('video/') ||
    value.startsWith('audio/') ||
    value.startsWith('font/') ||
    value.includes('application/pdf') ||
    value.includes('application/json') ||
    value.includes('application/octet-stream') ||
    value.includes('application/zip') ||
    value.includes('text/css') ||
    value.includes('javascript')
  ) {
    throw new OpenRssError('INVALID_CONTENT_TYPE', `La URL devuelve un contenido que no es un feed (${value.split(';')[0]}).`)
  }
}

export async function fetchText(url: string, redirectsLeft = MAX_REDIRECTS): Promise<FetchedText> {
  let current: string
  try {
    current = normalizeUrl(url)
  } catch (err) {
    throw err instanceof OpenRssError ? err : new OpenRssError('INVALID_URL', 'La URL no es válida.')
  }
  let remaining = redirectsLeft

  for (;;) {
    const controller = new AbortController()
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, TIMEOUT_MS)

    try {
      let res: Response
      try {
        res = await fetch(current, {
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            'User-Agent': USER_AGENT,
            Accept: 'application/rss+xml, application/atom+xml, application/rdf+xml, application/xml, text/xml, text/html;q=0.8, */*;q=0.1',
            'Accept-Language': 'es,en;q=0.8',
          },
        })
      } catch (err) {
        if (timedOut) {
          throw new OpenRssError('TIMEOUT', 'La solicitud tardó demasiado (15 s). Comprueba tu conexión o la URL.')
        }
        throw new OpenRssError('FETCH_FAILED', `No se pudo conectar con el servidor: ${errorMessage(err)}`)
      }

      if (isRedirect(res.status)) {
        const location = res.headers.get('location')
        try {
          await res.body?.cancel()
        } catch {
          // ignore
        }
        if (!location) {
          throw new OpenRssError('HTTP_ERROR', `El servidor respondió HTTP ${res.status} sin indicar redirección.`)
        }
        if (remaining <= 0) {
          throw new OpenRssError('TOO_MANY_REDIRECTS', 'Demasiadas redirecciones al seguir la URL (máximo 5).')
        }
        remaining -= 1
        let next: URL
        try {
          next = new URL(location, current)
        } catch {
          throw new OpenRssError('FETCH_FAILED', 'El servidor devolvió una redirección con una URL inválida.')
        }
        if (next.protocol !== 'http:' && next.protocol !== 'https:') {
          throw new OpenRssError('INVALID_URL', 'La redirección apunta a un protocolo no permitido.')
        }
        current = next.href
        continue
      }

      if (res.status >= 400) {
        try {
          await res.body?.cancel()
        } catch {
          // ignore
        }
        const extra = res.statusText ? ` ${res.statusText}` : ''
        throw new OpenRssError('HTTP_ERROR', `El servidor respondió HTTP ${res.status}${extra}.`)
      }
      if (!res.ok) {
        try {
          await res.body?.cancel()
        } catch {
          // ignore
        }
        throw new OpenRssError('HTTP_ERROR', `El servidor respondió HTTP ${res.status}.`)
      }

      const contentType = res.headers.get('content-type') || ''
      rejectBinaryContentType(contentType)
      const declared = Number(res.headers.get('content-length') || 0)
      if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
        try {
          await res.body?.cancel()
        } catch {
          // ignore
        }
        throw new OpenRssError('RESPONSE_TOO_LARGE', 'La respuesta del feed es demasiado grande (máximo 10 MB).')
      }

      let buffer: Uint8Array
      try {
        buffer = await readBody(res)
      } catch (err) {
        if (timedOut) {
          throw new OpenRssError('TIMEOUT', 'La descarga del feed tardó demasiado (15 s).')
        }
        throw err
      }

      return { text: decodeBuffer(buffer, contentType), finalUrl: current, contentType }
    } finally {
      clearTimeout(timer)
    }
  }
}

function looksLikeFeed(xml: string): boolean {
  const head = xml.replace(/^\uFEFF/, '').slice(0, 6000)
  return /<(rss|feed|rdf:RDF)(\s|>)/i.test(head)
}

function parseDate(value: string): string {
  return formatDate(value)
}

function extractImageFromHtml(html: string, base?: string): string {
  if (!html) return ''
  const match = /<img[^>]*\bsrc\s*=\s*["']?([^"'\s>]+)["']?[^>]*>/i.exec(html)
  return match ? resolveHttpUrl(decodeEntities(match[1]), base) : ''
}

function extractMediaImage(node: Record<string, unknown>, base?: string): string {
  for (const enclosure of toArray(node.enclosure)) {
    const url = attr(enclosure, 'url')
    const type = attr(enclosure, 'type').toLowerCase()
    if (url && (type.startsWith('image/') || (!type && /\.(jpe?g|png|gif|webp|avif|bmp)(\?|$)/i.test(url)))) {
      const resolved = resolveHttpUrl(url, base)
      if (resolved) return resolved
    }
  }

  for (const link of toArray(node.link)) {
    const rel = attr(link, 'rel').toLowerCase()
    const type = attr(link, 'type').toLowerCase()
    const href = attr(link, 'href')
    if (rel === 'enclosure' && href && (type.startsWith('image/') || !type)) {
      const resolved = resolveHttpUrl(href, base)
      if (resolved) return resolved
    }
  }

  const mediaCandidates: unknown[] = []
  for (const media of toArray(node['media:content'])) mediaCandidates.push(media)
  for (const group of toArray(node['media:group'])) {
    const g = asRecord(group)
    if (g) {
      for (const media of toArray(g['media:content'])) mediaCandidates.push(media)
      for (const thumb of toArray(g['media:thumbnail'])) mediaCandidates.push(thumb)
    }
  }
  for (const thumb of toArray(node['media:thumbnail'])) mediaCandidates.push(thumb)

  for (const candidate of mediaCandidates) {
    const obj = asRecord(candidate)
    if (!obj) continue
    const url = attr(obj, 'url')
    if (!url) continue
    const type = attr(obj, 'type').toLowerCase()
    const medium = attr(obj, 'medium').toLowerCase()
    if (medium && medium !== 'image') continue
    if (type && !type.startsWith('image/')) continue
    const resolved = resolveHttpUrl(url, base)
    if (resolved) return resolved
  }

  for (const itunes of toArray(node['itunes:image'])) {
    const href = attr(itunes, 'href')
    const resolved = resolveHttpUrl(href, base)
    if (resolved) return resolved
  }

  return ''
}

function mapRssItem(item: unknown, ctx: { feedUrl: string; siteUrl: string }): ParsedArticle | null {
  const node = asRecord(item)
  if (!node) return null
  const base = ctx.siteUrl || ctx.feedUrl
  const title = nodeText(node.title)
  const rawLink = nodeText(node.link)
  const link = resolveHttpUrl(rawLink, base)
  const rawGuid = nodeText(node.guid)
  const descriptionHtml = nodeText(node.description)
  const encodedHtml = nodeText(node['content:encoded'])
  const contentHtml = encodedHtml || descriptionHtml
  const rawDate = nodeText(node.pubDate) || nodeText(node['dc:date']) || nodeText(node.date)
  const published = parseDate(rawDate)
  const author = nodeText(node['dc:creator']) || nodeText(node.author) || nodeText(node['itunes:author'])

  if (!title && !link && !contentHtml) return null

  const image =
    extractMediaImage(node, base) ||
    extractImageFromHtml(contentHtml, base) ||
    ''

  return {
    guid: buildGuid(ctx.feedUrl, { guid: rawGuid, link, title, published: rawDate, author }),
    title: title.slice(0, 1000),
    author: author.slice(0, 300),
    summary: stripHtml(descriptionHtml || contentHtml).slice(0, 4000),
    content: stripHtml(contentHtml),
    content_html: contentHtml.slice(0, 500000),
    url: link.slice(0, 2000),
    image_url: image.slice(0, 2000),
    published_at: published,
  }
}

function channelIcon(channel: Record<string, unknown>, base: string): string {
  const image = channel.image
  const imageObj = asRecord(image)
  const raw =
    (imageObj ? nodeText(imageObj.url) || attr(imageObj, 'resource') || attr(imageObj, 'href') : nodeText(image)) ||
    attr(toArray(channel['itunes:image'])[0], 'href') ||
    ''
  return resolveHttpUrl(raw, base)
}

function parseRss(xml: Record<string, unknown>, finalUrl: string): ParsedFeed {
  const rss = asRecord(toArray(xml.rss)[0])
  const channel = asRecord(rss ? toArray(rss.channel)[0] : null)
  if (!channel) throw new OpenRssError('PARSE_FAILED', 'El feed RSS no tiene un elemento <channel> válido.')

  const rawSite = nodeText(channel.link)
  const siteUrl = resolveHttpUrl(rawSite, finalUrl)

  let selfUrl = ''
  for (const link of toArray(channel['atom:link'])) {
    if (attr(link, 'rel').toLowerCase() === 'self') {
      selfUrl = resolveHttpUrl(attr(link, 'href'), finalUrl)
      if (selfUrl) break
    }
  }

  const base = siteUrl || finalUrl
  const articles: ParsedArticle[] = []
  for (const item of toArray(channel.item)) {
    const mapped = mapRssItem(item, { feedUrl: finalUrl, siteUrl: base })
    if (mapped) articles.push(mapped)
  }

  return {
    title: nodeText(channel.title).slice(0, 300),
    description: stripHtml(nodeText(channel.description)).slice(0, 2000),
    icon: channelIcon(channel, base),
    site_url: siteUrl,
    feed_url: selfUrl || finalUrl,
    articles,
  }
}

function parseRdf(xml: Record<string, unknown>, rdfKey: string, finalUrl: string): ParsedFeed {
  const rdf = asRecord(xml[rdfKey])
  if (!rdf) throw new OpenRssError('PARSE_FAILED', 'El feed RDF no tiene una estructura válida.')
  const channel = asRecord(toArray(rdf.channel)[0])
  if (!channel) throw new OpenRssError('PARSE_FAILED', 'El feed RDF no tiene un elemento <channel> válido.')

  const rawSite = nodeText(channel.link)
  const siteUrl = resolveHttpUrl(rawSite, finalUrl)
  const base = siteUrl || finalUrl

  const articles: ParsedArticle[] = []
  for (const item of toArray(rdf.item)) {
    const mapped = mapRssItem(item, { feedUrl: finalUrl, siteUrl: base })
    if (mapped) articles.push(mapped)
  }

  return {
    title: nodeText(channel.title).slice(0, 300),
    description: stripHtml(nodeText(channel.description)).slice(0, 2000),
    icon: channelIcon(channel, base),
    site_url: siteUrl,
    feed_url: finalUrl,
    articles,
  }
}

function parseAtom(xml: Record<string, unknown>, finalUrl: string): ParsedFeed {
  const feed = asRecord(toArray(xml.feed)[0])
  if (!feed) throw new OpenRssError('PARSE_FAILED', 'El feed Atom no tiene una estructura válida.')

  let siteUrl = ''
  let selfUrl = ''
  for (const link of toArray(feed.link)) {
    const rel = attr(link, 'rel').toLowerCase()
    const href = resolveHttpUrl(attr(link, 'href'), finalUrl)
    if (!href) continue
    if (rel === 'self' && !selfUrl) selfUrl = href
    else if ((rel === 'alternate' || rel === '') && !siteUrl) siteUrl = href
  }

  const base = siteUrl || finalUrl
  const iconRaw = nodeText(feed.icon) || nodeText(feed.logo)
  const icon = resolveHttpUrl(iconRaw, base)

  const articles: ParsedArticle[] = []
  for (const entry of toArray(feed.entry)) {
    const node = asRecord(entry)
    if (!node) continue

    const title = nodeText(node.title)
    const rawId = nodeText(node.id)
    let entryUrl = ''
    let fallbackUrl = ''
    for (const link of toArray(node.link)) {
      const rel = attr(link, 'rel').toLowerCase()
      if (rel === 'enclosure') continue
      const href = resolveHttpUrl(attr(link, 'href'), base)
      if (!href) continue
      if (!fallbackUrl) fallbackUrl = href
      if ((rel === 'alternate' || rel === '') && !entryUrl) entryUrl = href
    }
    const url = entryUrl || fallbackUrl

    let author = ''
    const authors = toArray(node.author)
    for (const a of authors) {
      const authorObj = asRecord(a)
      const name = authorObj ? nodeText(authorObj.name) || nodeText(authorObj) || nodeText(authorObj.email) : nodeText(a)
      if (name) {
        author = name
        break
      }
    }
    if (!author) author = nodeText(node['dc:creator'])

    const contentHtml = nodeText(node.content)
    const summaryHtml = nodeText(node.summary)
    const bodyHtml = contentHtml || summaryHtml
    if (!title && !url && !bodyHtml) continue

    const rawDate = nodeText(node.published) || nodeText(node.updated) || nodeText(node.issued) || nodeText(node.modified)
    const published = parseDate(rawDate)

    const image =
      extractMediaImage(node, base) ||
      extractImageFromHtml(bodyHtml, base) ||
      ''

    articles.push({
      guid: buildGuid(finalUrl, { guid: rawId, link: url, title, published: rawDate, author }),
      title: title.slice(0, 1000),
      author: author.slice(0, 300),
      summary: stripHtml(summaryHtml || bodyHtml).slice(0, 4000),
      content: stripHtml(bodyHtml),
      content_html: bodyHtml.slice(0, 500000),
      url: url.slice(0, 2000),
      image_url: image.slice(0, 2000),
      published_at: published,
    })
  }

  return {
    title: nodeText(feed.title).slice(0, 300),
    description: stripHtml(nodeText(feed.subtitle) || nodeText(feed.tagline)).slice(0, 2000),
    icon,
    site_url: siteUrl,
    feed_url: selfUrl || finalUrl,
    articles,
  }
}

export function parseFeedXml(xml: string, feedUrl: string): ParsedFeed {
  const cleaned = xml.replace(/^\uFEFF/, '').trim()
  if (!cleaned) throw new OpenRssError('PARSE_FAILED', 'El feed está vacío.')

  let parsed: unknown
  try {
    parsed = parser.parse(cleaned)
  } catch (err) {
    throw new OpenRssError('PARSE_FAILED', `No se pudo interpretar el XML del feed: ${errorMessage(err)}`)
  }
  const root = asRecord(parsed)
  if (!root) throw new OpenRssError('PARSE_FAILED', 'El contenido no es un feed RSS, Atom o RDF válido.')

  if (root.rss !== undefined) return parseRss(root, feedUrl)
  if (root.feed !== undefined) return parseAtom(root, feedUrl)
  const rdfKey = Object.keys(root).find((k) => /(^|:)RDF$/i.test(k))
  if (rdfKey) return parseRdf(root, rdfKey, feedUrl)

  throw new OpenRssError('PARSE_FAILED', 'El contenido no es un feed RSS, Atom o RDF válido.')
}

export async function fetchAndParseFeed(url: string): Promise<ParsedFeed> {
  const { text, finalUrl, contentType } = await fetchText(url)
  if (!looksLikeFeed(text)) {
    if (/html/i.test(contentType) || /<html[\s>]/i.test(text.slice(0, 3000))) {
      throw new OpenRssError('PARSE_FAILED', 'La URL es una página web, no un feed RSS/Atom. Prueba con la URL del feed o usa el autodescubrimiento.')
    }
    throw new OpenRssError('PARSE_FAILED', 'La URL no devuelve un feed RSS/Atom válido.')
  }
  return parseFeedXml(text, finalUrl)
}

function parseHtmlLinkTag(attrs: string): Record<string, string> {
  const result: Record<string, string> = {}
  const re = /([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g
  let m: RegExpExecArray | null
  while ((m = re.exec(attrs)) !== null) {
    const value = m[2] ?? m[3] ?? m[4] ?? ''
    result[m[1].toLowerCase()] = decodeEntities(value)
  }
  return result
}

function extractFeedLinks(html: string, baseUrl: string): DiscoveredFeed[] {
  const candidates: DiscoveredFeed[] = []
  const seen = new Set<string>()
  const linkRe = /<link\b([^>]*)>/gi
  let match: RegExpExecArray | null
  while ((match = linkRe.exec(html)) !== null) {
    const attrs = parseHtmlLinkTag(match[1])
    const rels = (attrs.rel || '').toLowerCase().split(/\s+/)
    if (!rels.includes('alternate')) continue
    const type = (attrs.type || '').toLowerCase()
    if (!/(rss|atom|rdf|xml)/.test(type)) continue
    const href = resolveHttpUrl(attrs.href || '', baseUrl)
    if (!href || seen.has(href)) continue
    seen.add(href)
    const kind = type.includes('atom') ? 'atom' : type.includes('rdf') ? 'rdf' : type.includes('rss') ? 'rss' : 'xml'
    candidates.push({ title: (attrs.title || '').trim(), url: href, type: kind })
  }
  const rank = (t: string): number => (t === 'rss' || t === 'atom' ? 0 : t === 'rdf' ? 1 : 2)
  candidates.sort((a, b) => rank(a.type) - rank(b.type))
  return candidates
}

export async function discoverFeeds(inputUrl: string): Promise<DiscoveryResult> {
  const normalized = normalizeUrl(inputUrl)
  const { text, finalUrl, contentType } = await fetchText(normalized)

  if (looksLikeFeed(text)) {
    const parsed = parseFeedXml(text, finalUrl)
    return { kind: 'feed', feedUrl: finalUrl, title: parsed.title }
  }

  if (!/html/i.test(contentType) && contentType && !/xml|text\/plain/i.test(contentType)) {
    throw new OpenRssError('NO_FEED_FOUND', 'La URL no parece una página web ni un feed RSS/Atom.')
  }

  const candidates = extractFeedLinks(text, finalUrl)
  if (candidates.length === 0) {
    throw new OpenRssError('NO_FEED_FOUND', 'No se encontró ningún feed RSS/Atom en esa página.')
  }
  return { kind: 'candidates', candidates }
}

function safeNormalize(value: string): string {
  try {
    return normalizeUrl(value)
  } catch {
    return ''
  }
}

export function parseOpml(opml: string): OpmlFeed[] {
  const cleaned = (opml ?? '').replace(/^\uFEFF/, '').trim()
  if (!cleaned) throw new OpenRssError('PARSE_FAILED', 'El archivo OPML está vacío.')

  let parsed: unknown
  try {
    parsed = opmlParser.parse(cleaned)
  } catch (err) {
    throw new OpenRssError('PARSE_FAILED', `El archivo OPML no es XML válido: ${errorMessage(err)}`)
  }
  const root = asRecord(parsed)
  const opmlNode = root ? asRecord(toArray(root.opml)[0]) : null
  if (!opmlNode) throw new OpenRssError('PARSE_FAILED', 'El archivo no tiene una raíz <opml> válida.')
  const body = asRecord(toArray(opmlNode.body)[0])
  if (!body) return []

  const feeds: OpmlFeed[] = []
  const seen = new Set<string>()

  const walk = (nodes: unknown, category: string | null): void => {
    for (const raw of toArray(nodes)) {
      const node = asRecord(raw)
      if (!node) continue
      const label = (attr(node, 'text') || attr(node, 'title')).trim()
      const xmlUrlRaw = attr(node, 'xmlUrl') || attr(node, 'xmlurl')
      const htmlUrlRaw = attr(node, 'htmlUrl') || attr(node, 'htmlurl')
      const children = node.outline

      if (xmlUrlRaw) {
        const feedUrl = safeNormalize(xmlUrlRaw)
        if (!feedUrl || seen.has(feedUrl)) continue
        seen.add(feedUrl)
        const htmlUrl = htmlUrlRaw ? safeNormalize(htmlUrlRaw) : ''
        feeds.push({
          title: label || feedUrl,
          url: htmlUrl || feedUrl,
          feed_url: feedUrl,
          category: category && category.trim() ? category.trim() : null,
        })
        continue
      }

      if (children !== undefined) {
        const nextCategory = label || category
        walk(children, nextCategory)
      }
    }
  }

  walk(body.outline, null)
  return feeds
}

function stripInvalidXmlChars(value: string): string {
  let out = ''
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0
    if (code === 0x09 || code === 0x0a || code === 0x0d || (code >= 0x20 && code !== 0x7f)) {
      out += char
    }
  }
  return out
}

function escapeXml(value: string): string {
  return stripInvalidXmlChars(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export function generateOpml(feeds: OpmlFeed[]): string {
  const categoryNames = [...new Set(feeds.map((f) => (f.category ?? '').trim()).filter((c) => c.length > 0))].sort((a, b) =>
    a.localeCompare(b, 'es', { sensitivity: 'base' })
  )

  const outlineForFeed = (feed: OpmlFeed): string => {
    const xmlUrl = feed.feed_url || feed.url
    const htmlUrl = feed.url || xmlUrl
    const title = feed.title || xmlUrl
    return `      <outline type="rss" text="${escapeXml(title)}" title="${escapeXml(title)}" xmlUrl="${escapeXml(xmlUrl)}" htmlUrl="${escapeXml(htmlUrl)}"/>\n`
  }

  let outlines = ''
  for (const category of categoryNames) {
    outlines += `    <outline text="${escapeXml(category)}" title="${escapeXml(category)}">\n`
    for (const feed of feeds) {
      if ((feed.category ?? '').trim() === category) outlines += outlineForFeed(feed)
    }
    outlines += '    </outline>\n'
  }
  for (const feed of feeds) {
    if (!(feed.category ?? '').trim()) outlines += outlineForFeed(feed)
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <head>
    <title>OpenRSS Feeds</title>
  </head>
  <body>
${outlines}  </body>
</opml>
`
}
