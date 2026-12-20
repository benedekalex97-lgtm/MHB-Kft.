import { readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite';
import { handleInquiry, type InquiryEnv } from './server/inquiry-handler.ts';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const srcDir = resolve(rootDir, 'src');
const partialsDir = resolve(srcDir, 'partials');
const publicDir = resolve(rootDir, 'public');
const outDir = resolve(rootDir, 'dist');

/** Útvonalak → belépő HTML. Új oldal: mappa az `src/` alatt egy index.html-lel, és egy sor ide. */
export const pages = {
  index: resolve(srcDir, 'index.html'),
  'etolaj-ertekesites': resolve(srcDir, 'etolaj-ertekesites/index.html'),
  'hasznalt-etolaj-elszallitas': resolve(srcDir, 'hasznalt-etolaj-elszallitas/index.html'),
  'etelmaradek-elszallitas': resolve(srcDir, 'etelmaradek-elszallitas/index.html'),
  'zsirfogo-tisztitas': resolve(srcDir, 'zsirfogo-tisztitas/index.html'),
  adatkezeles: resolve(srcDir, 'adatkezeles/index.html'),
  impresszum: resolve(srcDir, 'impresszum/index.html'),
  '404': resolve(srcDir, '404.html'),
};

/**
 * Tartalombiztonsági szabályok. Az oldal csak a saját eredetéről tölt be bármit, és csak
 * a saját /api/megkereses végpontjára küld (connect-src 'self'). Űrlap nem navigálhat el.
 * A buildbe meta-elemként kerül; élesben a vercel.json fejlécei ugyanezt adják
 * (kiegészítve a csak fejlécben érvényes frame-ancestors szabállyal).
 */
export const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "form-action 'none'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
].join('; ');

function contentSecurityPolicyMeta(): Plugin {
  return {
    name: 'neptun-csp-meta',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: contentSecurityPolicy },
        injectTo: 'head-prepend',
      },
    ],
  };
}

const INCLUDE = /<!--\s*@include\s+([\w./-]+)\s*-->/g;

/** `<!-- @include fajl.html -->` → az `src/partials` alatti fájl tartalma (egymásba ágyazva is). */
export function expandIncludes(html: string, stack: string[] = []): string {
  return html.replace(INCLUDE, (_match, file: string) => {
    const path = resolve(partialsDir, file);
    if (!path.startsWith(partialsDir + sep)) throw new Error(`Az include a partials mappán kívülre mutat: ${file}`);
    if (stack.includes(path)) {
      throw new Error(`Körkörös include: ${[...stack, path].map((p) => relative(partialsDir, p)).join(' → ')}`);
    }
    return expandIncludes(readFileSync(path, 'utf8').trim(), [...stack, path]);
  });
}

function htmlIncludes(): Plugin {
  return {
    name: 'neptun-html-includes',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => expandIncludes(html),
    },
    configureServer(server) {
      server.watcher.add(partialsDir);
      server.watcher.on('change', (file) => {
        if (file.startsWith(partialsDir)) server.ws.send({ type: 'full-reload' });
      });
    },
  };
}

/** Helyi futtatáskor az /api/megkereses ugyanazt a kezelőt hívja, mint a Vercel-függvény. */
function inquiryApi(env: InquiryEnv): Plugin {
  const middleware: Connect.NextHandleFunction = (req, res, next) => {
    if (!req.url || new URL(req.url, 'http://localhost').pathname !== '/api/megkereses') {
      next();
      return;
    }
    forward(req, res, env).catch(next);
  };
  return {
    name: 'neptun-inquiry-api',
    configureServer: (server) => {
      server.middlewares.use(middleware);
    },
    configurePreviewServer: (server) => {
      server.middlewares.use(middleware);
    },
  };
}

async function forward(req: IncomingMessage, res: ServerResponse, env: InquiryEnv): Promise<void> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === 'string') headers.set(key, value);
  }
  const method = req.method ?? 'GET';
  const request = new Request(new URL(req.url ?? '/', 'http://localhost'), {
    method,
    headers,
    body: method === 'GET' || method === 'HEAD' ? undefined : Buffer.concat(chunks),
  });
  const response = await handleInquiry(request, env, fetch, (message) => process.stderr.write(`${message}\n`));
  res.statusCode = response.status;
  response.headers.forEach((value, key) => res.setHeader(key, value));
  res.end(Buffer.from(await response.arrayBuffer()));
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, rootDir, '');
  return {
    root: srcDir,
    base: '/',
    publicDir,
    plugins: [
      htmlIncludes(),
      contentSecurityPolicyMeta(),
      inquiryApi({ RESEND_API_KEY: env.RESEND_API_KEY, MAIL_FROM: env.MAIL_FROM, MAIL_TO: env.MAIL_TO }),
    ],
    build: {
      outDir,
      emptyOutDir: true,
      rolldownOptions: {
        input: pages,
      },
    },
    preview: {
      port: 4173,
    },
  };
});
