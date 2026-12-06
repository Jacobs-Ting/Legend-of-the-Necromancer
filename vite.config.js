import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { copyFileSync, renameSync } from 'node:fs';

// 建置為「單一 HTML 檔」：所有 JS、CSS、JSON 都內嵌，
// 產出的 index.html 可直接雙擊（file://）執行，也可部署到 GitHub Pages / Netlify。
// 開發時入口為 dev.html（npm run dev）。
export default defineConfig({
  base: './',
  plugins: [
    viteSingleFile(),
    {
      name: 'emit-root-index',
      closeBundle() {
        renameSync('dist/dev.html', 'dist/index.html');
        copyFileSync('dist/index.html', 'index.html'); // 專案根目錄的可直接執行版本
      },
    },
  ],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 3000,
    rollupOptions: { input: 'dev.html' },
  },
  server: { host: true, open: '/dev.html' },
});
