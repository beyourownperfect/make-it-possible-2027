import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { type Plugin, defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/** Writes sw.js with the list of every file the build produced. */
function offlineWorker(): Plugin {
  return {
    name: 'offline-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const publicFiles = readdirSync('public', { recursive: true, encoding: 'utf8' })
        .map((file) => file.replaceAll('\\', '/'))
        .filter((file) => statSync(join('public', file)).isFile());
      const files = [...Object.keys(bundle), ...publicFiles].sort();
      const template = readFileSync('offline/worker.js', 'utf8');

      const hash = createHash('sha256').update(template);
      for (const file of files) {
        const built = bundle[file];
        hash.update(file);
        hash.update(
          !built ? readFileSync(join('public', file)) : built.type === 'chunk' ? built.code : built.source,
        );
      }
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template
          .replace('__VERSION__', hash.digest('hex').slice(0, 12))
          .replace('__FILES__', JSON.stringify(files.map((file) => `./${file}`))),
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), offlineWorker()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-dom/client'],
          'ui-vendor': ['lucide-react', 'zod'],
          'motion-vendor': ['motion/react'],
        },
      },
    },
  },
});
