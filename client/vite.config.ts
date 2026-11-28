import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const env = loadEnv(mode, root, '');
  const basePath = env.VITE_BASE_PATH || '/guestfaculty/';
  const port = Number(env.PORT || 4000);
  const apiPrefix = `${basePath.replace(/\/$/, '')}/api`;
  return {
    base: basePath,
    plugins: [react(), tailwind()],
    server: {
      proxy: {
        [apiPrefix]: {
          target: `http://127.0.0.1:${port}`,
          rewrite: path => path.replace(new RegExp(`^${basePath.replace(/\/$/, '')}`), ''),
        },
        '/api': `http://127.0.0.1:${port}`,
      },
      port: 5173,
      strictPort: true,
    },
  };
});
