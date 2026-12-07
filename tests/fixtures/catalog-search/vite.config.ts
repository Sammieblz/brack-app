import path from 'node:path';
import base from '../adaptive-shell/vite.config';
const aliases = base.resolve?.alias;
if (!Array.isArray(aliases)) throw new Error('Expected fixture aliases');
export default { ...base, root: __dirname, cacheDir: path.resolve(__dirname, '../../../node_modules/.vite/catalog-search'),
  resolve: { alias: [
    ...['@/hooks/useAuth', '@/hooks/useBooks'].map(find => ({ find, replacement: path.join(__dirname, 'api.ts') })),
    { find: /^@\/services\/api$/, replacement: path.join(__dirname, 'api.ts') },
    { find: '@/utils/offlineOperation', replacement: path.join(__dirname, 'api.ts') }, ...aliases,
  ] }, server: { ...base.server, port: 8107 } };
