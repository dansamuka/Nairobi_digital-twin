import { defineConfig } from 'vite';

// index.html carries an import map so the source also runs without a build.
// The published build bundles those libraries, so the map and the preconnect
// hint are removed and the site needs no outside service to start.
const selfContained = {
  name: 'self-contained-build',
  apply: 'build',
  transformIndexHtml: {
    order: 'pre',
    handler: html => html
      .replace(/\s*<script type="importmap">[\s\S]*?<\/script>/, '')
      .replace(/\s*<link rel="preconnect"[^>]*>/g, '')
  }
};

export default defineConfig({
  base: './',
  server: { host: true },
  plugins: [selfContained],
  build: { target: 'es2022', chunkSizeWarningLimit: 900 }
});
