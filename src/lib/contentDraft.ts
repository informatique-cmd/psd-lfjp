import { useEffect, useMemo, useRef, useState } from 'react';
import { APP_BUILD_VERSION } from '@/config/buildVersion';
import { isPrivilegedUser, shouldShowEditorControls } from '@/lib/authAccess';

export const DRAFT_DIRTY_STORAGE_KEY = 'lfjp_draft_dirty';
export const DRAFT_UPDATED_AT_STORAGE_KEY = 'lfjp_draft_updated_at';
export const DIRTY_SECTIONS_STORAGE_KEY = 'lfjp_dirty_sections_v1';
export const SERVER_PUBLISHED_VERSION_KEY = 'lfjp_server_published_version';
export const SERVER_PUBLISHED_AT_KEY = 'lfjp_server_published_at';

export const markDirtySection = (section: string) => {
  if (typeof window === 'undefined' || !section) return;
  try {
    const raw = window.localStorage.getItem(DIRTY_SECTIONS_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    const list = Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : [];
    if (!list.includes(section)) {
      list.push(section);
      window.localStorage.setItem(DIRTY_SECTIONS_STORAGE_KEY, JSON.stringify(list));
    }
  } catch {
    // ignore storage errors
  }
};

export const getDirtySections = (): string[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DIRTY_SECTIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : [];
  } catch {
    return [];
  }
};

export const markLocalDraftDirty = () => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DRAFT_DIRTY_STORAGE_KEY, '1');
    window.localStorage.setItem(DRAFT_UPDATED_AT_STORAGE_KEY, String(Date.now()));
  } catch {
    // ignore storage errors
  }
};

export const markServerPublishedSynced = (version?: string, publishedAt?: number) => {
  if (typeof window === 'undefined') return;
  try {
    if (version) {
      window.localStorage.setItem(SERVER_PUBLISHED_VERSION_KEY, version);
    }
    window.localStorage.setItem(
      SERVER_PUBLISHED_AT_KEY,
      String(publishedAt && Number.isFinite(publishedAt) ? publishedAt : Date.now())
    );
    window.localStorage.setItem(DRAFT_DIRTY_STORAGE_KEY, '0');
    window.localStorage.setItem(DRAFT_UPDATED_AT_STORAGE_KEY, String(Date.now()));
    window.localStorage.removeItem(DIRTY_SECTIONS_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
};

export const isContentDraftPreview = (): boolean =>
  typeof window !== 'undefined' &&
  isPrivilegedUser() &&
  shouldShowEditorControls();

export const clearAllDraftStorage = () => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem('lfjp-admin-draft');
    window.localStorage.removeItem('lfjp-admin-pages-draft');
    window.localStorage.removeItem('lfjp-admin-page-data-draft');
    window.localStorage.removeItem('lfjp-admin-page-text-draft');
    window.localStorage.removeItem('lfjp-admin-rubriques-v3');
    window.localStorage.removeItem('lfjp-admin-rubriques-v4');
    window.localStorage.removeItem('lfjp-admin-rubriques-v5');
    window.localStorage.removeItem('lfjp_preview_active');
    window.localStorage.removeItem(DRAFT_DIRTY_STORAGE_KEY);
    window.localStorage.removeItem(DRAFT_UPDATED_AT_STORAGE_KEY);
    window.localStorage.removeItem(DIRTY_SECTIONS_STORAGE_KEY);
    window.sessionStorage.removeItem('lfjp-preview-mode');
    window.sessionStorage.removeItem('lfjp_preview_active');
    window.dispatchEvent(new Event('storage'));
    window.dispatchEvent(new Event('lfjp_draft_cleared'));
  } catch {
    // ignore
  }
};

export const readContentDraft = <T,>(key: string, fallback: T): T => {
  if (!isContentDraftPreview()) return fallback;
  try {
    const storedVersion = window.localStorage.getItem('lfjp_app_build_version');
    if (storedVersion !== APP_BUILD_VERSION) {
      // Discard outdated drafts on version bump
      clearAllDraftStorage();
      window.localStorage.setItem('lfjp_app_build_version', APP_BUILD_VERSION);
      return fallback;
    }
    const saved = window.localStorage.getItem(key);
    if (!saved) return fallback;
    const parsed: unknown = JSON.parse(saved);
    if (typeof fallback === 'object' && fallback !== null && typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      return { ...fallback, ...parsed } as T;
    }
    return parsed as T;
  } catch {
    return fallback;
  }
};

export const useContentDraft = <T,>(key: string, fallback: T): T => {
  const preview = isContentDraftPreview();
  const [draftValue, setDraftValue] = useState<T>(() => readContentDraft(key, fallback));
  const fallbackRef = useRef(fallback);
  fallbackRef.current = fallback;

  const fallbackKey = useMemo(() => {
    try {
      return JSON.stringify(fallback);
    } catch {
      return '';
    }
  }, [fallback]);

  useEffect(() => {
    if (!isContentDraftPreview()) return;
    setDraftValue(readContentDraft(key, fallbackRef.current));
  }, [key, fallbackKey]);

  useEffect(() => {
    const refresh = (event?: StorageEvent | Event) => {
      const storageKey = event && 'key' in event ? (event as StorageEvent).key : null;
      if (!storageKey || storageKey === key) {
        setDraftValue(readContentDraft(key, fallbackRef.current));
      }
    };
    window.addEventListener('storage', refresh);
    window.addEventListener('lfjp_page_data_changed', refresh);
    window.addEventListener('lfjp_site_content_changed', refresh);
    window.addEventListener('lfjp_pages_changed', refresh);
    window.addEventListener('lfjp_draft_cleared', refresh);
    window.addEventListener('lfjp_auth_changed', refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener('lfjp_page_data_changed', refresh);
      window.removeEventListener('lfjp_site_content_changed', refresh);
      window.removeEventListener('lfjp_pages_changed', refresh);
      window.removeEventListener('lfjp_draft_cleared', refresh);
      window.removeEventListener('lfjp_auth_changed', refresh);
    };
  }, [key]);

  return preview ? draftValue : fallback;
};