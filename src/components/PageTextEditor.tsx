import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import publishedPageTextFile from '@/content/pageText.json';
import { applyPageTextOverrides, getNodePath, loadPageTextOverrides, pageTextDraftStorageKey, type PageElementOverride, type PageTextOverrides } from '@/lib/pageOverrides';
import { isContentDraftPreview } from '@/lib/contentDraft';
import { revalidatePublishedIfStale, usePublishedPageText } from '@/lib/publishedDataSync';
import { loadActiveUserProfile } from '@/data/adminProfilesAndRubriques';
import { isPrivilegedUser } from '@/lib/authAccess';

const PageTextEditor = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const isEditorRoute = location.pathname === '/espace-direction' || location.pathname === '/admin';
  const editParam = new URLSearchParams(location.search).get('edit');
  const isEmbeddedInAdmin = typeof window !== 'undefined' && (
    window.name === 'lfjp-admin-preview' ||
    new URLSearchParams(location.search).get('embedded') === '1'
  );
  const editingRequested = editParam === '1' && isEmbeddedInAdmin;
  const [isAdmin, setIsAdmin] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const publishedPageText = usePublishedPageText(publishedPageTextFile as PageTextOverrides);
  const publishedPageTextRef = useRef(publishedPageText);
  publishedPageTextRef.current = publishedPageText;

  const [overrides, setOverrides] = useState<PageTextOverrides>(() => loadPageTextOverrides(publishedPageText));

  const applyNextOverrides = useCallback((baseOverrides: PageTextOverrides) => {
    const next = loadPageTextOverrides(baseOverrides);
    setOverrides((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  }, []);

  useEffect(() => {
    applyNextOverrides(publishedPageText);
  }, [publishedPageText, applyNextOverrides]);

  useEffect(() => {
    if (!isEditorRoute) {
      revalidatePublishedIfStale();
    }
  }, [isEditorRoute, location.pathname]);

  const checkAuth = React.useCallback(() => {
    if (typeof window === 'undefined') return;
    if (!isPrivilegedUser()) {
      setIsAdmin(false);
      setIsEditing(false);
      return;
    }
    const hasLocal = window.sessionStorage.getItem('lfjp_admin_local_session') === '1' || window.localStorage.getItem('lfjp_admin_active_session') === '1';
    if (hasLocal) {
      setIsAdmin(true);
      if (editingRequested) setIsEditing(true);
      else setIsEditing(false);
      return;
    }

    // Do not burden normal site visitors with an auth network roundtrip on every page route
    if (!editingRequested && !isEmbeddedInAdmin) {
      setIsAdmin(false);
      setIsEditing(false);
      return;
    }

    fetch('/api/auth/me', { credentials: 'same-origin' })
      .then(async (response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (data?.user?.login) {
          loadActiveUserProfile();
          setIsAdmin(true);
          setIsEditing(editingRequested);
        } else {
          setIsAdmin(false);
          setIsEditing(false);
        }
      })
      .catch(() => {
        setIsAdmin(false);
        setIsEditing(false);
      });
  }, [editingRequested, isEmbeddedInAdmin]);

  useEffect(() => {
    checkAuth();
    window.addEventListener('lfjp_auth_changed', checkAuth);
    return () => window.removeEventListener('lfjp_auth_changed', checkAuth);
  }, [checkAuth]);

  // Synchronize route change to parent admin iframe
  useEffect(() => {
    if (isEmbeddedInAdmin) {
      window.parent.postMessage({ type: 'lfjp-route-change', path: location.pathname }, window.location.origin);
    }
  }, [isEmbeddedInAdmin, location.pathname]);

  // Listen to dynamic messages from parent admin window (toggle edit mode or navigate)
  useEffect(() => {
    const handleMsg = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === 'lfjp-set-edit-mode') {
        setIsEditing(Boolean(event.data.active));
      }
      if (event.data?.type === 'lfjp-navigate' && typeof event.data.path === 'string') {
        navigate(event.data.path);
      }
    };
    window.addEventListener('message', handleMsg);
    return () => window.removeEventListener('message', handleMsg);
  }, [navigate]);

  useEffect(() => {
    const syncOverrides = (event: StorageEvent) => {
      if (event.key !== pageTextDraftStorageKey) return;
      applyNextOverrides(publishedPageTextRef.current);
    };
    const syncCustomOverrides = () => {
      applyNextOverrides(publishedPageTextRef.current);
    };
    window.addEventListener('storage', syncOverrides);
    window.addEventListener('lfjp_page_text_changed', syncCustomOverrides);
    window.addEventListener('lfjp_draft_cleared', syncCustomOverrides);
    return () => {
      window.removeEventListener('storage', syncOverrides);
      window.removeEventListener('lfjp_page_text_changed', syncCustomOverrides);
      window.removeEventListener('lfjp_draft_cleared', syncCustomOverrides);
    };
  }, [applyNextOverrides]);

  useEffect(() => {
    const root = document.getElementById('root');
    if (!root || isEditorRoute) return;

    const pageOverrides = overrides[location.pathname];
    if (!pageOverrides || Object.keys(pageOverrides).length === 0) {
      return;
    }

    let rafId: number | null = null;
    const apply = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        applyPageTextOverrides(root, location.pathname, overrides);
      });
    };

    apply();
    const observer = new MutationObserver(apply);
    observer.observe(root, { childList: true, subtree: true, characterData: false });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [isEditorRoute, isEmbeddedInAdmin, location.pathname, overrides]);

const isInteractiveElement = (el: Element | null): boolean => {
  if (!el) return false;
  return Boolean(
    el.closest('input') ||
    el.closest('textarea') ||
    el.closest('select') ||
    el.closest('option') ||
    el.closest('button') ||
    el.closest('label') ||
    el.closest('[role="switch"]') ||
    el.closest('[role="slider"]') ||
    el.closest('[role="tab"]') ||
    el.closest('[role="tablist"]') ||
    el.closest('[role="button"]') ||
    el.closest('[data-page-text-editor]') ||
    el.closest('[data-interactive="true"]') ||
    el.closest('.admin-dashboard-interactive') ||
    el.closest('#admin-dashboard-root') ||
    el.closest('form') ||
    el.closest('table')
  );
};

  // When modification mode is active inside the Visual Editor iframe, only intercept clicks on navigation links
  // so that clicking on links allows editing the link text instead of navigating away.
  // We NEVER prevent default on inputs, sliders, buttons, or dashboards!
  useEffect(() => {
    if (!isEmbeddedInAdmin || !isAdmin || !isEditing || isEditorRoute) return;
    const interceptClick = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      const root = document.getElementById('root');
      if (!root || !root.contains(target)) return;

      const element = target instanceof Element ? target : target.parentElement;
      if (!element) return;

      // DO NOT intercept any interactive elements (inputs, buttons, selects, sliders, dashboards)!
      if (isInteractiveElement(element)) {
        return;
      }

      // Only prevent default on navigation links (<a>)
      const anchor = element.closest('a');
      if (anchor) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    document.addEventListener('click', interceptClick, true);
    return () => document.removeEventListener('click', interceptClick, true);
  }, [isEmbeddedInAdmin, isAdmin, isEditing, isEditorRoute]);

  useEffect(() => {
    if (!isEmbeddedInAdmin || !isAdmin || !isEditing || isEditorRoute) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      const root = document.getElementById('root');
      if (!root || !root.contains(target)) return;

      const element = target instanceof Element ? target : target.parentElement;
      if (!element) return;

      // DO NOT intercept any interactive elements (inputs, buttons, selects, sliders, dashboards)!
      if (isInteractiveElement(element)) {
        return;
      }

      const image = element.closest('img');
      const anchor = element.closest('a');
      const button = element.closest('button');

      const findTextNode = (node: Node): Text | null => {
        if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) return node as Text;
        for (const child of Array.from(node.childNodes)) {
          const match = findTextNode(child);
          if (match) return match;
        }
        return null;
      };
      const rangeNode = document.caretRangeFromPoint?.(event.clientX, event.clientY)?.startContainer || null;
      const textNode = target.nodeType === Node.TEXT_NODE
        ? target as Text
        : rangeNode?.nodeType === Node.TEXT_NODE
          ? rangeNode as Text
          : findTextNode(element);

      if (isEmbeddedInAdmin) {
        let selectedPath: string | null = null;
        type SelectedCmsElement = PageElementOverride & {
          kind: 'text' | 'image' | 'link';
          path: string;
          linkPath?: string;
          rect?: { left: number; top: number; width: number; height: number };
          meta?: {
            budgetYear?: string;
            budgetField?: string;
            projectId?: string;
            projectField?: string;
            summaryField?: string;
            tuitionYear?: string;
            tuitionField?: string;
            cmsKey?: string;
          };
        };
        let selected: SelectedCmsElement | null = null;

        // Extract semantic data attributes for automatic bidirectional chart/data synchronization
        const targetEl = (textNode as Text | null)?.parentElement || element;
        const budgetYear = targetEl?.closest('[data-budget-year]')?.getAttribute('data-budget-year') || undefined;
        const budgetField = targetEl?.closest('[data-budget-field]')?.getAttribute('data-budget-field') || undefined;
        const projectId = targetEl?.closest('[data-project-id]')?.getAttribute('data-project-id') || undefined;
        const projectField = targetEl?.closest('[data-project-field]')?.getAttribute('data-project-field') || undefined;
        const summaryField = targetEl?.closest('[data-summary-field]')?.getAttribute('data-summary-field') || undefined;
        const tuitionYear = targetEl?.closest('[data-tuition-year]')?.getAttribute('data-tuition-year') || undefined;
        const tuitionField = targetEl?.closest('[data-tuition-field]')?.getAttribute('data-tuition-field') || undefined;
        const cmsKey = targetEl?.closest('[data-cms-key]')?.getAttribute('data-cms-key') || undefined;

        const meta = {
          budgetYear,
          budgetField,
          projectId,
          projectField,
          summaryField,
          tuitionYear,
          tuitionField,
          cmsKey,
        };

        if (image instanceof HTMLImageElement) {
          selectedPath = getNodePath(root, image);
          const rect = image.getBoundingClientRect();
          if (selectedPath) selected = { kind: 'image', path: selectedPath, src: image.getAttribute('src') || '', alt: image.alt, rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height } };
        } else if (textNode?.nodeType === Node.TEXT_NODE && textNode.textContent?.trim()) {
          selectedPath = getNodePath(root, textNode);
          const textAnchor = textNode.parentElement?.closest('a') || anchor;
          const linkPath = textAnchor ? getNodePath(root, textAnchor) || undefined : undefined;
          const rect = (textNode as Text).parentElement?.getBoundingClientRect() || element.getBoundingClientRect();
          if (selectedPath) selected = { kind: 'text', path: selectedPath, text: textNode.textContent || '', href: textAnchor?.getAttribute('href') || undefined, linkPath, rect: rect ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height } : undefined, meta };
        } else if (anchor instanceof HTMLAnchorElement) {
          selectedPath = getNodePath(root, anchor);
          const rect = anchor.getBoundingClientRect();
          if (selectedPath) selected = { kind: 'text', path: selectedPath, text: anchor.textContent?.trim() || 'Lien', href: anchor.getAttribute('href') || '', rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height }, meta };
        } else if (button instanceof HTMLButtonElement) {
          selectedPath = getNodePath(root, button);
          const rect = button.getBoundingClientRect();
          if (selectedPath) selected = { kind: 'text', path: selectedPath, text: button.textContent?.trim() || 'Bouton', rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height }, meta };
        }

        if (!selected) return;
        event.preventDefault();
        event.stopPropagation();
        window.parent.postMessage({ type: 'lfjp-cms-select', page: location.pathname, selection: selected }, window.location.origin);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => document.removeEventListener('pointerdown', handlePointerDown, true);
  }, [isEmbeddedInAdmin, isAdmin, isEditing, isEditorRoute, location.pathname]);

  // Bottom floating widget is removed entirely to keep the view clean and unhindered.
  return null;
};

export default PageTextEditor;