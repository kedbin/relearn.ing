import type { APIRoute } from 'astro';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const kernel = resolve(dirname(require.resolve('unkernel/web')), '..');
const terminal = resolve(dirname(require.resolve('@wterm/dom')), '..');

export const GET: APIRoute = () => {
  const sources = [
    'Unkernel 0.3.0-261202-b033dc7 and its build scripts, patches and pinned inputs:',
    'https://github.com/pithings/unkernel/tree/v0.3.0-261202-b033dc7',
    'https://github.com/pithings/unkernel/releases/tag/v0.3.0-261202-b033dc7',
    'Linux 7.3.4, base commit 7595a62d45ee1a2297eafa5f2ef5d0a45142d84d:',
    'https://cdn.kernel.org/pub/linux/kernel/v7.x/linux-7.3.4.tar.xz',
    'BusyBox 1.37.0: https://busybox.net/downloads/busybox-1.37.0.tar.bz2',
    'Alpine BusyBox 1.37.0-r31 build config and patches:',
    'https://gitlab.alpinelinux.org/alpine/aports/-/tree/c3ef5d10e6ef6528852c51f0564963e2f8c1be19/main/busybox',
    'WTerm 0.5.10: https://github.com/vercel-labs/wterm (DOM renderer and terminal core)',
    'The WTerm stylesheet is adapted to the relearn.ing palette.',
  ].join('\n');
  const notices = [sources, ...['LICENSE', 'LICENSE-MIT', 'THIRD-PARTY.md'].map((file) =>
    readFileSync(resolve(kernel, file), 'utf8')), readFileSync(resolve(terminal, 'LICENSE'), 'utf8')];
  return new Response(notices.join('\n\n———\n\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
