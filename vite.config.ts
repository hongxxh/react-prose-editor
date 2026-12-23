import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type UserConfig } from 'vite';
import react from '@vitejs/plugin-react';
import dts from 'vite-plugin-dts';

const root = __dirname;
const isExternal = (id: string) =>
  /^(react|react-dom)(\/|$)/.test(id) ||
  /^prosemirror-/.test(id);

const libConfig: UserConfig = {
  plugins: [
    react(),
    dts({
      tsconfigPath: path.resolve(root, 'tsconfig.build.json'),
      entryRoot: path.resolve(root, 'src'),
      insertTypesEntry: true,
    }),
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    lib: {
      entry: path.resolve(root, 'src/index.ts'),
      name: 'UgRichEditor',
      formats: ['es', 'cjs'],
      fileName: (format) => (format === 'es' ? 'index.mjs' : 'index.cjs'),
    },
    rollupOptions: {
      external: isExternal,
      output: {
        exports: 'named',
        assetFileNames: (assetInfo) =>
          assetInfo.name && assetInfo.name.endsWith('.css') ? 'style.css' : '[name][extname]',
      },
    },
  },
};

const demoConfig: UserConfig = {
  base: './',
  resolve: {
    alias: {
      'rich-editor': path.resolve(root, 'src/index.ts'),
    },
  },
  plugins: [react()],
  build: {
    outDir: 'demo-dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1000,
  },
};

export default defineConfig(({ command, mode }) => {
  if (command === 'build' && mode !== 'demo') {
    return libConfig;
  }
  return demoConfig;
});
