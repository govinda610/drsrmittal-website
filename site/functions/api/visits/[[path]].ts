// Cloudflare Pages Function: /api/visits/*  (D1 binding "DB"). Logic lives in src/server/visits.
import { handle } from '../../../src/server/visits/router.ts';
import { d1Db } from '../../../src/server/visits/db.ts';
import { createNotifier } from '../../../src/server/visits/notifier.ts';

export const onRequest = async ({ request, env }: { request: Request; env: any }) =>
  handle(request, {
    db: d1Db(env.DB),
    notifier: createNotifier(env),
    deskPasscode: env.DESK_PASSCODE,
    deskApiToken: env.DESK_API_TOKEN,
  });
