import { copyFileSync, existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const distDir = resolve(process.cwd(), 'dist');
const indexFile = resolve(distDir, 'index.html');

if (!existsSync(indexFile)) {
  console.error('dist/index.html not found — run the build first.');
  process.exit(1);
}

// GitHub Pages has no SPA rewrites. Serving the app shell as 404.html lets the SPA boot for
// deep links such as /pulse-chat/dashboard and /pulse-chat/chat on a hard refresh.
copyFileSync(indexFile, resolve(distDir, '404.html'));

// Stop GitHub Pages from running Jekyll over the build output.
writeFileSync(resolve(distDir, '.nojekyll'), '');

console.log('Prepared dist/ for GitHub Pages (404.html SPA fallback + .nojekyll).');
