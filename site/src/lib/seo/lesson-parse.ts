// Parse the lesson markdown for chapters and MCQs (format: "**Q.1-** ...", "(a) ...", "**Ans: (b).** ...").
import type { Mcq } from './jsonld-content';

export const slugify = (s: string) =>
  s.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** "## 3. The electrocardiogram" -> { n: 3, name: 'The electrocardiogram', slug: '3-the-electrocardiogram' } */
export function chapters(md: string) {
  return [...md.matchAll(/^## (\d+)\.\s+(.+)$/gm)].map((m) => ({
    n: Number(m[1]), name: m[2].trim(), slug: `${m[1]}-${slugify(m[2])}`,
  }));
}

export function mcqs(md: string): Mcq[] {
  const start = md.search(/^## \d+\.\s+MCQs/m);
  if (start < 0) return [];
  const rest = md.slice(start).replace(/^## \d+\.\s+MCQs\s*/, '');
  const end = rest.search(/^## \d+\./m);
  const body = end < 0 ? rest : rest.slice(0, end);
  const out: Mcq[] = [];
  for (const block of body.split(/\n(?=\*\*Q\.\d+-\*\*)/)) {
    const q = block.match(/^\*\*Q\.\d+-\*\*\s*([\s\S]*?)\n\s*\n\(a\)/);
    if (!q) continue;
    const options = [...block.matchAll(/^\(([a-e])\)\s+(.+)$/gm)].map((m) => m[2].trim());
    const ans = block.match(/\*\*Ans:\s*\(([a-e])\)\.?\*\*\s*([\s\S]*?)(?:<\/details>|$)/);
    if (!ans || options.length < 2) continue;
    out.push({ question: q[1].replace(/\s+/g, ' ').trim(), options, answerIndex: ans[1].charCodeAt(0) - 97, explanation: ans[2].replace(/\s+/g, ' ').trim() });
  }
  return out;
}

/** Plain-text references from "## N. References" (numbered lines). */
export function references(md: string): string[] {
  const i = md.search(/^## \d+\.\s+References/m);
  if (i < 0) return [];
  return md.slice(i).split('\n').slice(1).map((l) => l.replace(/^\d+[.)]\s*/, '').trim()).filter((l) => l && !l.startsWith('#') && l.length > 20);
}

/** Frontmatter reader without dependencies (flat key: "value" pairs). */
export function frontmatter(md: string): Record<string, string> {
  const m = md.match(/^---\n([\s\S]*?)\n---/);
  const out: Record<string, string> = {};
  if (!m) return out;
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^(\w+):\s*"?(.*?)"?\s*$/);
    if (kv) out[kv[1]] = kv[2];
  }
  return out;
}
