import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

function localVercelApiPlugin() {
  return {
    name: 'local-vercel-api',
    configureServer(server) {
      const env = loadEnv('development', process.cwd(), '');
      for (const [k, v] of Object.entries(env)) {
        if (!process.env[k]) process.env[k] = v;
      }

      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) return next();

        const routeName = req.url.split('?')[0].replace(/^\/api\//, '').replace(/\/$/, '');
        if (!routeName || routeName.startsWith('_')) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: 'Not found' }));
          return;
        }

        const filePath = path.resolve(process.cwd(), 'api', `${routeName}.js`);
        if (!fs.existsSync(filePath)) return next();

        try {
          const chunks = [];
          for await (const chunk of req) chunks.push(chunk);
          const rawBody = Buffer.concat(chunks).toString('utf8');
          req.body = rawBody ? JSON.parse(rawBody) : {};

          const wrappedRes = {
            statusCode: 200,
            headers: { 'Content-Type': 'application/json' },
            setHeader(k, v) {
              this.headers[k] = v;
            },
            status(code) {
              this.statusCode = code;
              return this;
            },
            json(payload) {
              res.statusCode = this.statusCode;
              for (const [k, v] of Object.entries(this.headers)) {
                res.setHeader(k, v);
              }
              res.end(JSON.stringify(payload));
            },
            send(body) {
              res.statusCode = this.statusCode;
              res.end(typeof body === 'string' ? body : JSON.stringify(body));
            },
          };

          const mod = await import(`${pathToFileURL(filePath).href}?t=${Date.now()}`);
          await mod.default(req, wrappedRes);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: err.message || 'Local API middleware error' }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localVercelApiPlugin()],
});
