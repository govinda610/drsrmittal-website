// Tiny separate Cloudflare Worker: once a day it calls the site's reminder endpoint.
// Pages Functions cannot run on a schedule, so this Worker does it. See README.md in the parent folder.
export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(
      fetch(`${env.SITE_URL}/api/visits/desk/remind`, {
        method: 'POST',
        headers: { authorization: `Bearer ${env.DESK_API_TOKEN}`, 'content-type': 'application/json' },
        body: JSON.stringify({ days: 1 }), // tomorrow's patients; safe to call twice (it never sends twice)
      }).then(async (r) => { if (!r.ok) throw new Error(`remind failed: ${r.status} ${await r.text()}`); }),
    );
  },
};
