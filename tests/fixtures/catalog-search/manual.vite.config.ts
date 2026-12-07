import path from 'node:path';
import base from './vite.config';
export default { ...base, cacheDir: path.resolve(__dirname, '../../../node_modules/.vite/acquisition-manual'), server: { ...base.server, port: 8108 } };
