#!/usr/bin/env node
// Generates robots.txt, llms.txt, llms-full.txt and per-lesson markdown twins into public/.
// Run: node scripts/seo/generate.mjs        (SITE_URL=... to override origin)
//      AI_TRAINING=disallow node scripts/seo/generate.mjs   (opt out of training crawlers)
import fs from 'node:fs';
import path from 'node:path';
import { loadSeo, SITE_ROOT } from './_seo.mjs';

const S = await loadSeo();
const PUB = path.join(SITE_ROOT, 'public');
const LESSONS = path.join(SITE_ROOT, 'src/content/lessons');
const PUBS_JSON = [path.join(SITE_ROOT, 'src/data/publications.full.json'), path.join(SITE_ROOT, '../research/profile/publications.json')].find((f) => fs.existsSync(f)); // full records (public/data/publications.json is a compact UI format)
const training = process.env.AI_TRAINING === 'disallow' ? 'Disallow' : 'Allow';
const write = (rel, text) => {
  const f = path.join(PUB, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text);
  console.log('wrote', path.relative(SITE_ROOT, f), text.length, 'bytes');
};

// ---------- robots.txt ----------
const hidden = 'Disallow: /proto/\nDisallow: /review/\n';
const bots = (names, rule) => names.map((n) => `User-agent: ${n}\n${rule}: /\n${rule === 'Allow' ? hidden : ''}`).join('\n');
write('robots.txt', [
  '# robots.txt for ' + S.SITE_URL,
  '# Policy: free educational site. Search crawlers and user-triggered AI fetchers are welcome.',
  '# Training crawlers follow the AI_TRAINING setting used when this file was generated: ' + training,
  '# (Google-Extended and GPTBot/ClaudeBot do NOT affect Google Search, AI Overviews or ChatGPT/Claude search.)',
  '',
  bots(['Googlebot', 'Bingbot', 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'Perplexity-User', 'Claude-SearchBot', 'Claude-User'], 'Allow'),
  bots(['GPTBot', 'ClaudeBot', 'Google-Extended', 'CCBot'], training),
  'User-agent: *\nDisallow: /proto/\nDisallow: /review/\nAllow: /\n',
  `Sitemap: ${S.SITE_URL}/sitemap-index.xml`,
  '',
].join('\n'));

// ---------- lessons ----------
const lessons = fs.existsSync(LESSONS)
  ? fs.readdirSync(LESSONS).filter((f) => f.endsWith('.md')).map((f) => {
      const raw = fs.readFileSync(path.join(LESSONS, f), 'utf8');
      const fm = S.frontmatter(raw);
      const slug = f.replace(/\.md$/, '');
      const body = raw.replace(/^---\n[\s\S]*?\n---\n?/, '');
      return { slug, fm, body, chapters: S.chapters(body) };
    })
  : [];

/** Make lesson markdown self-contained for LLMs: figure fences become captions, <details> become plain text. */
function cleanBody(md) {
  return md
    .replace(/```figure\n([\s\S]*?)```/g, (_, y) => {
      const get = (k) => (y.match(new RegExp(`^${k}:\\s*"(.*)"\\s*$`, 'm')) || [])[1];
      return `> **Figure: ${get('title') || ''}.** ${get('caption') || ''}`;
    })
    .replace(/<\/?details>/g, '')
    .replace(/<summary>([\s\S]*?)<\/summary>/g, '**$1**');
}

for (const l of lessons) {
  const url = `${S.SITE_URL}/lessons/${l.slug}/`;
  const head = [
    `# ${l.fm.title}`, '', l.fm.subtitle ? `*${l.fm.subtitle}*` : '', '',
    `- Author: ${l.fm.author || S.PERSON.name}`,
    `- Last reviewed: ${l.fm.lastReviewed}`,
    `- Canonical page (interactive figures): ${url}`,
    `- Licence: ${S.LICENSE_URL}`, '',
    `> ${l.fm.summary}`, '', '---', '',
  ].filter((x) => x !== undefined).join('\n');
  write(`lessons/${l.slug}.md`, head + cleanBody(l.body));
}

// ---------- publications ----------
let pubs = [];
if (PUBS_JSON) {
  pubs = S.withIds(JSON.parse(fs.readFileSync(PUBS_JSON, 'utf8')).sort((a, b) => Number(b.year) - Number(a.year) || a.title.localeCompare(b.title)));
}
const topics = {};
for (const p of pubs) topics[p.topic_tag] = (topics[p.topic_tag] || 0) + 1;
const topicLine = Object.entries(topics).filter(([k]) => k !== 'other').sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} (${n})`).join(', ');

// ---------- llms.txt ----------
const about = `${S.PERSON.description}`;
const U = (p) => `${S.SITE_URL}${p}`;
const llms = [
  `# ${S.SITE_NAME}`, '',
  `> ${S.SITE_TAGLINE}. Written and taught by ${S.PERSON.name}, an Indian cardiologist (DM Cardiology, PGIMER Chandigarh, 1979). Free to read; content is educational and not individual medical advice.`, '',
  about, '',
  '## Lessons (free, interactive; each has a plain-markdown twin)',
  ...lessons.map((l) => `- [${l.fm.title}](${U(`/lessons/${l.slug}.md`)}): ${l.fm.summary}`),
  '',
  '## Author',
  `- [About ${S.PERSON.name}](${U('/about/')}): credentials, career, awards, contact`,
  `- [Books](${U('/books/')}): "${S.BOOK.name}" (${S.BOOK.publisher}, 2023), DOI ${S.BOOK.doi}`,
  `- [Research library](${U('/research/')}): ${pubs.length} publications; main themes: ${topicLine}`,
  `- [Where he consults](${U('/visits/')})`,
  '',
  '## Optional',
  `- [Full text of all lessons and bibliography](${U('/llms-full.txt')})`,
  `- [Lesson library](${U('/lessons/')})`,
  '',
].join('\n');
write('llms.txt', llms);

const full = [llms, '', '---', '', '# Bibliography', '',
  ...pubs.map((p) => `- ${S.citation(p)} (${U(`/research/${p.id}/`)})`), '',
  ...lessons.flatMap((l) => ['---', '', `# Lesson: ${l.fm.title}`, `URL: ${U(`/lessons/${l.slug}/`)}`, '', cleanBody(l.body), '']),
].join('\n');
write('llms-full.txt', full);
