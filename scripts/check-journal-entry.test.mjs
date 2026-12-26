import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./check-journal-entry.mjs', import.meta.url));

function run(args) {
  return spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
}

function tempEntry(t, contents) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'journal-check-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'entry-999.md');
  fs.writeFileSync(file, contents, 'utf8');
  return file;
}

// Keys deliberately out of CANONICAL_FRONTMATTER_ORDER, so a rewrite is pending.
const OUT_OF_ORDER = `---
summary: "Keys out of canonical order."
title: "Guard test"
date: "2026-01-01"
status: "Published"
category: "Relearn Life / Test"
highlights: []
---

Body.
`;

const COMPLETE = OUT_OF_ORDER.replace(
  'highlights: []',
  'highlights: []\npublish_social: false\nlinkedin: ""\nthreads: ""'
);

test('rejects more than one selector instead of silently picking one', () => {
  const result = run(['--entry', 'entry-080', '--filename', 'entry-080.md']);
  assert.equal(result.status, 1);
  assert.match(result.stderr + result.stdout, /exactly one of --all, --entry, --filename, or --file/);
});

test('--fix leaves a file with outstanding issues untouched', (t) => {
  const file = tempEntry(t, OUT_OF_ORDER); // missing recommended keys, rewrite pending
  const before = fs.readFileSync(file, 'utf8');
  const result = run(['--file', file, '--fix']);
  assert.equal(result.status, 1);
  assert.equal(fs.readFileSync(file, 'utf8'), before, '--fix rewrote a file that still has issues');
});

test('--fix still rewrites a clean file into canonical form', (t) => {
  const file = tempEntry(t, COMPLETE);
  const before = fs.readFileSync(file, 'utf8');
  const result = run(['--file', file, '--fix']);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /🔧/);
  assert.notEqual(fs.readFileSync(file, 'utf8'), before, '--fix did not canonicalize the key order');
  const recheck = run(['--file', file]);
  assert.equal(recheck.status, 0, recheck.stdout + recheck.stderr);
});

test('reports unserializable frontmatter as an issue instead of crashing', (t) => {
  // An unquoted YAML date parses as a Date object, which the serializer rejects.
  const file = tempEntry(t, COMPLETE.replace('date: "2026-01-01"', 'date: 2026-01-01'));
  const result = run(['--file', file]);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /frontmatter cannot be serialized/);
  assert.doesNotMatch(result.stderr, /\n\s+at /, 'crashed with a stack trace instead of reporting the issue');
});
