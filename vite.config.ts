import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { chapters } from './scripts/anleitung.ts';

/**
 * The help page reads the manual from docs/anleitung/. The production image does not contain docs/,
 * so the chapters become static files here: fresh from disk while developing, emitted when building.
 */
function anleitung(): Plugin {
  const files = () => {
    const cs = chapters();
    const out = new Map<string, string>([['index.json', JSON.stringify(cs.map((c) => ({ number: c.number, title: c.title })))]]);
    for (const c of cs) out.set(`${c.number}.json`, JSON.stringify(c));
    return out;
  };
  return {
    name: 'openverein-anleitung',
    configureServer(server) {
      server.middlewares.use('/anleitung', (req, res, next) => {
        const name = (req.url ?? '/').replace(/^\//, '').split('?')[0]!;
        const body = files().get(name);
        if (body === undefined) return next();
        res.setHeader('content-type', 'application/json; charset=utf-8');
        res.end(body);
      });
    },
    generateBundle() {
      for (const [name, source] of files()) this.emitFile({ type: 'asset', fileName: `anleitung/${name}`, source });
    },
  };
}

export default defineConfig({
  root: 'src/web',
  plugins: [react(), anleitung()],
  build: { outDir: '../../dist/web', emptyOutDir: true },
  server: { port: 5173, proxy: { '/api': 'http://localhost:3300' } },
});
