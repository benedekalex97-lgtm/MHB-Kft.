import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const srcDir = fileURLToPath(new URL('./src', import.meta.url));
const outDir = fileURLToPath(new URL('./dist', import.meta.url));

/**
 * Útvonalak → belépő HTML.
 * Új ügyféldemó: saját mappa az `src/` alatt (index.html + helyi stílus és szkript),
 * majd egy új sor ide. Az `index` az alapértelmezett útvonal (`/`).
 */
const pages = {
  index: `${srcDir}/index.html`,
  'neptun-olaj': `${srcDir}/neptun-olaj/index.html`,
};

/**
 * A demók nem küldenek adatot: nincs fetch/XHR/beacon (connect-src 'none'),
 * és semmilyen űrlap nem navigálhat el (form-action 'none').
 * Csak a buildbe kerül, mert a fejlesztői szerver HMR-je websocketet használ.
 */
export const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'none'",
  "form-action 'none'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
].join('; ');

function contentSecurityPolicyMeta(): Plugin {
  return {
    name: 'demo-csp-meta',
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

export default defineConfig({
  root: srcDir,
  base: './',
  publicDir: false,
  plugins: [contentSecurityPolicyMeta()],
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
});
