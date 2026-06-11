import https from 'https'
import http from 'http'
import { URL } from 'url'

const MAX_BODY_SIZE = 10 * 1024 * 1024

export interface ParsedFeed {
  title: string
  description: string
  icon: string
  feed_url: string
  articles: ParsedArticle[]
}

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

function fetchUrl(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url)
    const client = parsed.protocol === 'https:' ? https : http
    const req = client.get(url, {
      headers: {
        'User-Agent': 'OpenRSS/1.0',
        'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml',
      },
      timeout: 15000,
    }, (res) => {
      if ((res.statusCode === 301 || res.statusCode === 302 || res.statusCode === 303 || res.statusCode === 307 || res.statusCode === 308) && res.headers.location) {
        res.resume()
        return resolve(fetchUrl(new URL(res.headers.location, url).href))
      }
      if (res.statusCode && res.statusCode >= 400) {
        reject(new Error(`HTTP ${res.statusCode}`))
        return
      }
      let data = ''
      let size = 0
      res.setEncoding('utf8')
      res.on('data', (chunk: string) => {
        size += chunk.length
        if (size > MAX_BODY_SIZE) {
          req.destroy()
          reject(new Error('Response too large'))
          return
        }
        data += chunk
      })
      res.on('end', () => resolve(data))
    })
    req.on('error', reject)
    req.on('timeout', () => { req.destroy(); reject(new Error('Request timeout')) })
  })
}

function extractTag(text: string, tag: string, attr?: string): string {
  const regex = new RegExp(`<([a-zA-Z0-9_]+:)?${tag}([^>]*)>([\\s\\S]*?)<\\/([a-zA-Z0-9_]+:)?${tag}>`, 'i')
  const match = text.match(regex)
  if (!match) {
    const selfClosing = new RegExp(`<([a-zA-Z0-9_]+:)?${tag}([^>]*)\\/\\s*>`, 'i')
    const scMatch = text.match(selfClosing)
    if (!scMatch) return ''
    if (attr) {
      const attrMatch = scMatch[2].match(new RegExp(`${attr}\\s*=\\s*["']([^"']*)["']`, 'i'))
      return attrMatch ? attrMatch[1] : ''
    }
    return ''
  }
  if (attr) {
    const attrMatch = match[2].match(new RegExp(`${attr}\\s*=\\s*["']([^"']*)["']`, 'i'))
    return attrMatch ? attrMatch[1] : ''
  }
  return cleanXml(match[3].trim())
}

function extractAllTags(text: string, tag: string): string[] {
  const regex = new RegExp(`<([a-zA-Z0-9_]+:)?${tag}([^>]*)>([\\s\\S]*?)<\\/([a-zA-Z0-9_]+:)?${tag}>`, 'gi')
  const results: string[] = []
  let match
  while ((match = regex.exec(text)) !== null) {
    results.push(match[3].trim())
  }
  return results
}

function cleanXml(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, '/')
    .trim()
}

function formatDate(dateStr: string): string {
  if (!dateStr) return ''
  try {
    const date = new Date(dateStr)
    return isNaN(date.getTime()) ? '' : date.toISOString()
  } catch {
    return ''
  }
}

function stripHtml(text: string): string {
  return text.replace(/<[^>]*>/g, '').trim()
}

function extractImageFromItem(item: string): string {
  const enclosureMatch = item.match(/<enclosure[^>]*\/?\s*>/i)
  if (enclosureMatch) {
    const typeMatch = enclosureMatch[0].match(/type\s*=\s*["']([^"']*)["']/i)
    if (typeMatch && typeMatch[1].startsWith('image/')) {
      const urlMatch = enclosureMatch[0].match(/url\s*=\s*["']([^"']*)["']/i)
      if (urlMatch) return urlMatch[1]
    }
  }

  const mediaContent = item.match(/<media:content[^>]*\/?\s*>/i)
  if (mediaContent) {
    const typeMatch = mediaContent[0].match(/type\s*=\s*["']([^"']*)["']/i)
    if (!typeMatch || typeMatch[1].startsWith('image/')) {
      const urlMatch = mediaContent[0].match(/url\s*=\s*["']([^"']*)["']/i)
      if (urlMatch) return urlMatch[1]
    }
  }

  const mediaThumb = item.match(/<media:thumbnail[^>]*url\s*=\s*["']([^"']*)["'][^>]*\/?\s*>/i)
  if (mediaThumb) return mediaThumb[1]

  const contentEncoded = extractTag(item, 'content:encoded') || extractTag(item, 'description')
  if (contentEncoded) {
    const imgMatch = contentEncoded.match(/<img[^>]*src\s*=\s*["']([^"']*)["'][^>]*\/?\s*>/i)
    if (imgMatch) return imgMatch[1]
  }

  return ''
}

function extractRssImageUrl(ch: string): string {
  const imageBlock = ch.match(/<image[^>]*>([\s\S]*?)<\/image>/i)
  if (imageBlock) {
    const urlMatch = imageBlock[1].match(/<url[^>]*>([\s\S]*?)<\/url>/i)
    if (urlMatch) return cleanXml(urlMatch[1])
  }
  return ''
}

function parseRSS(xml: string): ParsedFeed | null {
  const channel = xml.match(/<channel[^>]*>([\s\S]*)<\/channel>/i)
  if (!channel) return null

  const ch = channel[1]
  const title = extractTag(ch, 'title')
  const description = extractTag(ch, 'description')
  const imageUrl = extractRssImageUrl(ch)
  const feedUrl = extractTag(ch, 'link')

  const items = extractAllTags(ch, 'item')
  const articles: ParsedArticle[] = items.map(item => {
    const contentEncoded = extractTag(item, 'content:encoded')
    const description_text = extractTag(item, 'description')

    return {
      guid: extractTag(item, 'guid') || extractTag(item, 'link') || `auto-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      title: extractTag(item, 'title'),
      author: extractTag(item, 'author') || extractTag(item, 'dc:creator'),
      summary: stripHtml(description_text),
      content: contentEncoded,
      content_html: contentEncoded || description_text,
      url: extractTag(item, 'link'),
      image_url: extractImageFromItem(item),
      published_at: formatDate(extractTag(item, 'pubDate') || extractTag(item, 'dc:date')),
    }
  })

  return { title, description, icon: imageUrl, feed_url: feedUrl, articles }
}

function parseAtom(xml: string): ParsedFeed | null {
  const feedMatch = xml.match(/<feed[^>]*>([\s\S]*)<\/feed>/i)
  if (!feedMatch) return null

  const feed = feedMatch[1]
  const title = extractTag(feed, 'title')
  const subtitle = extractTag(feed, 'subtitle')
  const icon = extractTag(feed, 'icon') || extractTag(feed, 'logo')

  let feedUrl = ''
  const linkRegex = /<link[^>]*\/?\s*>/gi
  let linkMatch
  while ((linkMatch = linkRegex.exec(feed)) !== null) {
    const relMatch = linkMatch[0].match(/rel\s*=\s*["']([^"']*)["']/i)
    if (relMatch && relMatch[1] === 'self') {
      const hrefMatch = linkMatch[0].match(/href\s*=\s*["']([^"']*)["']/i)
      if (hrefMatch) feedUrl = hrefMatch[1]
    }
  }

  const entries = extractAllTags(feed, 'entry')
  const articles: ParsedArticle[] = entries.map(entry => {
    let entryUrl = ''
    const entryLinkRegex = /<link[^>]*\/?\s*>/gi
    let entryLinkMatch
    while ((entryLinkMatch = entryLinkRegex.exec(entry)) !== null) {
      const relMatch = entryLinkMatch[0].match(/rel\s*=\s*["']([^"']*)["']/i)
      if (!relMatch || relMatch[1] === 'alternate' || relMatch[1] === '') {
        const hrefMatch = entryLinkMatch[0].match(/href\s*=\s*["']([^"']*)["']/i)
        if (hrefMatch) entryUrl = hrefMatch[1]
      }
    }

    const contentHtml = extractTag(entry, 'content')
    const summaryText = extractTag(entry, 'summary')

    let image_url = ''
    if (contentHtml) {
      const imgMatch = contentHtml.match(/<img[^>]*src\s*=\s*["']([^"']*)["'][^>]*\/?\s*>/i)
      if (imgMatch) image_url = imgMatch[1]
    }

    const author = extractAllTags(entry, 'author').map(a => extractTag(a, 'name'))[0] || ''

    return {
      guid: extractTag(entry, 'id') || entryUrl || `auto-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      title: extractTag(entry, 'title'),
      author,
      summary: stripHtml(summaryText),
      content: contentHtml,
      content_html: contentHtml || summaryText,
      url: entryUrl,
      image_url,
      published_at: formatDate(extractTag(entry, 'published') || extractTag(entry, 'updated')),
    }
  })

  return { title, description: subtitle, icon, feed_url: feedUrl, articles }
}

export async function fetchAndParseFeed(url: string): Promise<ParsedFeed> {
  const xml = await fetchUrl(url)

  if (/<rss[\s>]/i.test(xml) || /<rdf:RDF[\s>]/i.test(xml)) {
    const result = parseRSS(xml)
    if (result) return result
  }

  if (/<feed[\s>]/i.test(xml)) {
    const result = parseAtom(xml)
    if (result) return result
  }

  const rssResult = parseRSS(xml)
  if (rssResult) return rssResult

  const atomResult = parseAtom(xml)
  if (atomResult) return atomResult

  throw new Error('No se pudo parsear el feed. Verifica que la URL sea un feed RSS/Atom válido.')
}

export function generateOpml(feeds: { title: string; url: string; feed_url: string | null; category: string | null }[]): string {
  const categories = [...new Set(feeds.filter(f => f.category).map(f => f.category as string))].sort()
  const uncategorized = feeds.filter(f => !f.category)

  let outlines = ''

  for (const cat of categories) {
    outlines += `    <outline text="${escapeXml(cat)}" title="${escapeXml(cat)}">\n`
    for (const feed of feeds.filter(f => f.category === cat)) {
      outlines += `      <outline type="rss" text="${escapeXml(feed.title)}" title="${escapeXml(feed.title)}" xmlUrl="${escapeXml(feed.feed_url || feed.url)}" htmlUrl="${escapeXml(feed.url)}"/>\n`
    }
    outlines += `    </outline>\n`
  }

  for (const feed of uncategorized) {
    outlines += `    <outline type="rss" text="${escapeXml(feed.title)}" title="${escapeXml(feed.title)}" xmlUrl="${escapeXml(feed.feed_url || feed.url)}" htmlUrl="${escapeXml(feed.url)}"/>\n`
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<opml version="1.0">
  <head>
    <title>OpenRSS Feeds</title>
  </head>
  <body>
${outlines}  </body>
</opml>`
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

export function parseOpml(opml: string): { title: string; url: string; feed_url: string; category: string | null }[] {
  const feeds: { title: string; url: string; feed_url: string; category: string | null }[] = []

  let currentCategory: string | null = null

  const outlineRegex = /<outline([^>]*)>/gi
  let match
  while ((match = outlineRegex.exec(opml)) !== null) {
    const attrs = match[1]

    const text = extractAttr(attrs, 'text') || extractAttr(attrs, 'title') || ''
    const xmlUrl = extractAttr(attrs, 'xmlUrl')
    const htmlUrl = extractAttr(attrs, 'htmlUrl')
    const type = extractAttr(attrs, 'type')

    if (xmlUrl) {
      feeds.push({
        title: text,
        url: htmlUrl || xmlUrl,
        feed_url: xmlUrl,
        category: currentCategory,
      })
    } else if (!type && text) {
      currentCategory = text
    }
  }

  return feeds
}

function extractAttr(attrs: string, name: string): string {
  const match = attrs.match(new RegExp(`${name}\\s*=\\s*["']([^"']*)["']`, 'i'))
  return match ? match[1] : ''
}
