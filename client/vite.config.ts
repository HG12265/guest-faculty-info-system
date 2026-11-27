import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const env = loadEnv(mode, root, '');
  const port = Number(env.PORT || 4000);
  const basePath = env.VITE_BASE_PATH || (mode === 'development' && !env.VITE_BASE_PATH ? '/' : '/guestfaculty/');
  return {
    base: basePath,
    plugins: [react(), tailwind()],
    server: {
      proxy: {
        [`${basePath}api`]: {
          target: `http://127.0.0.1:${port}`,
          rewrite: path => path.replace(new RegExp(`^${basePath}`), '/'),
        },
        '/api': `http://127.0.0.1:${port}`,
      },
      port: 5173,
      strictPort: true,
    },
  };
});
