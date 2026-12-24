// Production hardening, run at the end of `astro build` (never in dev):
//  1. drop the prototype/debug pages and the review-comment script from the deployed site;
//  2. write dist/_headers for Cloudflare Pages: a strict Content-Security-Policy whose script-src lists the
//     SHA-256 of every inline script actually present in the built pages, plus the usual security headers.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const DROP = ["proto", "review", "p2"]; // p2: a retired prototype's model, not used by the site

function htmlFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? htmlFiles(p) : e.name.endsWith(".html") ? [p] : [];
  });
}

function inlineScriptHashes(dist) {
  const hashes = new Set();
  for (const f of htmlFiles(dist)) {
    const html = fs.readFileSync(f, "utf8");
    for (const [, attrs, body] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
      if (/\bsrc=/.test(attrs)) continue;                                   // external file: covered by 'self'
      const type = /\btype="([^"]+)"/.exec(attrs)?.[1];
      if (type && type !== "module" && type !== "text/javascript") continue; // JSON data blocks never execute
      hashes.add(`'sha256-${crypto.createHash("sha256").update(body, "utf8").digest("base64")}'`);
    }
  }
  return [...hashes].sort();
}

export function headersFile(hashes) {
  const csp = [
    "default-src 'self'",
    // Cloudflare Web Analytics (cookieless visitor counts) is injected by Cloudflare on the real domain
    `script-src 'self' ${hashes.join(" ")} https://static.cloudflareinsights.com`,
    "style-src 'self' 'unsafe-inline'",          // inline styles only; scripts stay hash-locked
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self' https://cloudflareinsights.com",
    "media-src 'self'",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
  return `/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()
  Cross-Origin-Opener-Policy: same-origin

/_astro/*
  Cache-Control: public, max-age=31536000, immutable

/visits/desk/*
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-store

/visits/status/*
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-store

https://:project.pages.dev/*
  X-Robots-Tag: noindex

https://:version.:project.pages.dev/*
  X-Robots-Tag: noindex
`;
}

export default function harden() {
  return {
    name: "production-hardening",
    hooks: {
      "astro:build:done": ({ dir, logger }) => {
        const dist = fileURLToPath(dir);
        for (const d of DROP) fs.rmSync(path.join(dist, d), { recursive: true, force: true });
        const hashes = inlineScriptHashes(dist);
        fs.writeFileSync(path.join(dist, "_headers"), headersFile(hashes));
        logger.info(`removed ${DROP.join(", ")}; _headers written with ${hashes.length} inline-script hashes`);
      },
    },
  };
}
