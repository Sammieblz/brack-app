import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import path from 'node:path';
import baseTailwind from '../../../apps/client/tailwind.config';

const client = path.resolve(__dirname, '../../../apps/client');
export default defineConfig({
  cacheDir: path.resolve(__dirname, '../../../node_modules/.vite/adaptive-overlays'),
  root: __dirname, publicDir: path.join(client, 'public'), plugins: [react()],
  resolve: { alias: [
    { find: /^@\/services\/local$/, replacement: path.join(__dirname, 'reader-data.ts') },
    ...['@/hooks/useAuth', '@/hooks/useGoals'].map((find) => ({ find, replacement: path.join(__dirname, 'reader-data.ts') })),
    ...['@capacitor/core', '@capacitor/haptics', '@capacitor/browser', '@capacitor/app-launcher'].map((find) => ({ find, replacement: path.join(__dirname, 'adapters.ts') })),
    { find: '@', replacement: path.join(client, 'src') },
  ] },
  css: { postcss: { plugins: [tailwindcss({ ...baseTailwind,
    content: [path.join(client, 'src/**/*.{ts,tsx}'), path.join(__dirname, '**/*.{ts,tsx}')],
  }), autoprefixer()] } },
  server: { host: '127.0.0.1', port: 8092, strictPort: true, hmr: false,
    fs: { allow: [path.resolve(__dirname, '../../..')] }, watch: { ignored: ['**/*.{test,spec}.{ts,tsx}'] } },
});
