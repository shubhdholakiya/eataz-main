import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'path';
import { componentTagger } from 'lovable-tagger';

const DEV_PROXY_TARGET = process.env.VITE_API_BASE_URL || 'http://localhost:5000';

export default defineConfig(({ mode }) => ({
  server: {
    host: '::',
    port: 5173,
    proxy: {
      '/api': {
        target: DEV_PROXY_TARGET,
        changeOrigin: true,
        secure: false,
      },
    },
  },
  plugins: [
    react(),
    mode === 'development' && componentTagger(),
  ].filter(Boolean),
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@features/demo': path.resolve(__dirname, './src/features/demo'),
      '@features/restaurant': path.resolve(__dirname, './src/features/restaurant'),
      '@shared': path.resolve(__dirname, './src/shared'),
    },
  },
}));
