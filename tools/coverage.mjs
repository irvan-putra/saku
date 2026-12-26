#!/usr/bin/env node
// Measures what the site's own script executes in a real browser.
//
//     node tools/coverage.mjs
//
// Serves site/ over http (the page fetches demo.kdbx, which file:// refuses),
// loads it in headless Chrome, opens the demo vault with the password the page
// itself prints, searches it, locks it again, then prints the ranges V8
// executed. Exits non-zero when a check fails, so a run that breaks the page is
// red.
//
// Needs Node 22 or newer (the CDP client is the global WebSocket) and a
// Chrome/Chromium binary (CHROME_PATH overrides the search).

import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { collect } = require('./v8-coverage.cjs');

const SITE = join(dirname(fileURLToPath(import.meta.url)), '..', 'site');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.kdbx': 'application/octet-stream',
  '.wasm': 'application/wasm',
};

const server = createServer(async (request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname));
  const file = join(SITE, path === '/' ? 'index.html' : path);
  try {
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end('not found');
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}/`;

const checks = [];
function check(name, ok, detail) {
  checks.push({ name, ok, detail });
}

async function evaluate(cdp, sessionId, expression) {
  const result = await cdp.send(
    'Runtime.evaluate',
    { expression, returnByValue: true, awaitPromise: true },
    sessionId
  );
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  }
  return result.result.value;
}

async function waitFor(cdp, sessionId, sleep, expression, done, tries = 300) {
  let value = '';
  for (let i = 0; i < tries; i += 1) {
    value = await evaluate(cdp, sessionId, expression);
    if (done(value)) return value;
    await sleep(100);
  }
  return value;
}

let result;
try {
  result = await collect({
    url: base,
    settleMs: 300,
    setup: async ({ cdp, sessionId, sleep }) => {
      const start = await evaluate(
        cdp,
        sessionId,
        'JSON.stringify([document.getElementById("locked").hidden, document.getElementById("unlocked").hidden])'
      );
      check('the page starts locked', start === '[false,true]', start);

      await evaluate(cdp, sessionId, 'document.getElementById("demo").click()');

      const opened = await waitFor(
        cdp,
        sessionId,
        sleep,
        'JSON.stringify([document.getElementById("unlocked").hidden, document.getElementById("vname").textContent, document.querySelectorAll("#list li").length, document.getElementById("err").textContent])',
        (v) => JSON.parse(v)[0] === false || JSON.parse(v)[3] !== ''
      );
      const [hidden, name, rows, error] = JSON.parse(opened);
      check('the demo vault unlocks', hidden === false && error === '', `${opened} error=${error}`);
      check('the vault names itself and lists its entries', name.length > 0 && rows > 1, `${name} / ${rows} rows`);

      const all = await evaluate(cdp, sessionId, 'document.querySelectorAll("#list li").length');
      await evaluate(
        cdp,
        sessionId,
        '(function () { var q = document.getElementById("q"); q.value = "zzz-no-such-entry"; q.dispatchEvent(new Event("input", {bubbles: true})); })()'
      );
      const filtered = await waitFor(
        cdp,
        sessionId,
        sleep,
        'document.querySelectorAll("#list li").length',
        (v) => v < all
      );
      check('search narrows the list', filtered < all, `${filtered} of ${all}`);

      await evaluate(
        cdp,
        sessionId,
        '(function () { var q = document.getElementById("q"); q.value = ""; q.dispatchEvent(new Event("input", {bubbles: true})); })()'
      );
      await evaluate(cdp, sessionId, 'document.getElementById("lock").click()');
      const locked = await waitFor(
        cdp,
        sessionId,
        sleep,
        'JSON.stringify([document.getElementById("locked").hidden, document.getElementById("unlocked").hidden])',
        (v) => JSON.parse(v)[1] === true
      );
      check('locking returns to the locked card', locked === '[false,true]', locked);
    },
  });
} finally {
  server.close();
}

for (const { name, ok, detail } of checks) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ' :: got ' + detail}`);
}

const totals = new Map();
for (const entry of result.scripts) {
  if (!entry.url) continue;
  let covered = 0;
  let total = 0;
  for (const fn of entry.functions) {
    for (const range of fn.ranges) {
      total += 1;
      if (range.count > 0) covered += 1;
    }
  }
  const previous = totals.get(entry.url) || { covered: 0, total: 0 };
  totals.set(entry.url, { covered: previous.covered + covered, total: previous.total + total });
}
const files = [...totals.entries()]
  .map(([url, counts]) => ({ url, ...counts }))
  .sort((a, b) => a.url.localeCompare(b.url));
const covered = files.reduce((n, f) => n + f.covered, 0);
const total = files.reduce((n, f) => n + f.total, 0);
console.log(`browser coverage (saku): ${files.length} scripts, ranges ${covered}/${total}`);
for (const f of files) console.log(`  ${new URL(f.url).pathname} ${f.covered}/${f.total}`);
for (const error of result.consoleErrors) console.error(`page error: ${error}`);

process.exit(checks.every((c) => c.ok) ? 0 : 1);
