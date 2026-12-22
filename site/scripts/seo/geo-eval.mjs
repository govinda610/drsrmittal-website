#!/usr/bin/env node
// GEO baseline: ask fixed prompts to (a) LLMs through `pi -p` (parametric knowledge, no tools, NOT the paid Gemini API)
// and (b) the local web-search MCP (proxy for "which sources rank"). Records whether Dr. Mittal / the site / the book appear.
// Usage: node scripts/seo/geo-eval.mjs [--label baseline] [--models zai/glm-5.3-flash,minimax/MiniMax-M3.1-Flash]
//        [--engines llm,search] [--only p01,p13] [--out research/tech/geo_baseline_2026-12-13.json]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { SITE_ROOT } from './_seo.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > -1 ? process.argv[i + 1] : d; };
const label = arg('label', 'baseline');
const models = arg('models', 'zai/glm-5.3-flash,minimax/MiniMax-M3.1-Flash').split(',').filter(Boolean);
const engines = arg('engines', 'llm,search').split(',');
const only = arg('only', '') ? arg('only', '').split(',') : null;
const out = path.resolve(SITE_ROOT, '..', arg('out', 'research/tech/geo_baseline_2026-12-13.json'));
const MCP = process.env.WEB_SEARCH_MCP || 'http://127.0.0.1:8765/mcp';
const prompts = JSON.parse(fs.readFileSync(path.join(SITE_ROOT, 'scripts/seo/geo-prompts.json'), 'utf8')).filter((p) => !only || only.includes(p.id));

const RX = {
  person: /\bS\.?\s?R\.?\s*Mittal\b|\bSita\s?ram Mittal\b|\bSitaram Mittal\b|एस\.?\s?आर\.?\s*मित्तल|सीताराम मित्तल/i,
  site: /drsrmittal\.com/i,
  book: /Insights into Electrocardiograms/i,
};
const detect = (text) => Object.fromEntries(Object.entries(RX).map(([k, r]) => [k, r.test(text)]));

function runPi(model, prompt) {
  return new Promise((resolve) => {
    // Neutral setup: no tools, skills, context files or project cwd, so the model answers from memory like a plain chatbot.
    const sys = 'You are a helpful assistant answering general-knowledge questions. Answer directly and concisely (under 250 words). If you do not know, say so.';
    const p = spawn('pi', ['-p', '--no-session', '--no-tools', '--no-extensions', '--no-skills', '--no-context-files', '--no-prompt-templates', '--system-prompt', sys, '--model', model, '--thinking', 'off', prompt], { stdio: ['ignore', 'pipe', 'pipe'], cwd: os.tmpdir() });
    let o = '', e = '';
    const t = setTimeout(() => p.kill(), 120000);
    p.stdout.on('data', (d) => (o += d)); p.stderr.on('data', (d) => (e += d));
    p.on('close', (code) => { clearTimeout(t); resolve({ ok: code === 0 && o.trim().length > 0, text: o.trim(), err: code ? e.slice(-300) : '' }); });
  });
}

async function mcpSession() {
  const H = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
  const r = await fetch(MCP, { method: 'POST', headers: H, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'geo-eval', version: '1' } } }) });
  const sid = r.headers.get('mcp-session-id');
  await fetch(MCP, { method: 'POST', headers: { ...H, 'mcp-session-id': sid }, body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) });
  let id = 2;
  return async (name, args) => {
    const res = await fetch(MCP, { method: 'POST', headers: { ...H, 'mcp-session-id': sid }, body: JSON.stringify({ jsonrpc: '2.0', id: id++, method: 'tools/call', params: { name, arguments: args } }) });
    const j = await res.json();
    return (j.result?.content || []).map((c) => c.text).join('\n');
  };
}

function parseResults(text) {
  const items = [];
  for (const m of text.matchAll(/^\s*(\d+)\.\s+(.+?)\n\s+(https?:\/\/\S+)\n?([^\n]*)/gm)) items.push({ rank: +m[1], title: m[2].trim(), url: m[3], snippet: m[4].trim() });
  return items;
}

async function pool(items, n, fn) {
  const res = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; res[k] = await fn(items[k]); } }));
  return res;
}

const result = { label, date: new Date().toISOString(), prompts: prompts.length, engines, models, results: [] };

if (engines.includes('llm')) {
  const jobs = prompts.flatMap((p) => models.map((m) => ({ p, m })));
  const rows = await pool(jobs, 4, async ({ p, m }) => {
    const r = await runPi(m, p.q);
    console.log('llm', m, p.id, r.ok ? 'ok' : 'FAIL ' + r.err);
    return { engine: 'llm', model: m, id: p.id, cat: p.cat, q: p.q, ok: r.ok, answer: r.text, error: r.err || undefined, mentions: detect(r.text) };
  });
  result.results.push(...rows);
}

if (engines.includes('search')) {
  const call = await mcpSession();
  for (const p of prompts) {
    const text = await call('web_search', { query: p.q, num_results: 10 });
    const items = parseResults(text);
    const hit = items.find((i) => RX.site.test(i.url) || RX.person.test(i.title + ' ' + i.snippet));
    console.log('search', p.id, items.length, 'results', hit ? 'HIT rank ' + hit.rank : 'no hit');
    result.results.push({ engine: 'search', id: p.id, cat: p.cat, q: p.q, ok: items.length > 0, top: items.map((i) => ({ rank: i.rank, url: i.url, title: i.title })),
      mentions: detect(text), siteRank: items.find((i) => RX.site.test(i.url))?.rank ?? null, personRank: hit?.rank ?? null });
  }
}

const by = (e) => result.results.filter((r) => r.engine === e);
result.summary = {
  llm_person_mentions: by('llm').filter((r) => r.mentions.person).length + '/' + by('llm').length,
  llm_site_mentions: by('llm').filter((r) => r.mentions.site).length,
  search_person_hits: by('search').filter((r) => r.personRank).length + '/' + by('search').length,
  search_site_hits: by('search').filter((r) => r.siteRank).length,
  note: 'mentions are regex matches; read entity-prompt answers (p01-p06) manually for hallucinated facts (record in review field).',
};
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(result, null, 1));
console.log('wrote', out, JSON.stringify(result.summary));
