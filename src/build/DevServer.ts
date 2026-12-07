import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';

/** Serves a folder of static files on localhost. */
export class DevServer {
  private static readonly types: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.woff2': 'font/woff2',
    '.txt': 'text/plain; charset=utf-8',
  };

  private readonly folder: string;
  private server?: Server;

  constructor(folder: string) {
    this.folder = folder;
  }

  /** Starts the server and returns the address of the site. Without `port` it takes a free port. */
  listen(port = 0): Promise<string> {
    this.server = createServer(async (request, response) => {
      try {
        const file = this.fileOf(request.url ?? '/');
        const body = await readFile(file);
        response.writeHead(200, { 'content-type': DevServer.types[extname(file)] ?? 'application/octet-stream' });
        response.end(body);
      } catch {
        response.writeHead(404).end('Not found');
      }
    });
    const server = this.server;
    return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`)));
  }

  close(): Promise<void> {
    return new Promise((resolve) => (this.server ? this.server.close(() => resolve()) : resolve()));
  }

  /** The file of an address. An address that cannot be decoded is an error. */
  private fileOf(address: string): string {
    const path = normalize(decodeURIComponent(new URL(address, 'http://localhost').pathname));
    return join(this.folder, path.endsWith('/') ? `${path}index.html` : path);
  }
}
