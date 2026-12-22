// Stable ids and plain-text citations for bibliography entries (research/profile/publications.json).
import { slugify } from './lesson-parse';
import type { Publication } from './jsonld-entities';

/** Stable id: year + first 8 words of the title (+ DOI tail if available to break ties). Never changes once published. */
export function pubId(p: { title: string; year: string | number; doi?: string }): string {
  const words = slugify(p.title).split('-').slice(0, 8).join('-');
  return `${p.year}-${words}`.replace(/-+$/, '');
}

/** Resolve duplicate ids by suffixing -2, -3. Call once on the full, sorted list. */
export function withIds<T extends { title: string; year: string | number; doi?: string }>(list: T[]): (T & { id: string })[] {
  const seen = new Map<string, number>();
  return list.map((p) => {
    const base = pubId(p);
    const n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    return { ...p, id: n === 1 ? base : `${base}-${n}` };
  });
}

export function citation(p: Publication): string {
  const authors = p.authors_full ? p.authors_full.replace(/;\s*/g, ', ') : 'Mittal SR';
  const loc = [p.journal, p.year && `${p.year}`, p.volume && `;${p.volume}`, p.pages && `:${p.pages}`].filter(Boolean).join('').replace(/^(.*?), /, '$1 ');
  const ids = [p.doi && `doi:${p.doi}`, p.pmid && `PMID ${p.pmid}`].filter(Boolean).join('; ');
  return `${authors}. ${p.title}. ${loc}.${ids ? ' ' + ids : ''}`.replace(/\.\./g, '.');
}
