import { useEffect, useMemo, useState } from 'react';
import { sanitizePageData } from '@/lib/pageDataSanitizer';
import type { ManagedPage } from '@/content/pageTypes';
import type { PageTextOverrides } from '@/lib/pageOverrides';
import {
  DRAFT_DIRTY_STORAGE_KEY,
  DRAFT_UPDATED_AT_STORAGE_KEY,
  SERVER_PUBLISHED_AT_KEY,
  SERVER_PUBLISHED_VERSION_KEY,
} from '@/lib/contentDraft';

let cachedPublishedPageData: Record<string, unknown> | null = null;
let cachedPublishedSiteContent: Record<string, unknown> | null = null;
let cachedPublishedPages: ManagedPage[] | null = null;
let cachedPublishedPageText: PageTextOverrides | null = null;
let cachedPublishedVersion: string | null = null;
let lastFetchedAt = 0;
let listenersAttached = false;
let inFlightPromise: Promise<{
  pageData: Record<string, unknown> | null;
  siteContent: Record<string, unknown> | null;
  pages: ManagedPage[] | null;
  pageText: PageTextOverrides | null;
}> | null = null;

export const invalidatePublishedPageDataCache = () => {
  cachedPublishedPageData = null;
  cachedPublishedSiteContent = null;
  cachedPublishedPages = null;
  cachedPublishedPageText = null;
  cachedPublishedVersion = null;
  lastFetchedAt = 0;
  inFlightPromise = null;
};

export const setPublishedPageDataCache = (raw: unknown) => {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    cachedPublishedPageData = sanitizePageData(raw);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('lfjp_published_data_loaded', { detail: cachedPublishedPageData })
      );
    }
  }
};

export const setPublishedSiteContentCache = (raw: unknown) => {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    cachedPublishedSiteContent = raw as Record<string, unknown>;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('lfjp_published_site_content_loaded', { detail: cachedPublishedSiteContent })
      );
    }
  }
};

export const setPublishedPagesCache = (raw: unknown) => {
  if (Array.isArray(raw)) {
    cachedPublishedPages = raw as ManagedPage[];
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('lfjp_published_pages_loaded', { detail: cachedPublishedPages })
      );
    }
  }
};

export const setPublishedPageTextCache = (raw: unknown) => {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    cachedPublishedPageText = raw as PageTextOverrides;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('lfjp_published_page_text_loaded', { detail: cachedPublishedPageText })
      );
    }
  }
};

const syncPublishedSnapshotAcrossBrowsers = (
  nextPageData: Record<string, unknown> | null,
  nextSiteContent: Record<string, unknown> | null,
  nextPages: ManagedPage[] | null,
  nextPageText: PageTextOverrides | null,
  version: string | null,
  publishedAt: number | null
) => {
  if (typeof window === 'undefined' || !version) return;
  try {
    const prevVersion = window.localStorage.getItem(SERVER_PUBLISHED_VERSION_KEY);
    const isDirty = window.localStorage.getItem(DRAFT_DIRTY_STORAGE_KEY) === '1';
    const localUpdatedAt = Number(window.localStorage.getItem(DRAFT_UPDATED_AT_STORAGE_KEY) || '0');
    const serverChanged = version !== prevVersion;
    const serverStrictlyNewer =
      typeof publishedAt === 'number' && Number.isFinite(publishedAt) && publishedAt > localUpdatedAt;

    if (serverChanged && (!isDirty || !prevVersion || serverStrictlyNewer)) {
      const hasAnyStoredDraft = Boolean(
        window.localStorage.getItem('lfjp-admin-page-data-draft') ||
          window.localStorage.getItem('lfjp-admin-draft') ||
          window.localStorage.getItem('lfjp-admin-pages-draft') ||
          window.localStorage.getItem('lfjp-admin-page-text-draft')
      );

      if (hasAnyStoredDraft) {
        if (nextPageData) {
          window.localStorage.setItem('lfjp-admin-page-data-draft', JSON.stringify(nextPageData, null, 2));
          window.dispatchEvent(
            new CustomEvent('lfjp_page_data_changed', {
              detail: { ...nextPageData, source: 'published_sync' },
            })
          );
        }
        if (nextSiteContent) {
          window.localStorage.setItem('lfjp-admin-draft', JSON.stringify(nextSiteContent, null, 2));
          window.dispatchEvent(
            new CustomEvent('lfjp_site_content_changed', { detail: nextSiteContent })
          );
        }
        if (nextPages) {
          window.localStorage.setItem('lfjp-admin-pages-draft', JSON.stringify({ pages: nextPages }, null, 2));
          window.dispatchEvent(
            new CustomEvent('lfjp_pages_changed', { detail: nextPages })
          );
        }
        if (nextPageText) {
          window.localStorage.setItem('lfjp-admin-page-text-draft', JSON.stringify(nextPageText, null, 2));
        }
        window.dispatchEvent(new Event('storage'));
      }

      window.localStorage.setItem(SERVER_PUBLISHED_VERSION_KEY, version);
      if (typeof publishedAt === 'number' && Number.isFinite(publishedAt)) {
        window.localStorage.setItem(SERVER_PUBLISHED_AT_KEY, String(publishedAt));
      }
      window.localStorage.setItem(DRAFT_DIRTY_STORAGE_KEY, '0');
    } else if (!prevVersion) {
      window.localStorage.setItem(SERVER_PUBLISHED_VERSION_KEY, version);
      if (typeof publishedAt === 'number' && Number.isFinite(publishedAt)) {
        window.localStorage.setItem(SERVER_PUBLISHED_AT_KEY, String(publishedAt));
      }
    }
  } catch {
    // ignore storage access errors
  }
};

const fetchPublishedWithRetry = async (): Promise<Response | null> => {
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(`/api/content/published?t=${Date.now()}`, {
        method: 'GET',
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          Pragma: 'no-cache',
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (res.ok) return res;
    } catch {
      clearTimeout(timeout);
    }
    if (attempt === 0) {
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
  }
  return null;
};

const ensureRevalidationListeners = () => {
  if (typeof window === 'undefined' || listenersAttached) return;
  listenersAttached = true;

  const revalidateIfNeeded = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (Date.now() - lastFetchedAt < 8000) return;
    void fetchAllPublishedBundle(true);
  };

  window.addEventListener('focus', revalidateIfNeeded);
  document.addEventListener('visibilitychange', revalidateIfNeeded);
};

export const revalidatePublishedIfStale = () => {
  if (typeof window === 'undefined') return;
  if (Date.now() - lastFetchedAt < 8000) return;
  void fetchAllPublishedBundle(true);
};

const fetchAllPublishedBundle = async (
  force = false
): Promise<{
  pageData: Record<string, unknown> | null;
  siteContent: Record<string, unknown> | null;
  pages: ManagedPage[] | null;
  pageText: PageTextOverrides | null;
}> => {
  ensureRevalidationListeners();

  if (
    !force &&
    (cachedPublishedPageData || cachedPublishedSiteContent || cachedPublishedPages || cachedPublishedPageText)
  ) {
    return {
      pageData: cachedPublishedPageData,
      siteContent: cachedPublishedSiteContent,
      pages: cachedPublishedPages,
      pageText: cachedPublishedPageText,
    };
  }
  if (!force && inFlightPromise) {
    return inFlightPromise;
  }

  inFlightPromise = (async () => {
    try {
      const res = await fetchPublishedWithRetry();
      if (!res) {
        return {
          pageData: cachedPublishedPageData,
          siteContent: cachedPublishedSiteContent,
          pages: cachedPublishedPages,
          pageText: cachedPublishedPageText,
        };
      }

      const json = (await res.json()) as {
        pageData?: unknown;
        siteContent?: unknown;
        pages?: unknown;
        pageText?: unknown;
        version?: unknown;
        sha?: unknown;
        publishedAt?: unknown;
      };

      const version =
        typeof json?.version === 'string' && json.version
          ? json.version
          : typeof json?.sha === 'string' && json.sha
            ? json.sha
            : null;
      const publishedAt =
        typeof json?.publishedAt === 'number' && Number.isFinite(json.publishedAt)
          ? json.publishedAt
          : null;

      lastFetchedAt = Date.now();
      const versionChanged = Boolean(version && version !== cachedPublishedVersion);
      if (version) {
        cachedPublishedVersion = version;
      }

      let nextPageData: Record<string, unknown> | null = null;
      let nextSiteContent: Record<string, unknown> | null = null;
      let nextPages: ManagedPage[] | null = null;
      let nextPageText: PageTextOverrides | null = null;

      if (json?.pageData && typeof json.pageData === 'object' && !Array.isArray(json.pageData)) {
        nextPageData = sanitizePageData(json.pageData);
        const prevSerialized = cachedPublishedPageData ? JSON.stringify(cachedPublishedPageData) : '';
        const nextSerialized = JSON.stringify(nextPageData);
        if (versionChanged || prevSerialized !== nextSerialized) {
          cachedPublishedPageData = nextPageData;
          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('lfjp_published_data_loaded', { detail: nextPageData })
            );
          }
        }
      }

      if (json?.siteContent && typeof json.siteContent === 'object' && !Array.isArray(json.siteContent)) {
        nextSiteContent = json.siteContent as Record<string, unknown>;
        const prevSerialized = cachedPublishedSiteContent ? JSON.stringify(cachedPublishedSiteContent) : '';
        const nextSerialized = JSON.stringify(nextSiteContent);
        if (versionChanged || prevSerialized !== nextSerialized) {
          cachedPublishedSiteContent = nextSiteContent;
          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('lfjp_published_site_content_loaded', { detail: nextSiteContent })
            );
          }
        }
      }

      if (Array.isArray(json?.pages)) {
        nextPages = json.pages as ManagedPage[];
        const prevSerialized = cachedPublishedPages ? JSON.stringify(cachedPublishedPages) : '';
        const nextSerialized = JSON.stringify(nextPages);
        if (versionChanged || prevSerialized !== nextSerialized) {
          cachedPublishedPages = nextPages;
          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('lfjp_published_pages_loaded', { detail: nextPages })
            );
          }
        }
      }

      if (json?.pageText && typeof json.pageText === 'object' && !Array.isArray(json.pageText)) {
        nextPageText = json.pageText as PageTextOverrides;
        const prevSerialized = cachedPublishedPageText ? JSON.stringify(cachedPublishedPageText) : '';
        const nextSerialized = JSON.stringify(nextPageText);
        if (versionChanged || prevSerialized !== nextSerialized) {
          cachedPublishedPageText = nextPageText;
          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('lfjp_published_page_text_loaded', { detail: nextPageText })
            );
          }
        }
      }

      syncPublishedSnapshotAcrossBrowsers(
        nextPageData,
        nextSiteContent,
        nextPages,
        nextPageText,
        version,
        publishedAt
      );

      return {
        pageData: nextPageData || cachedPublishedPageData,
        siteContent: nextSiteContent || cachedPublishedSiteContent,
        pages: nextPages || cachedPublishedPages,
        pageText: nextPageText || cachedPublishedPageText,
      };
    } catch {
      return {
        pageData: cachedPublishedPageData,
        siteContent: cachedPublishedSiteContent,
        pages: cachedPublishedPages,
        pageText: cachedPublishedPageText,
      };
    } finally {
      inFlightPromise = null;
    }
  })();

  return inFlightPromise;
};

export const fetchPublishedBundle = fetchAllPublishedBundle;

export const fetchLatestPublishedPageData = async (
  force = false
): Promise<Record<string, unknown> | null> => {
  const bundle = await fetchAllPublishedBundle(force);
  return bundle.pageData;
};

export const fetchLatestPublishedSiteContent = async (
  force = false
): Promise<Record<string, unknown> | null> => {
  const bundle = await fetchAllPublishedBundle(force);
  return bundle.siteContent;
};

export const fetchLatestPublishedPages = async (
  force = false
): Promise<ManagedPage[] | null> => {
  const bundle = await fetchAllPublishedBundle(force);
  return bundle.pages;
};

export const fetchLatestPublishedPageText = async (
  force = false
): Promise<PageTextOverrides | null> => {
  const bundle = await fetchAllPublishedBundle(force);
  return bundle.pageText;
};

export const usePublishedPageData = <T extends Record<string, unknown>>(fallback: T): T => {
  const [published, setPublished] = useState<Record<string, unknown> | null>(
    () => cachedPublishedPageData
  );

  useEffect(() => {
    let active = true;
    const handleLoaded = (e: Event) => {
      const detail = (e as CustomEvent<Record<string, unknown>>).detail;
      if (active && detail && typeof detail === 'object') {
        setPublished(detail);
      }
    };
    window.addEventListener('lfjp_published_data_loaded', handleLoaded);
    fetchLatestPublishedPageData().then((data) => {
      if (active && data) {
        setPublished(data);
      }
    });
    return () => {
      active = false;
      window.removeEventListener('lfjp_published_data_loaded', handleLoaded);
    };
  }, []);

  return useMemo(() => {
    if (!published) return fallback;
    return { ...fallback, ...published } as T;
  }, [fallback, published]);
};

export const usePublishedSiteContent = <T extends Record<string, unknown>>(fallback: T): T => {
  const [published, setPublished] = useState<Record<string, unknown> | null>(
    () => cachedPublishedSiteContent
  );

  useEffect(() => {
    let active = true;
    const handleLoaded = (e: Event) => {
      const detail = (e as CustomEvent<Record<string, unknown>>).detail;
      if (active && detail && typeof detail === 'object') {
        setPublished(detail);
      }
    };
    window.addEventListener('lfjp_published_site_content_loaded', handleLoaded);
    fetchLatestPublishedSiteContent().then((data) => {
      if (active && data) {
        setPublished(data);
      }
    });
    return () => {
      active = false;
      window.removeEventListener('lfjp_published_site_content_loaded', handleLoaded);
    };
  }, []);

  return useMemo(() => {
    if (!published) return fallback;
    return { ...fallback, ...published } as T;
  }, [fallback, published]);
};

export const usePublishedPages = (fallback: ManagedPage[]): ManagedPage[] => {
  const [published, setPublished] = useState<ManagedPage[] | null>(() => cachedPublishedPages);

  useEffect(() => {
    let active = true;
    const handleLoaded = (e: Event) => {
      const detail = (e as CustomEvent<ManagedPage[]>).detail;
      if (active && Array.isArray(detail)) {
        setPublished(detail);
      }
    };
    window.addEventListener('lfjp_published_pages_loaded', handleLoaded);
    fetchLatestPublishedPages().then((data) => {
      if (active && Array.isArray(data)) {
        setPublished(data);
      }
    });
    return () => {
      active = false;
      window.removeEventListener('lfjp_published_pages_loaded', handleLoaded);
    };
  }, []);

  return published || fallback;
};

export const usePublishedPageText = (fallback: PageTextOverrides): PageTextOverrides => {
  const [published, setPublished] = useState<PageTextOverrides | null>(
    () => cachedPublishedPageText
  );

  useEffect(() => {
    let active = true;
    const handleLoaded = (e: Event) => {
      const detail = (e as CustomEvent<PageTextOverrides>).detail;
      if (active && detail && typeof detail === 'object' && !Array.isArray(detail)) {
        setPublished(detail);
      }
    };
    window.addEventListener('lfjp_published_page_text_loaded', handleLoaded);
    fetchLatestPublishedPageText().then((data) => {
      if (active && data && typeof data === 'object') {
        setPublished(data);
      }
    });
    return () => {
      active = false;
      window.removeEventListener('lfjp_published_page_text_loaded', handleLoaded);
    };
  }, []);

  return useMemo(() => {
    if (!published) return fallback;
    return { ...fallback, ...published };
  }, [fallback, published]);
};
