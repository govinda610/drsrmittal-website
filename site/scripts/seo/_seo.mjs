// Loads src/lib/seo (TypeScript with extensionless imports) into plain Node 22.18+ using
// built-in type stripping plus a tiny resolve hook that appends ".ts". No extra dependencies.
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const SITE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('.') && !path.extname(specifier) && context.parentURL?.startsWith('file:')) {
      const file = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier + '.ts');
      if (existsSync(file)) return next(pathToFileURL(file).href, context);
    }
    return next(specifier, context);
  },
});

export const loadSeo = () => import(pathToFileURL(path.join(SITE_ROOT, 'src/lib/seo/index.ts')).href);
