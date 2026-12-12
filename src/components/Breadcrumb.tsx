import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbSeparator,
  BreadcrumbPage
} from "@/components/ui/breadcrumb";
import routesData from "@/data/breadcrumbRoutes.json";
import { Home } from 'lucide-react';
import { normalizePageSlug, type ManagedPage } from '@/content/pageTypes';
import pageDataFile from '@/content/pageData.json';
import pagesFile from '@/content/pages.json';
import siteContent from '@/content/siteContent.json';
import { defaultPsdAxesData, type PsdAxesData } from '@/data/psdAxesData';
import { resolveActionPage, type ActionPagesMap } from '@/data/actionPageData';
import { normalizeNavPath, resolveNavRubriques } from '@/data/navRubriques';
import { usePublishedPageData, usePublishedPages, usePublishedSiteContent } from '@/lib/publishedDataSync';
import { useContentDraft } from '@/lib/contentDraft';
import type { HomeSectionContent } from '@/components/AdminHomeEditor';

const breadcrumbFallback = {
  ...pageDataFile,
  psdAxesData: (pageDataFile as { psdAxesData?: PsdAxesData }).psdAxesData || defaultPsdAxesData,
  actionPages: (pageDataFile as { actionPages?: ActionPagesMap }).actionPages || {},
};

interface RouteMap {
  [key: string]: {
    name: string;
    parent?: string;
  };
}

const routes: RouteMap = routesData;

const BreadcrumbNav = () => {
  const publishedPages = usePublishedPages((pagesFile.pages || []) as ManagedPage[]);
  const draftPagesBundle = useContentDraft('lfjp-admin-pages-draft', {
    pages: publishedPages,
  }) as { pages?: ManagedPage[] };
  const managedPages = Array.isArray(draftPagesBundle?.pages) ? draftPagesBundle.pages : publishedPages;

  const publishedSiteContent = usePublishedSiteContent(siteContent as unknown as Record<string, unknown>);
  const currentContent = useContentDraft('lfjp-admin-draft', publishedSiteContent) as typeof siteContent & {
    home?: HomeSectionContent;
  };
  const navItems = resolveNavRubriques(currentContent?.home?.navItems);

  const publishedData = usePublishedPageData(breadcrumbFallback);
  const pageData = useContentDraft('lfjp-admin-page-data-draft', publishedData);
  const location = useLocation();
  const pathnames = location.pathname.split('/').filter(x => x);
  
  // Si nous sommes sur la page d'accueil, ne pas afficher le fil d'Ariane
  if (pathnames.length === 0) return null;
  
  const currentPath = '/' + pathnames.join('/');
  const staticCurrent = routes[currentPath];
  const managedPage = managedPages.find((page) => normalizePageSlug(page.slug) === currentPath);
  const navItem = navItems.find((item) => normalizeNavPath(item.path) === currentPath);
  let currentRoute = staticCurrent || managedPage || navItem
    ? {
        name: navItem?.label || managedPage?.menuLabel || managedPage?.title || staticCurrent?.name || 'Page',
        parent: managedPage?.parent ?? staticCurrent?.parent,
      }
    : undefined;

  if (!currentRoute && (pathnames[0] === 'projets' || pathnames[0] === 'fiche-projet')) {
    currentRoute = {
      name: 'Fiche détaillée du projet',
      parent: '/budget-cadre-vie-infrastructures',
    };
  }

  let extraAxisAncestor: { path: string; name: string } | null = null;
  if (!currentRoute) {
    const axesData = (pageData?.psdAxesData as PsdAxesData) || defaultPsdAxesData;
    const resolvedAction = resolveActionPage(
      (pageData?.actionPages as ActionPagesMap) || {},
      axesData,
      currentPath
    );
    if (resolvedAction) {
      const axisMeta = axesData[resolvedAction.axisKey];
      extraAxisAncestor = {
        path: `/plan-strategique?axe=${resolvedAction.axisKey}`,
        name: axisMeta?.shortTitle || resolvedAction.axisKey.toUpperCase(),
      };
      currentRoute = {
        name: resolvedAction.title,
        parent: '/plan-strategique',
      };
    }
  }

  if (!currentRoute) return null;

  // Si la route a un parent, on l'affiche dans le breadcrumb
  const ancestors: { path: string; name: string }[] = [];
  const visitedPaths = new Set<string>();
  let parentPath = currentRoute.parent;

  while (parentPath && !visitedPaths.has(parentPath)) {
    visitedPaths.add(parentPath);
    const staticParent = routes[parentPath];
    const managedParent = managedPages.find((page) => normalizePageSlug(page.slug) === parentPath);
    const navParent = navItems.find((item) => normalizeNavPath(item.path) === parentPath);
    const parentRoute = staticParent || managedParent || navParent
      ? {
          name: navParent?.label || managedParent?.menuLabel || managedParent?.title || staticParent?.name || 'Page',
          parent: managedParent?.parent ?? staticParent?.parent,
        }
      : undefined;

    if (!parentRoute) break;

    if (parentPath !== "/") {
      ancestors.unshift({ path: parentPath, name: parentRoute.name });
    }

    parentPath = parentRoute.parent;
  }

  if (extraAxisAncestor) {
    ancestors.push(extraAxisAncestor);
  }

  return (
    <div className="bg-gray-50 py-2 px-6 border-b animate-fade-in">
      <Breadcrumb className="max-w-screen-xl mx-auto">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link to="/" className="flex items-center text-french-blue hover:underline">
                <Home className="h-4 w-4 mr-1" />
                Accueil
              </Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          
          {ancestors.flatMap(({ path, name }) => [
            <BreadcrumbSeparator key={`sep-${path}`} />,
            <BreadcrumbItem key={`item-${path}`}>
              <BreadcrumbLink asChild>
                <Link to={path} className="text-french-blue hover:underline">
                  {name}
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>,
          ])}
          
          <BreadcrumbSeparator />
          
          <BreadcrumbItem>
            <BreadcrumbPage>{currentRoute.name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    </div>
  );
};

export default BreadcrumbNav;
