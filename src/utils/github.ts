const DEFAULT_GITHUB_REPO = 'ergoaxis/ergoaxis-lab';
const STAR_CACHE_PREFIX = 'ergoaxis_gh_stars_v1:';
const STAR_CACHE_TTL_MS = 15 * 60 * 1000;

interface CachedStars {
  stars: number | null;
  fetchedAt: number;
}

/**
 * Resolves the `owner/repo` slug from:
 * 1. Explicit `VITE_GITHUB_REPO` env variable (also injected by GitHub Actions)
 * 2. Automatic `*.github.io/<repo>` detection when hosted on GitHub Pages
 * 3. Default fallback repository slug
 */
export function resolveGithubRepo(): string {
  const configured = (import.meta.env.VITE_GITHUB_REPO as string | undefined)?.trim();
  if (configured && /^[^/\s]+\/[^/\s]+$/.test(configured)) {
    return configured;
  }

  if (typeof window !== 'undefined') {
    const { hostname, pathname } = window.location;
    if (hostname.endsWith('.github.io')) {
      const owner = hostname.replace(/\.github\.io$/i, '').trim();
      const firstSegment = pathname.split('/').filter(Boolean)[0]?.trim();
      if (owner && firstSegment) {
        return `${owner}/${firstSegment}`;
      }
      if (owner) {
        return `${owner}/${owner}.github.io`;
      }
    }
  }

  return DEFAULT_GITHUB_REPO;
}

export function getGithubRepoUrl(repo = resolveGithubRepo()): string {
  return `https://github.com/${repo}`;
}

export function formatStarCount(count: number): string {
  if (count >= 10000) {
    return `${(count / 1000).toFixed(0)}k`;
  }
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return count.toLocaleString();
}

function readCachedStars(repo: string): CachedStars | null {
  try {
    const raw = window.sessionStorage.getItem(`${STAR_CACHE_PREFIX}${repo}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedStars;
    if (
      typeof parsed.fetchedAt === 'number' &&
      Date.now() - parsed.fetchedAt < STAR_CACHE_TTL_MS &&
      (typeof parsed.stars === 'number' || parsed.stars === null)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedStars(repo: string, stars: number | null): void {
  try {
    const payload: CachedStars = { stars, fetchedAt: Date.now() };
    window.sessionStorage.setItem(`${STAR_CACHE_PREFIX}${repo}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export async function fetchGithubStars(
  repo: string,
  signal?: AbortSignal
): Promise<number | null> {
  if (typeof window === 'undefined') return null;

  const cached = readCachedStars(repo);
  if (cached) {
    return cached.stars;
  }

  try {
    const res = await fetch(`https://api.github.com/repos/${repo}`, {
      headers: { Accept: 'application/vnd.github+json' },
      signal,
    });
    if (!res.ok) {
      writeCachedStars(repo, null);
      return null;
    }
    const data = (await res.json()) as { stargazers_count?: unknown };
    const stars =
      typeof data.stargazers_count === 'number' && Number.isFinite(data.stargazers_count)
        ? data.stargazers_count
        : null;
    writeCachedStars(repo, stars);
    return stars;
  } catch {
    return null;
  }
}
