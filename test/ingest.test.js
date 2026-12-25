'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseNum, normalizeFiscalYear, mapEmploymentPort } = require('../ingest/fetch-ports');

test('parseNum handles numbers, commas, blanks, and sentinels', () => {
  assert.equal(parseNum('1,234.5'), 1234.5);
  assert.equal(parseNum(0), 0);
  assert.equal(parseNum(''), null);
  assert.equal(parseNum('-'), null);
  assert.equal(parseNum('NA'), null);
  assert.equal(parseNum(null), null);
});

test('normalizeFiscalYear trims spaces and handles 4-digit end years', () => {
  assert.deepEqual(normalizeFiscalYear('2019-20 '), { year: '2019-20', start_year: 2019 });
  assert.deepEqual(normalizeFiscalYear('2024-2025'), { year: '2024-25', start_year: 2024 });
  assert.equal(normalizeFiscalYear('invalid'), null);
});

test('mapEmploymentPort maps official MoPSW labels to canonical slugs', () => {
  assert.equal(mapEmploymentPort('Deendayal')?.slug, 'deendayal');
  assert.equal(mapEmploymentPort('V.O.Chidambaranar')?.slug, 'voc');
  assert.equal(mapEmploymentPort('J.L.Nehru')?.slug, 'jnpa');
  assert.equal(mapEmploymentPort('ALL MAJOR PORTS')?.slug, 'all-ports');
  assert.equal(mapEmploymentPort('Unknown Port'), null);
});
