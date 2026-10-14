import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

declare const process: any;

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const basePath = env.VITE_BASE_PATH || (command === 'build' ? '/daily_service/' : '/dev/');

  return {
    plugins: [react()],
    base: basePath,
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom', 'react-router-dom'],
            'vendor-icons': ['lucide-react'],
          },
        },
      },
    },
    server: {
      port: 8091,
      host: '127.0.0.1',
      allowedHosts: true,
      proxy: {
        '/dev/api': {
          target: 'http://127.0.0.1:3003',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/dev\/api/, '/api'),
        },
        '/daily_service/api': {
          target: 'http://127.0.0.1:3003',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/daily_service\/api/, '/api'),
        },
        '/api': {
          target: 'http://127.0.0.1:3003',
          changeOrigin: true,
        },
      },
    },
  };
});
