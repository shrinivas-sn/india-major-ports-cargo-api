'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const DATA_DIR = path.resolve(__dirname, '..', 'data');
const read = (name) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), 'utf8'));

test('dataset files exist and match meta counts', () => {
  const ports = read('ports.json');
  const traffic = read('traffic.json');
  const turnaround = read('turnaround.json');
  const preBerthing = read('pre-berthing.json');
  const employment = read('employment.json');
  const meta = read('meta.json');

  assert.equal(ports.length, 12);
  assert.equal(ports.length, meta.counts.ports);
  assert.equal(traffic.length, meta.counts.traffic_rows);
  assert.equal(turnaround.length, meta.counts.turnaround_rows);
  assert.equal(preBerthing.length, meta.counts.pre_berthing_rows);
  assert.equal(employment.length, meta.counts.employment_rows);
  assert.ok(traffic.length >= 720, `expected >=720 traffic rows, got ${traffic.length}`);
});

test('known truths match PIB/MoPSW FY 2024-25 published headlines', () => {
  const traffic = read('traffic.json');
  const find = (port, year) => traffic.find((r) => r.port === port && r.year === year);

  // PIB press release: Paradip 150.41 MMT in FY 2024-25
  const paradip = find('paradip', '2024-25');
  assert.ok(paradip, 'paradip 2024-25 row exists');
  assert.equal(Math.round(paradip.total_traffic / 10) / 100, 150.41);

  // PIB/PTI: Deendayal (Kandla) 150.16 MMT in FY 2024-25
  const deendayal = find('deendayal', '2024-25');
  assert.ok(deendayal, 'deendayal 2024-25 row exists');
  assert.equal(Math.round(deendayal.total_traffic / 10) / 100, 150.16);

  // Verify historical rows exist for oldest ports (1950-51)
  assert.ok(find('mumbai', '1950-51'), 'mumbai 1950-51');
  assert.ok(find('kolkata', '1950-51'), 'kolkata 1950-51');
  assert.ok(find('cochin', '1950-51'), 'cochin 1950-51');
  assert.ok(find('mormugao', '1950-51'), 'mormugao 1950-51');
});

test('traffic has no duplicate (port, year) pairs and positive totals', () => {
  const traffic = read('traffic.json');
  const seen = new Set();
  for (const r of traffic) {
    const key = `${r.port}:${r.year}`;
    assert.ok(!seen.has(key), `duplicate row ${key}`);
    seen.add(key);
    assert.ok(typeof r.total_traffic === 'number' && r.total_traffic >= 0, `invalid total for ${key}`);
    assert.match(r.year, /^\d{4}-\d{2}$/, `invalid fiscal year ${r.year}`);
  }
});
