import type { Article } from '../types/cms';

/**
 * Optional browser-compatible RSS/JSON wire loader.
 * On Firebase Hosting Spark (no Express proxy), this stays gracefully disabled unless
 * a CORS-enabled HTTPS JSON feed URL is configured via VITE_RSS_FEED_URL.
 * Never fabricates or mocks articles.
 */
export async function fetchOptionalCorsRssArticles(
  signal?: AbortSignal
): Promise<Article[]> {
  const rawUrl = (import.meta.env.VITE_RSS_FEED_URL as string | undefined)?.trim();
  if (!rawUrl) return [];

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
    if (parsedUrl.protocol !== 'https:') return [];
  } catch {
    return [];
  }

  try {
    const res = await fetch(parsedUrl.toString(), {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const payload = (await res.json()) as {
      items?: Array<{
        id?: string;
        title?: string;
        summary?: string;
        category?: string;
        location?: string;
        source?: string;
        publishedAt?: string;
        url?: string;
      }>;
    };
    if (!Array.isArray(payload.items)) return [];

    return payload.items
      .filter((item) => typeof item.title === 'string' && item.title.trim().length >= 5)
      .slice(0, 8)
      .map((item, idx) => {
        const safeId = `rss-${(item.id || String(idx)).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32)}`;
        const summary = (item.summary || item.title || '').trim().slice(0, 480);
        return {
          id: safeId,
          slug: safeId,
          title: item.title!.trim().slice(0, 220),
          subheadline: summary,
          summary,
          content: [summary],
          category: item.category || 'desh',
          location: item.location || 'भारत',
          authorName: item.source || 'बाहरी न्यूज़ वायर',
          source: item.source || 'RSS वायर',
          tags: ['ताज़ा अपडेट'],
          references: item.url ? [item.url] : undefined,
          status: 'published',
          isFeatured: false,
          isBreaking: false,
          isTrending: false,
          isPinned: false,
          isEditorPick: false,
          isVideo: false,
          views: 1,
          readMinutes: 2,
          publishedAt: item.publishedAt || new Date().toISOString(),
        };
      });
  } catch {
    return [];
  }
}
