// Photo panel at /admin/. It exists only in `astro dev` and only answers this computer.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createLibrary, UserError } from './photos.mjs';

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
const MAX_UPLOAD = 40 * 1024 * 1024;

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_UPLOAD) throw new UserError('La foto pesa más de 40 MB.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/** Blocks other devices, and other websites open in the same browser. */
export function isAllowed({ address, method, headers }) {
  if (!LOOPBACK.has(address) || !LOCAL_HOST.test(headers.host ?? '')) return false;
  if (method === 'GET') return true;
  return headers['x-admin'] === '1' && (!headers.origin || headers.origin === `http://${headers.host}`);
}

export default function admin() {
  let root;
  return {
    name: 'photo-admin',
    hooks: {
      'astro:config:setup': ({ config }) => {
        root = fileURLToPath(config.root);
      },
      'astro:server:setup': ({ server }) => {
        const library = createLibrary(root);
        const handle = async (request, response) => {
          const url = new URL(request.url, 'http://localhost');
          const send = (status, body, type = 'application/json; charset=utf-8') => {
            response.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY' });
            response.end(type.startsWith('text/html') ? body : JSON.stringify(body));
          };
          if (!isAllowed({ address: request.socket.remoteAddress, method: request.method, headers: request.headers }))
            return send(403, { error: 'El panel solo funciona en la computadora donde está el sitio.' });
          try {
            const route = `${request.method} ${url.pathname}`;
            if (route === 'GET /admin/')
              return send(200, fs.readFileSync(new URL('./panel.html', import.meta.url), 'utf8'), 'text/html; charset=utf-8');
            if (route === 'GET /admin/api/photos/') return send(200, await library.list());
            if (route === 'POST /admin/api/photos/') return send(200, { src: await library.add(url.searchParams.get('name') ?? '', await readBody(request)) });
            if (route === 'DELETE /admin/api/photos/') return send(200, { ok: !(await library.remove(url.searchParams.get('src'))) });
            if (route === 'PUT /admin/api/slots/') return send(200, { ok: !(await library.assign(JSON.parse(await readBody(request)))) });
            const itemAction = { 'PUT /admin/api/items/': library.saveItem, 'DELETE /admin/api/items/': library.removeItem, 'POST /admin/api/items/move/': library.moveItem }[route];
            if (itemAction) return send(200, { ok: !(await itemAction(JSON.parse(await readBody(request)))) });
            return send(404, { error: 'No existe.' });
          } catch (error) {
            if (!(error instanceof UserError)) console.error(error);
            return send(error instanceof UserError ? 400 : 500, { error: error instanceof UserError ? error.message : 'Algo falló. Mirá la terminal.' });
          }
        };
        // First in the stack, so Astro does not answer /admin/ with its own 404.
        server.middlewares.stack.unshift({
          route: '',
          handle: (request, response, next) => (/^\/admin(\/|\?|$)/.test(request.url) ? handle(request, response) : next()),
        });
      },
    },
  };
}
