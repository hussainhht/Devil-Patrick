import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'serve' && !isPreview ? '/' : '/Devil-Patrick/',
  plugins: [{
    name: 'project-license',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'licenses/Project-MIT.txt',
        source: readFileSync(new URL('./LICENSE', import.meta.url), 'utf8'),
      });
    },
  }],
}));
