import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const env = loadEnv(mode, root, '');
  const basePath = env.VITE_BASE_PATH !== undefined ? env.VITE_BASE_PATH : (mode === 'production' ? '/guestfaculty/' : '/');
  return {
    base: basePath,
    plugins: [react(), tailwind()],
    server: { proxy: { '/api': `http://127.0.0.1:${env.PORT || 4000}` }, port: 5173, strictPort: true },
  };
});
