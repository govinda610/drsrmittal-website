#!/usr/bin/env node
// SEO audit of a built site. Usage: node scripts/seo/audit.mjs [distDir=dist] [--include-proto]
// Checks per page: unique title/description, canonical, one h1, JSON-LD validity + required props,
// img alt, internal links, OG image. Site-level: sitemap, robots, llms.txt. Exit 1 on any error.
import fs from 'node:fs';
import path from 'node:path';
import { SITE_ROOT } from './_seo.mjs';

const args = process.argv.slice(2);
const dist = path.resolve(args.find((a) => !a.startsWith('--')) || path.join(SITE_ROOT, 'dist'));
const includeProto = args.includes('--include-proto');
const ORIGIN = (process.env.SITE_URL || 'https://drsrmittal.com').replace(/\/+$/, '');
const issues = [];
const add = (level, page, msg) => issues.push({ level, page, msg });

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
if (!fs.existsSync(dist)) { console.error('dist not found:', dist, '(run npm run build)'); process.exit(2); }
const files = walk(dist);
const rel = (f) => '/' + path.relative(dist, f).split(path.sep).join('/');
const pagePath = (f) => rel(f).replace(/index\.html$/, '').replace(/\.html$/, '/');
const pages = files.filter((f) => f.endsWith('.html')).filter((f) => includeProto || !/^\/(proto|review)\//.test(rel(f)));
const exists = (p) => {
  const c = path.join(dist, decodeURIComponent(p));
  return fs.existsSync(c) && (fs.statSync(c).isFile() || fs.existsSync(path.join(c, 'index.html')));
};

// Minimum required properties per type (Google structured-data docs + schema.org essentials).
const REQUIRED = {
  Person: ['name'], Physician: ['name'], Article: ['headline', 'author', 'datePublished'],
  ScholarlyArticle: ['headline', 'author', 'datePublished'], MedicalWebPage: ['name', 'url'],
  BreadcrumbList: ['itemListElement'], WebSite: ['name', 'url'], Book: ['name', 'author'],
  FAQPage: ['mainEntity'], Question: ['name'], Quiz: ['name', 'hasPart'], Course: ['name', 'description', 'provider'],
  ImageObject: ['contentUrl'], Hospital: ['name', 'address'], CollectionPage: ['name'],
};
function checkNode(page, n) {
  const types = [].concat(n['@type'] || []);
  if (Object.keys(n).every((k) => k === '@id' || k === '@type')) return; // reference only
  for (const t of types) for (const p of REQUIRED[t] || []) if (n[p] === undefined) add('error', page, `JSON-LD ${t} missing "${p}"`);
  if (types.includes('BreadcrumbList')) (n.itemListElement || []).forEach((it, i) => {
    if (it.position !== i + 1 || !it.name || !it.item) add('error', page, `Breadcrumb item ${i + 1} needs position/name/item`);
  });
  for (const v of Object.values(n)) {
    if (Array.isArray(v)) v.forEach((x) => x && typeof x === 'object' && checkNode(page, x));
    else if (v && typeof v === 'object') checkNode(page, v);
  }
}

const seen = { title: new Map(), desc: new Map(), canon: new Map() };
const attr = (tag, name) => (tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i')) || [])[2] ?? (tag.match(new RegExp(`\\b${name}\\s*=\\s*'([^']*)'`, 'i')) || [])[1];
const decode = (s) => (s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

for (const f of pages) {
  const page = pagePath(f);
  const html = fs.readFileSync(f, 'utf8');
  const head = (html.match(/<head[\s\S]*?<\/head>/i) || [''])[0];
  const metas = [...head.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]);
  const metaBy = (key, val) => metas.find((m) => attr(m, key) === val);
  const content = (key, val) => decode(attr(metaBy(key, val) || '', 'content'));
  const noindex = /noindex/i.test(content('name', 'robots'));

  const title = decode((head.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]?.trim());
  const desc = content('name', 'description');
  const canon = decode(attr((head.match(/<link\b[^>]*rel=["']canonical["'][^>]*>/i) || [''])[0], 'href'));
  if (!/<html[^>]*\blang=/i.test(html)) add('error', page, 'html lang missing');
  if (!metaBy('name', 'viewport')) add('error', page, 'viewport meta missing');
  if (!title) add('error', page, 'missing <title>'); else {
    if (title.length > 65) add('warn', page, `title ${title.length} chars (>65)`);
    if (title.length < 15) add('warn', page, `title only ${title.length} chars`);
    (seen.title.get(title) || seen.title.set(title, []).get(title)).push(page);
  }
  if (!desc) add('error', page, 'missing meta description'); else {
    if (desc.length > 165) add('warn', page, `description ${desc.length} chars (>165)`);
    if (desc.length < 70) add('warn', page, `description only ${desc.length} chars`);
    (seen.desc.get(desc) || seen.desc.set(desc, []).get(desc)).push(page);
  }
  if (!canon) add('error', page, 'missing canonical');
  else {
    if (!canon.startsWith(ORIGIN + '/')) add('error', page, `canonical not on ${ORIGIN}: ${canon}`);
    else if (!noindex && canon.replace(ORIGIN, '') !== page) add('warn', page, `canonical path differs from page path: ${canon}`);
    (seen.canon.get(canon) || seen.canon.set(canon, []).get(canon)).push(page);
  }
  if (!noindex) {
    for (const k of ['og:title', 'og:description', 'og:image', 'og:url']) if (!metaBy('property', k)) add('warn', page, `missing ${k}`);
    const og = content('property', 'og:image');
    if (og && og.startsWith(ORIGIN + '/') && !exists(og.replace(ORIGIN, ''))) add('warn', page, `og:image file not in dist: ${og}`);
  }
  const body = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
  const h1 = (body.match(/<h1\b/gi) || []).length;
  if (h1 !== 1) add(h1 === 0 ? 'error' : 'warn', page, `${h1} <h1> elements (want exactly 1)`);

  const lds = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  if (!lds.length && !noindex) add('warn', page, 'no JSON-LD');
  for (const m of lds) {
    try { const j = JSON.parse(m[1]); (j['@graph'] || [j]).forEach((n) => checkNode(page, n)); }
    catch (e) { add('error', page, 'invalid JSON-LD: ' + e.message); }
  }
  for (const m of body.matchAll(/<img\b[^>]*>/gi)) {
    const a = attr(m[0], 'alt');
    if (a === undefined) add('error', page, `img without alt: ${(attr(m[0], 'src') || '').slice(0, 60)}`);
  }
  for (const m of body.matchAll(/<a\b[^>]*\bhref=["']([^"'#?]+)[^"']*["']/gi)) {
    let h = m[1].trim();
    if (h.startsWith(ORIGIN)) h = h.slice(ORIGIN.length) || '/';
    if (!h.startsWith('/') || h.startsWith('//')) continue;
    if (!exists(h)) add('error', page, `broken internal link: ${h}`);
  }
}
for (const [k, map] of Object.entries(seen)) for (const [v, list] of map)
  if (list.length > 1) add('error', list.join(' , '), `duplicate ${k}: "${v.slice(0, 70)}"`);

// Site-level
const need = ['robots.txt', 'llms.txt', 'llms-full.txt'];
for (const n of need) if (!exists('/' + n)) add('error', '(site)', `${n} missing in dist`);
const sm = files.filter((f) => /sitemap.*\.xml$/.test(f));
if (!sm.length) add('error', '(site)', 'no sitemap xml in dist');
else {
  const urls = new Set(sm.flatMap((f) => [...fs.readFileSync(f, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])));
  for (const f of pages) {
    const p = pagePath(f), html = fs.readFileSync(f, 'utf8');
    if (/noindex/i.test(html.match(/<meta[^>]*name=["']robots["'][^>]*>/i)?.[0] || '')) continue;
    if (/^\/(proto|review)\//.test(p)) continue;
    if (!urls.has(ORIGIN + p) && !urls.has(ORIGIN + p.replace(/\/$/, ''))) add('warn', p, 'not in sitemap');
  }
}
const robots = exists('/robots.txt') ? fs.readFileSync(path.join(dist, 'robots.txt'), 'utf8') : '';
for (const bot of ['Googlebot', 'Bingbot', 'OAI-SearchBot', 'PerplexityBot', 'Claude-SearchBot'])
  if (robots && !new RegExp(`User-agent:\\s*${bot}\\s*\\n\\s*Allow:\\s*/`, 'i').test(robots)) add('warn', '(site)', `robots.txt does not explicitly allow ${bot}`);
if (/Sitemap:/i.test(robots) === false && robots) add('error', '(site)', 'robots.txt has no Sitemap line');

const errors = issues.filter((i) => i.level === 'error'), warns = issues.filter((i) => i.level === 'warn');
for (const i of [...errors, ...warns]) console.log(`${i.level.toUpperCase().padEnd(5)} ${i.page}  ${i.msg}`);
console.log(`\n${pages.length} pages audited in ${dist}: ${errors.length} errors, ${warns.length} warnings`);
fs.writeFileSync(path.join(SITE_ROOT, 'scripts/seo/last-audit.json'), JSON.stringify({ date: new Date().toISOString(), pages: pages.length, issues }, null, 1));
process.exit(errors.length ? 1 : 0);
