import type { Article, Feed } from '../App'

interface Props {
  article: Article | null
  onToggleFavorite: (id: number) => void
  onToggleSaved: (id: number) => void
  feeds: Feed[]
}

export default function ArticleViewer({ article, onToggleFavorite, onToggleSaved, feeds }: Props) {
  if (!article) {
    return (
      <div className="flex-1 h-full flex flex-col items-center justify-center text-gray-600">
        <svg className="w-20 h-20 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={0.5} d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
        </svg>
        <p className="text-lg font-medium">Selecciona un artículo</p>
        <p className="text-sm mt-1">Usa J/K para navegar, F para favoritos</p>
      </div>
    )
  }

  const feed = feeds.find(f => f.id === article.feed_id)
  const sourceHtml = article.content_html || article.content || ''

  return (
    <div className="flex-1 h-full flex flex-col bg-[#0f0f1a]">
      <div className="flex items-center justify-between px-6 py-3 border-b border-white/5">
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <span>{feed?.title || 'Feed'}</span>
          {article.author && (
            <>
              <span>·</span>
              <span>{article.author}</span>
            </>
          )}
          {article.published_at && (
            <>
              <span>·</span>
              <span>{new Date(article.published_at).toLocaleDateString('es', {
                weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
              })}</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => onToggleFavorite(article.id)}
            className={`btn-icon ${article.is_favorite ? 'text-accent' : 'text-gray-500 hover:text-accent'}`}
            title={article.is_favorite ? 'Quitar de favoritos' : 'Añadir a favoritos (F)'}
          >
            <svg className="w-5 h-5" fill={article.is_favorite ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
            </svg>
          </button>
          <button
            onClick={() => onToggleSaved(article.id)}
            className={`btn-icon ${article.is_saved ? 'text-accent' : 'text-gray-500 hover:text-accent'}`}
            title={article.is_saved ? 'Quitar de leer más tarde' : 'Guardar para después'}
          >
            <svg className="w-5 h-5" fill={article.is_saved ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
            </svg>
          </button>
          {article.url && (
            <a
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-icon text-gray-500 hover:text-accent"
              title="Abrir en navegador"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </a>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-8 py-6 max-w-4xl mx-auto w-full">
        <h1 className="text-2xl font-bold text-white leading-tight mb-4">{article.title}</h1>

        {article.image_url && (
          <div className="mb-6 rounded-xl overflow-hidden">
            <img src={article.image_url} alt="" className="w-full h-auto max-h-96 object-cover" />
          </div>
        )}

        <div
          className="prose prose-invert max-w-none text-gray-300 leading-relaxed text-base space-y-4
            prose-headings:text-white prose-headings:font-semibold
            prose-a:text-accent prose-a:no-underline hover:prose-a:underline
            prose-strong:text-white
            prose-code:text-gray-300 prose-code:bg-white/5 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded
            prose-pre:bg-white/5 prose-pre:border prose-pre:border-white/10
            prose-img:rounded-xl prose-img:my-6
            prose-blockquote:border-l-accent prose-blockquote:text-gray-400"
          dangerouslySetInnerHTML={{ __html: sourceHtml }}
        />
      </div>
    </div>
  )
}
