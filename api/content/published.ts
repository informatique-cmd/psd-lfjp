import {
  getFallbackRepoToken,
  getSessionToken,
  githubRequest,
  repositoryName,
  repositoryOwner,
  type ApiRequest,
  type ApiResponse,
} from '../_github.js';

export const runtime = 'nodejs';

async function resolveLatestCommit(
  token: string,
  base: string
): Promise<{ commitSha?: string; publishedAt?: number }> {
  try {
    const ref = await githubRequest(
      token,
      `/repos/${repositoryOwner}/${repositoryName}/git/ref/heads/${encodeURIComponent(base)}?t=${Date.now()}`
    );
    const commitSha = typeof ref?.object?.sha === 'string' ? ref.object.sha : undefined;
    if (!commitSha) return {};
    try {
      const commit = await githubRequest(
        token,
        `/repos/${repositoryOwner}/${repositoryName}/git/commits/${commitSha}`
      );
      const dateStr = commit?.committer?.date || commit?.author?.date;
      const parsedDate = typeof dateStr === 'string' ? Date.parse(dateStr) : NaN;
      return {
        commitSha,
        publishedAt: Number.isFinite(parsedDate) ? parsedDate + 999 : Date.now(),
      };
    } catch {
      return { commitSha, publishedAt: Date.now() };
    }
  } catch {
    return {};
  }
}

async function fetchJsonFromGithub(
  token: string,
  ref: string,
  path: string
): Promise<{ data: unknown; sha?: string }> {
  try {
    const file = await githubRequest(
      token,
      `/repos/${repositoryOwner}/${repositoryName}/contents/${path}?ref=${encodeURIComponent(ref)}`
    );
    let rawContent = typeof file?.content === 'string' ? file.content : '';
    if (!rawContent && typeof file?.sha === 'string') {
      const blob = await githubRequest(
        token,
        `/repos/${repositoryOwner}/${repositoryName}/git/blobs/${file.sha}`
      );
      if (typeof blob?.content === 'string') {
        rawContent = blob.content;
      }
    }
    if (rawContent) {
      const decoded = Buffer.from(rawContent.replace(/\n/g, ''), 'base64').toString('utf8');
      const parsed: unknown = JSON.parse(decoded);
      if (parsed && typeof parsed === 'object') {
        return { data: parsed, sha: file?.sha };
      }
    }
  } catch {
    // fallback to raw.githubusercontent or bundled file
  }
  try {
    const rawRes = await fetch(
      `https://raw.githubusercontent.com/${repositoryOwner}/${repositoryName}/${encodeURIComponent(ref)}/${path}?t=${Date.now()}`,
      { cache: 'no-store' }
    );
    if (rawRes.ok) {
      const parsed: unknown = await rawRes.json();
      if (parsed && typeof parsed === 'object') {
        return { data: parsed };
      }
    }
  } catch {
    // fallback to bundled file
  }
  return { data: null };
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Méthode non autorisée.' });
  }

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  const token = getSessionToken(req, true) || getFallbackRepoToken();
  const base = process.env.GITHUB_BASE_BRANCH || 'main';

  try {
    if (!token) {
      return res.status(200).json({ pageData: null, siteContent: null, pages: null, pageText: null, source: 'bundled' });
    }
    const { commitSha, publishedAt } = await resolveLatestCommit(token, base);
    const ref = commitSha || base;

    const [pageDataRes, siteContentRes, pagesRes, pageTextRes] = await Promise.all([
      fetchJsonFromGithub(token, ref, 'src/content/pageData.json'),
      fetchJsonFromGithub(token, ref, 'src/content/siteContent.json'),
      fetchJsonFromGithub(token, ref, 'src/content/pages.json'),
      fetchJsonFromGithub(token, ref, 'src/content/pageText.json'),
    ]);

    const pageDataObj =
      pageDataRes.data && typeof pageDataRes.data === 'object' && !Array.isArray(pageDataRes.data)
        ? (pageDataRes.data as Record<string, unknown>)
        : null;
    const siteContentObj =
      siteContentRes.data && typeof siteContentRes.data === 'object' && !Array.isArray(siteContentRes.data)
        ? (siteContentRes.data as Record<string, unknown>)
        : null;
    const pagesObj =
      pagesRes.data && typeof pagesRes.data === 'object' && !Array.isArray(pagesRes.data)
        ? (pagesRes.data as { pages?: unknown })
        : null;
    const pageTextObj =
      pageTextRes.data && typeof pageTextRes.data === 'object' && !Array.isArray(pageTextRes.data)
        ? (pageTextRes.data as Record<string, unknown>)
        : null;

    return res.status(200).json({
      pageData: pageDataObj,
      siteContent: siteContentObj,
      pages: Array.isArray(pagesObj?.pages) ? pagesObj.pages : null,
      pageText: pageTextObj,
      version: commitSha || pageDataRes.sha || null,
      publishedAt: publishedAt || Date.now(),
      source: pageDataObj || siteContentObj || pagesObj || pageTextObj ? 'github' : 'bundled',
      sha: pageDataRes.sha,
    });
  } catch (err) {
    console.warn('[published content] fallback to bundled content:', err);
    return res.status(200).json({ pageData: null, siteContent: null, pages: null, pageText: null, source: 'bundled' });
  }
}
