import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const base = env.VITE_BASE_PATH || '/';

  return {
    base,
    plugins: [react()],
    server: {
      port: 5173,
      host: true,
      proxy: {
        '/identity-api': {
          target: env.VITE_IDENTITY_PROXY_TARGET || 'http://localhost:5056',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/identity-api/, ''),
        },
        '/documents-api': {
          target: env.VITE_DOCUMENTS_PROXY_TARGET || 'http://localhost:5157',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/documents-api/, ''),
        },
        '/workflow-api': {
          target: env.VITE_WORKFLOW_PROXY_TARGET || 'http://localhost:5171',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/workflow-api/, ''),
        },
      },
    },
    preview: {
      port: 4173,
      host: true,
    },
  };
});
