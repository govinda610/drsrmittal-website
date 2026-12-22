// Title/description templates, length checks, canonical/hreflang, OG/Twitter, Google Scholar meta.
import { SITE_URL, SITE_NAME, DEFAULT_OG_IMAGE, LOCALES, DEFAULT_LANG, PERSON, abs } from './constants';

export const LIMITS = { titleMax: 60, titleMin: 15, descMax: 160, descMin: 70 };

/** "Page title | Site name", dropping the suffix if it would push past ~60 chars. */
export function makeTitle(title: string, suffix = SITE_NAME): string {
  const full = `${title} | ${suffix}`;
  return full.length <= LIMITS.titleMax ? full : title;
}

/** Collapse whitespace, strip markdown, and trim to a word boundary under descMax. */
export function makeDescription(text: string, max = LIMITS.descMax): string {
  const plain = text.replace(/[*_`>#\[\]]/g, '').replace(/\s+/g, ' ').trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:.\-]+$/, '') + '…';
}

/** Returns human-readable warnings; SeoHead prints them as HTML comments in dev only. */
export function checkLengths(title: string, description: string): string[] {
  const w: string[] = [];
  if (title.length > LIMITS.titleMax) w.push(`title ${title.length}>${LIMITS.titleMax} chars`);
  if (title.length < LIMITS.titleMin) w.push(`title ${title.length}<${LIMITS.titleMin} chars`);
  if (description.length > LIMITS.descMax) w.push(`description ${description.length}>${LIMITS.descMax} chars`);
  if (description.length < LIMITS.descMin) w.push(`description ${description.length}<${LIMITS.descMin} chars`);
  return w;
}

/** Canonical is always absolute, https, with a trailing slash for page-like paths. */
export function canonicalUrl(path: string): string {
  const u = abs(path.split('#')[0].split('?')[0]);
  return /\.[a-z0-9]+$/i.test(u) || u.endsWith('/') ? u : u + '/';
}

/** hreflang alternates. Pass translations = { hi: '/hi/lessons/x/' } when Hindi pages exist. */
export function hreflangLinks(path: string, translations: Record<string, string> = {}) {
  const links = [{ hreflang: DEFAULT_LANG, href: canonicalUrl(path) }];
  for (const [lang, p] of Object.entries(translations)) links.push({ hreflang: lang, href: canonicalUrl(p) });
  if (links.length > 1) links.push({ hreflang: 'x-default', href: canonicalUrl(path) });
  return links;
}

export interface SocialInput {
  title: string; description: string; path: string; image?: string; imageAlt?: string;
  type?: 'website' | 'article' | 'profile' | 'book'; publishedTime?: string; modifiedTime?: string; locale?: string;
}

export function openGraph(i: SocialInput): Array<[string, string]> {
  const img = abs(i.image || DEFAULT_OG_IMAGE);
  const m: Array<[string, string | undefined]> = [
    ['og:site_name', SITE_NAME], ['og:type', i.type || 'website'], ['og:title', i.title], ['og:description', i.description],
    ['og:url', canonicalUrl(i.path)], ['og:image', img], ['og:image:width', '1200'], ['og:image:height', '630'],
    ['og:image:alt', i.imageAlt || i.title], ['og:locale', i.locale || 'en_IN'],
  ];
  if (i.type === 'article') {
    m.push(['article:published_time', i.publishedTime], ['article:modified_time', i.modifiedTime], ['article:author', PERSON.name]);
  }
  return m.filter((x): x is [string, string] => !!x[1]);
}

export function twitterCard(i: SocialInput): Array<[string, string]> {
  return [
    ['twitter:card', 'summary_large_image'], ['twitter:title', i.title], ['twitter:description', i.description],
    ['twitter:image', abs(i.image || DEFAULT_OG_IMAGE)], ['twitter:image:alt', i.imageAlt || i.title],
  ];
}
