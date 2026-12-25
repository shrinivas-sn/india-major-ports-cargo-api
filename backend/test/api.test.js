'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../src/app');

function start(options = {}) {
  const { app } = createApp({ quiet: true, ...options });
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        url: `http://127.0.0.1:${port}`,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

async function getJson(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  const body = await res.json();
  return { status: res.status, headers: res.headers, body };
}

test('root, health, and CORS headers behave per CONVENTIONS.md', async () => {
  const srv = await start();
  try {
    for (const p of ['/', '/health']) {
      const r = await getJson(`${srv.url}${p}`);
      assert.equal(r.status, 200);
      assert.equal(r.body.success, true);
      assert.equal(r.body.data.status, 'operational');
      assert.equal(r.headers.get('access-control-allow-origin'), '*');
      assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
      assert.ok(r.body.meta.attribution);
      assert.ok(r.body.meta.license);
    }
    const h = await getJson(`${srv.url}/health`);
    assert.equal(h.headers.get('cache-control'), 'no-store');
  } finally {
    await srv.close();
  }
});

test('ports, coast filter, and aliases resolve cleanly', async () => {
  const srv = await start();
  try {
    const all = await getJson(`${srv.url}/v1/ports`);
    assert.equal(all.status, 200);
    assert.equal(all.body.meta.count, 12);

    const east = await getJson(`${srv.url}/v1/ports?coast=east`);
    assert.equal(east.status, 200);
    assert.equal(east.body.meta.count, 6);

    const kandla = await getJson(`${srv.url}/v1/traffic?port=kandla&from=2024&to=2024`);
    assert.equal(kandla.status, 200);
    assert.equal(kandla.body.meta.port, 'deendayal');
    assert.equal(kandla.body.data[0].total_traffic, 150157);
  } finally {
    await srv.close();
  }
});

test('ranking defaults to 2024-25 and discloses lagging ports', async () => {
  const srv = await start();
  try {
    const rank = await getJson(`${srv.url}/v1/ranking`);
    assert.equal(rank.status, 200);
    assert.equal(rank.body.meta.year, '2024-25');
    assert.equal(rank.body.data[0].port, 'paradip');
    assert.equal(rank.body.data[0].rank, 1);
    assert.equal(rank.body.data[1].port, 'deendayal');
    assert.equal(rank.body.meta.excluded_ports.length, 3);
    const excludedSlugs = rank.body.meta.excluded_ports.map((p) => p.slug).sort();
    assert.deepEqual(excludedSlugs, ['chennai', 'jnpa', 'visakhapatnam']);
  } finally {
    await srv.close();
  }
});

test('traffic/latest, turnaround, pre-berthing, employment, and meta return valid envelopes', async () => {
  const srv = await start();
  try {
    const latest = await getJson(`${srv.url}/v1/traffic/latest`);
    assert.equal(latest.status, 200);
    assert.equal(latest.body.meta.count, 12);

    const trt = await getJson(`${srv.url}/v1/turnaround?port=paradip&from=2015`);
    assert.equal(trt.status, 200);
    assert.ok(trt.body.data.length > 0);
    assert.equal(trt.body.meta.unit, 'days');

    const pbd = await getJson(`${srv.url}/v1/pre-berthing?port=all-ports`);
    assert.equal(pbd.status, 200);
    assert.ok(pbd.body.data.length === 16);
    assert.equal(pbd.body.meta.unit, 'hours');

    const emp = await getJson(`${srv.url}/v1/employment?port=all-ports&year=2020`);
    assert.equal(emp.status, 200);
    assert.equal(emp.body.data[0].employees, 26211);

    const meta = await getJson(`${srv.url}/v1/meta`);
    assert.equal(meta.status, 200);
    assert.equal(meta.body.data.counts.ports, 12);
  } finally {
    await srv.close();
  }
});

test('validation returns 400 on bad formats/arrays and 404 on unknown enums/routes', async () => {
  const srv = await start();
  try {
    const badPort = await getJson(`${srv.url}/v1/traffic?port=atlantis`);
    assert.equal(badPort.status, 404);
    assert.equal(badPort.body.error.code, 'UNKNOWN_PORT');
    assert.ok(badPort.body.error.message.includes('paradip'));

    const badCoast = await getJson(`${srv.url}/v1/ports?coast=north`);
    assert.equal(badCoast.status, 404);
    assert.equal(badCoast.body.error.code, 'UNKNOWN_COAST');

    const badRange = await getJson(`${srv.url}/v1/traffic?from=2024&to=2020`);
    assert.equal(badRange.status, 400);
    assert.equal(badRange.body.error.code, 'INVALID_RANGE');

    const badYear = await getJson(`${srv.url}/v1/ranking?year=abc`);
    assert.equal(badYear.status, 400);
    assert.equal(badYear.body.error.code, 'INVALID_PARAM');

    const arrParam = await getJson(`${srv.url}/v1/traffic?port=paradip&port=mumbai`);
    assert.equal(arrParam.status, 400);
    assert.equal(arrParam.body.error.code, 'INVALID_PARAM');

    const missingYear = await getJson(`${srv.url}/v1/ranking?year=1900-01`);
    assert.equal(missingYear.status, 404);
    assert.equal(missingYear.body.error.code, 'YEAR_NOT_FOUND');

    const unknownRoute = await getJson(`${srv.url}/v1/nope`);
    assert.equal(unknownRoute.status, 404);
    assert.equal(unknownRoute.body.error.code, 'NOT_FOUND');
  } finally {
    await srv.close();
  }
});

test('rate limiter returns 429 JSON when limit exceeded', async () => {
  const srv = await start({ rateLimitMax: 2 });
  try {
    assert.equal((await getJson(`${srv.url}/v1/ports`)).status, 200);
    assert.equal((await getJson(`${srv.url}/v1/ports`)).status, 200);
    const limited = await getJson(`${srv.url}/v1/ports`);
    assert.equal(limited.status, 429);
    assert.equal(limited.body.error.code, 'RATE_LIMITED');
  } finally {
    await srv.close();
  }
});
