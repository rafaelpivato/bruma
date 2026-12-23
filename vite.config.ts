import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        sidepanel: resolve('sidepanel.html'),
        background: resolve('src/background.ts'),
      },
      output: { entryFileNames: 'assets/[name].js' },
    },
  },
});
