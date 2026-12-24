// The blueprint page's local service (F-004-T01): the built page (web/) and its data over HTTP, for this Mac only. It
// listens on the loopback address, answers only a loopback Host (a DNS-rebinding page comes under its own name), and
// takes a save only from its own page. F-028-T01: it also answers how it is (`/app/health`), and it is the program of the
// installed app (app-install.ts), which names its folders and port in BLUEPRINTS_DATA, _PAGE and _PORT.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, resolve, sep } from 'node:path';

import type { PageError } from './page-types.ts';
import { listBlueprints, openPage, savePage, SavedError } from './page.ts';
import { picturesOf } from './pictures.ts';
import { SLUG, ToolError, VERSION_ID } from './store.ts';

const HOST = /^(?:localhost|127\.0\.0\.1)(?::\d+)?$/;
const MAX_BODY = 1024 * 1024;
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
};
const API = '/api/blueprints';
const PICTURE = /^\/api\/blueprints\/([^/]+)\/([^/]+)\/images\/([^/]+)$/;

class Refused extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function bodyOf(request: IncomingMessage): Promise<unknown> {
  if (!/^application\/json\b/.test(request.headers['content-type'] ?? '')) throw new Refused(415, 'send JSON');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    // Read to the end, so the sender gets the answer, but keep nothing past the limit.
    if (size <= MAX_BODY) chunks.push(chunk);
  }
  if (size > MAX_BODY) throw new Refused(413, 'more than 1 MB');
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new Refused(400, 'not valid JSON');
  }
}

async function answer(root: string, request: IncomingMessage, path: string): Promise<unknown> {
  const { method } = request;
  if (path === API && method === 'GET') return listBlueprints(root);
  const id = path.startsWith(`${API}/`) ? path.slice(API.length + 1) : undefined;
  if ((id === undefined && path !== API) || id?.includes('/')) throw new Refused(404, 'not found');
  if (id !== undefined && method === 'GET') return openPage(root, id);
  if (id !== undefined && method === 'PUT') return savePage(root, id, await bodyOf(request));
  throw new Refused(405, 'not allowed');
}

// A picture of the version, or undefined: the name asked is only compared with the version's own pictures.
function pictureAt(root: string, path: string) {
  const [, id = '', version = '', name] = PICTURE.exec(path) ?? [];
  if (!SLUG.test(id) || !VERSION_ID.test(version)) return undefined;
  return picturesOf(root, id, `v${version}`).pictures.find(({ file }) => file === name);
}

// A file of the built page; any other path is a route of the page, so it gets index.html.
function pageFile(web: string, path: string): string {
  let file = web;
  try {
    file = resolve(join(web, decodeURIComponent(path)));
  } catch {
    // a badly encoded path is no file
  }
  return file.startsWith(web + sep) && existsSync(file) && statSync(file).isFile() ? file : join(web, 'index.html');
}

/** The service over the data folder `root` and the built page's folder `webFolder`; the caller listens and closes. */
export function pageServer(root: string, webFolder: string, version = '0.0.0'): Server {
  const web = resolve(webFolder);
  let lastUse = new Date();
  // Saves on their way in: what a stop would lose. Edits not saved yet stay in the open page, which can save them
  // once the service runs again.
  let saving = 0;
  return createServer((request, response) => {
    const send = (status: number, type: string, body: string | Buffer) => {
      response.writeHead(status, {
        'content-type': type,
        'x-content-type-options': 'nosniff',
        'cache-control': 'no-store',
        // In a hidden frame the page would ping as itself and never stop.
        'content-security-policy': "frame-ancestors 'none'",
      });
      response.end(body);
    };
    const json = (status: number, value: unknown) =>
      send(status, 'application/json; charset=utf-8', JSON.stringify(value));
    const refuse = (status: number, value: PageError) => json(status, value);
    void (async () => {
      const { host = '', origin } = request.headers;
      if (!HOST.test(host) || (origin !== undefined && origin !== `http://${host}`)) {
        throw new Refused(403, 'only the page on this Mac may ask');
      }
      const path = (request.url ?? '/').split('?')[0]!;
      if (path === '/app/health' && request.method === 'GET') {
        return json(200, { app: 'blueprints', version, lastUse: lastUse.toISOString(), busy: saving > 0 });
      }
      // The browser says when another site's page asks; a link from there may open the page, and no more.
      const site = request.headers['sec-fetch-site'];
      const elsewhere = site === 'cross-site' || site === 'same-site';
      if (elsewhere && (path.startsWith('/api/') || request.method !== 'GET')) {
        throw new Refused(403, 'only the page on this Mac may ask');
      }
      if (path === '/app/ping') {
        if (request.method !== 'POST') throw new Refused(405, 'not allowed');
        // The only use: the open page's own ping. Another site can load a page or an image here, not send this Origin.
        if (origin !== undefined) lastUse = new Date();
        return json(200, {});
      }
      if (path.startsWith('/api/')) {
        const picture = pictureAt(root, path);
        if (picture) {
          if (request.method !== 'GET') throw new Refused(405, 'not allowed');
          let bytes: Buffer;
          try {
            bytes = readFileSync(picture.path);
          } catch {
            throw new Refused(404, `${picture.file} cannot be read.`);
          }
          return send(200, picture.type, bytes);
        }
        const save = request.method === 'PUT' ? 1 : 0;
        saving += save;
        try {
          return json(200, await answer(root, request, path));
        } finally {
          saving -= save;
        }
      }
      if (request.method !== 'GET') throw new Refused(405, 'not allowed');
      const file = pageFile(web, path);
      send(200, TYPES[extname(file)] ?? 'application/octet-stream', readFileSync(file));
    })().catch((error: unknown) => {
      // Nobody waits for this answer any more, or a part of it is out: a second head would throw where nothing catches.
      if (response.headersSent || response.destroyed) return void response.destroy();
      if (error instanceof Refused) return refuse(error.status, { error: error.message });
      // A data problem is the reader's to fix; its text never names the machine's folders.
      if (error instanceof ToolError) {
        const words = error.message.replaceAll(`${root}${sep}`, '');
        return refuse(400, { error: words, ...(error instanceof SavedError && { saved: true }) });
      }
      process.stderr.write(`${String(error)}\n`);
      refuse(500, { error: 'The blueprint service failed. Its terminal says why.' });
    });
  });
}

if (import.meta.main) {
  const { BLUEPRINTS_DATA, BLUEPRINTS_PAGE, BLUEPRINTS_PORT = '4340' } = process.env;
  const [root = BLUEPRINTS_DATA, port = BLUEPRINTS_PORT] = process.argv.slice(2);
  const web = BLUEPRINTS_PAGE ?? join(import.meta.dirname, '../dist/web/browser');
  if (!root || !existsSync(join(root, 'blueprints')) || !/^\d+$/.test(port)) {
    process.stderr.write('usage: npm run page -- <data-folder> [<port>]\n');
    process.exit(2);
  }
  if (!BLUEPRINTS_PAGE && !existsSync(join(web, 'index.html'))) {
    process.stderr.write('The page is not built: run npm run build:web first.\n');
    process.exit(2);
  }
  // Only an installed copy has this file.
  const app = join(import.meta.dirname, '../app.json');
  const { version } = (existsSync(app) ? JSON.parse(readFileSync(app, 'utf8')) : {}) as { version?: string };
  const server = pageServer(root, web, version);
  server.listen(Number(port), '127.0.0.1', () => {
    process.stdout.write(`Blueprints on http://127.0.0.1:${(server.address() as AddressInfo).port}\n`);
  });
  // A save in hand is finished; a browser's idle connection is not waited for. launchd allows 20 seconds.
  process.once('SIGTERM', () => {
    server.close(() => process.exit(0));
    server.closeIdleConnections();
    setTimeout(() => server.closeAllConnections(), 15_000).unref();
  });
}
