// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import { useEffect, useMemo, useRef, useState } from 'react'
import DOMPurify from 'dompurify'
import type { Article } from '../../shared/types'
import { useI18n } from '../i18n'
import { formatLongDate } from '../utils'
import {
  BookmarkIcon,
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  EyeOffIcon,
  FileTextIcon,
  StarIcon,
} from './Icons'

const ALLOWED_TAGS = [
  'p',
  'br',
  'a',
  'img',
  'h1',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'blockquote',
  'pre',
  'code',
  'strong',
  'em',
  'b',
  'i',
  'figure',
  'figcaption',
  'hr',
  'span',
  'div',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'sup',
  'sub',
  'del',
]

const ALLOWED_ATTR = ['href', 'src', 'alt', 'title', 'width', 'height']

interface ArticleViewerProps {
  article: Article | null
  feedTitle: string | null
  fontSize: number
  minFontSize: number
  maxFontSize: number
  onToggleRead: (article: Article) => void
  onToggleFavorite: (article: Article) => void
  onToggleSaved: (article: Article) => void
  onFontDecrease: () => void
  onFontIncrease: () => void
  onCopyLink: (article: Article) => void
}

export default function ArticleViewer({
  article,
  feedTitle,
  fontSize,
  minFontSize,
  maxFontSize,
  onToggleRead,
  onToggleFavorite,
  onToggleSaved,
  onFontDecrease,
  onFontIncrease,
  onCopyLink,
}: ArticleViewerProps) {
  const { t, language } = useI18n()
  const htmlSource = article?.content_html ?? ''
  const sanitizedHtml = useMemo(() => {
    if (!htmlSource) return ''
    return DOMPurify.sanitize(htmlSource, {
      ALLOWED_TAGS,
      ALLOWED_ATTR,
      ALLOW_DATA_ATTR: false,
      ALLOW_ARIA_ATTR: false,
      FORBID_TAGS: ['style', 'script', 'iframe', 'form', 'input', 'object', 'embed', 'svg', 'math'],
      FORBID_ATTR: ['style', 'srcset', 'onerror', 'onclick', 'onload'],
    })
  }, [htmlSource])

  const contentRef = useRef<HTMLDivElement>(null)
  const [heroBroken, setHeroBroken] = useState(false)

  useEffect(() => {
    setHeroBroken(false)
  }, [article?.id, article?.image_url])

  useEffect(() => {
    const root = contentRef.current
    if (!root) return
    const base = article?.url || undefined

    root.querySelectorAll('img').forEach((img) => {
      const rawSrc = img.getAttribute('src')?.trim() ?? ''
      if (!rawSrc) {
        img.classList.add('hidden')
        return
      }
      if (!/^(https?:|data:image\/)/i.test(rawSrc)) {
        let resolved: string
        try {
          resolved = base ? new URL(rawSrc, base).href : ''
        } catch {
          resolved = ''
        }
        if (!/^https?:\/\//i.test(resolved)) {
          img.classList.add('hidden')
          return
        }
        img.setAttribute('src', resolved)
      }
      const hideBroken = () => img.classList.add('hidden')
      img.addEventListener('error', hideBroken, { once: true })
      img.setAttribute('loading', 'lazy')
      if (img.complete && img.naturalWidth === 0) hideBroken()
    })

    root.querySelectorAll('a').forEach((link) => {
      const rawHref = link.getAttribute('href')?.trim() ?? ''
      if (!rawHref) {
        link.removeAttribute('href')
        return
      }
      let resolved = rawHref
      if (!/^(https?:|mailto:)/i.test(rawHref)) {
        try {
          resolved = base ? new URL(rawHref, base).href : ''
        } catch {
          resolved = ''
        }
        if (!/^https?:\/\//i.test(resolved)) {
          link.removeAttribute('href')
          return
        }
        link.setAttribute('href', resolved)
      }
      if (/^https?:/i.test(resolved)) {
        link.setAttribute('target', '_blank')
        link.setAttribute('rel', 'noopener noreferrer')
      }
    })
  }, [sanitizedHtml, article?.url, article?.id])

  if (!article) {
    return (
      <div className="flex-1 min-w-0 h-full flex flex-col items-center justify-center bg-app-bg text-app-subtle px-6 text-center">
        <FileTextIcon className="w-16 h-16 mb-4 opacity-30" />
        <p className="text-base font-medium text-app-muted">{t('viewer.selectArticle')}</p>
        <p className="text-sm mt-1">{t('viewer.emptyHint')}</p>
      </div>
    )
  }

  const isRead = Boolean(article.is_read)
  const isFavorite = Boolean(article.is_favorite)
  const isSaved = Boolean(article.is_saved)
  const hasHtml = Boolean(article.content_html && sanitizedHtml.trim())

  return (
    <div className="flex-1 min-w-0 h-full flex flex-col bg-app-bg">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-app-border shrink-0">
        <div className="flex items-center gap-2 text-xs text-app-subtle min-w-0 flex-1">
          <span className="truncate max-w-[12rem] font-medium text-app-muted">{feedTitle || 'Feed'}</span>
          {article.author && (
            <>
              <span className="shrink-0">·</span>
              <span className="truncate max-w-[10rem]">{article.author}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onToggleRead(article)}
            className={`btn-icon ${isRead ? 'text-app-muted hover:text-app-text' : 'text-accent hover:text-accent-hover'}`}
            title={isRead ? t('viewer.markUnreadTitle') : t('viewer.markReadTitle')}
            aria-label={isRead ? t('viewer.markUnreadAria') : t('viewer.markReadAria')}
          >
            {isRead ? <EyeOffIcon className="w-[18px] h-[18px]" /> : <CheckIcon className="w-[18px] h-[18px]" />}
          </button>
          <button
            type="button"
            onClick={() => onToggleFavorite(article)}
            className={`btn-icon ${isFavorite ? 'text-accent hover:text-accent-hover' : 'text-app-muted hover:text-accent'}`}
            title={isFavorite ? t('viewer.removeFavoriteTitle') : t('viewer.addFavoriteTitle')}
            aria-label={isFavorite ? t('viewer.removeFavoriteAria') : t('viewer.addFavoriteAria')}
          >
            <StarIcon className="w-[18px] h-[18px]" filled={isFavorite} />
          </button>
          <button
            type="button"
            onClick={() => onToggleSaved(article)}
            className={`btn-icon ${isSaved ? 'text-accent hover:text-accent-hover' : 'text-app-muted hover:text-accent'}`}
            title={isSaved ? t('viewer.removeSavedTitle') : t('viewer.saveForLaterTitle')}
            aria-label={isSaved ? t('viewer.removeSavedAria') : t('viewer.saveForLaterAria')}
          >
            <BookmarkIcon className="w-[18px] h-[18px]" filled={isSaved} />
          </button>

          <span className="w-px h-5 bg-app-border mx-1" aria-hidden="true" />

          <button
            type="button"
            onClick={onFontDecrease}
            disabled={fontSize <= minFontSize}
            className="px-1.5 py-1 rounded-md text-xs font-semibold text-app-muted hover:text-app-text hover:bg-app-hover transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            title={t('viewer.decreaseFontTitle')}
            aria-label={t('viewer.decreaseFontTitle')}
          >
            A−
          </button>
          <button
            type="button"
            onClick={onFontIncrease}
            disabled={fontSize >= maxFontSize}
            className="px-1.5 py-1 rounded-md text-xs font-semibold text-app-muted hover:text-app-text hover:bg-app-hover transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            title={t('viewer.increaseFontTitle')}
            aria-label={t('viewer.increaseFontTitle')}
          >
            A+
          </button>

          {article.url && (
            <>
              <span className="w-px h-5 bg-app-border mx-1" aria-hidden="true" />
              <button
                type="button"
                onClick={() => onCopyLink(article)}
                className="btn-icon text-app-muted hover:text-app-text"
                title={t('viewer.copyLinkTitle')}
                aria-label={t('viewer.copyLinkAria')}
              >
                <CopyIcon className="w-[18px] h-[18px]" />
              </button>
              <a
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-icon text-app-muted hover:text-accent inline-flex"
                title={t('viewer.openInBrowserTitle')}
                aria-label={t('viewer.openInBrowserAria')}
              >
                <ExternalLinkIcon className="w-[18px] h-[18px]" />
              </a>
            </>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <article className="max-w-3xl mx-auto w-full px-6 py-6">
          <h1 className="text-2xl font-bold text-app-text leading-tight mb-2">{article.title}</h1>
          {article.published_at && (
            <p className="text-xs text-app-subtle mb-5">
              {formatLongDate(article.published_at, language)}
              {article.author ? ` · ${article.author}` : ''}
            </p>
          )}

          {article.image_url && !heroBroken && (
            <div className="mb-6 rounded-xl overflow-hidden border border-app-border bg-app-surface">
              <img
                src={article.image_url}
                alt=""
                className="w-full h-auto max-h-96 object-cover"
                onError={() => setHeroBroken(true)}
              />
            </div>
          )}

          {hasHtml ? (
            <div
              ref={contentRef}
              className="article-content"
              style={{ fontSize: `${fontSize}px` }}
              dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
            />
          ) : article.content ? (
            <div
              className="article-content whitespace-pre-wrap"
              style={{ fontSize: `${fontSize}px` }}
            >
              {article.content}
            </div>
          ) : article.summary ? (
            <p className="article-content whitespace-pre-wrap" style={{ fontSize: `${fontSize}px` }}>
              {article.summary}
            </p>
          ) : (
            <div className="rounded-xl border border-app-border bg-app-surface p-5 text-sm text-app-muted">
              {t('viewer.noContent')}
              {article.url && (
                <>
                  {' '}
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-accent hover:text-accent-hover underline underline-offset-2"
                  >
                    {t('viewer.openInBrowserLink')}
                  </a>
                </>
              )}
            </div>
          )}
        </article>
      </div>
    </div>
  )
}
