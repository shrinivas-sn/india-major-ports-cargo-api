'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { MAJOR_PORTS, EXTRA_RESOURCES, METRIC_KEY_TO_PORT } = require('./ports-catalog');

const DATA_DIR = path.resolve(__dirname, '..', 'data');
const API_BASE = 'https://api.data.gov.in/resource';

function parseNum(value) {
  if (value === null || value === undefined) return null;
  const s = String(value).replace(/,/g, '').trim();
  if (s === '' || s === '-' || s === 'NA' || s === 'N.A.' || s.toLowerCase() === 'nil') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function normalizeFiscalYear(raw) {
  const s = String(raw ?? '').trim().replace(/\s+/g, '');
  const m = s.match(/^(\d{4})-(\d{2,4})$/);
  if (!m) return null;
  const start = Number(m[1]);
  const endShort = m[2].length === 4 ? m[2].slice(2) : m[2];
  return {
    year: `${start}-${endShort}`,
    start_year: start,
  };
}

function mapEmploymentPort(rawLabel) {
  const norm = String(rawLabel ?? '').trim().toLowerCase().replace(/[^a-z]/g, '');
  if (!norm) return null;
  if (norm.includes('allmajor')) return { slug: 'all-ports', name: 'All Major Ports' };
  if (norm.includes('deendayal') || norm.includes('kandla')) return { slug: 'deendayal', name: 'Deendayal Port Authority' };
  if (norm.includes('paradip')) return { slug: 'paradip', name: 'Paradip Port Authority' };
  if (norm.includes('mumbai')) return { slug: 'mumbai', name: 'Mumbai Port Authority' };
  if (norm.includes('kolkata') || norm.includes('haldia')) return { slug: 'kolkata', name: 'Syama Prasad Mookerjee Port, Kolkata' };
  if (norm.includes('kamarajar') || norm.includes('ennore')) return { slug: 'kamarajar', name: 'Kamarajar Port Limited' };
  if (norm.includes('mangalore')) return { slug: 'new-mangalore', name: 'New Mangalore Port Authority' };
  if (norm.includes('chidambaranar') || norm.includes('tuticorin') || norm === 'voc') return { slug: 'voc', name: 'V.O. Chidambaranar Port Authority' };
  if (norm.includes('cochin') || norm.includes('kochi')) return { slug: 'cochin', name: 'Cochin Port Authority' };
  if (norm.includes('mormugao')) return { slug: 'mormugao', name: 'Mormugao Port Authority' };
  if (norm.includes('chennai')) return { slug: 'chennai', name: 'Chennai Port Authority' };
  if (norm.includes('visakha') || norm.includes('vishakha')) return { slug: 'visakhapatnam', name: 'Visakhapatnam Port Authority' };
  if (norm.includes('nehru') || norm.includes('jnpt') || norm.includes('jnpa')) return { slug: 'jnpa', name: 'Jawaharlal Nehru Port Authority' };
  return null;
}

async function fetchResource(resourceId, apiKey) {
  const url = `${API_BASE}/${encodeURIComponent(resourceId)}?api-key=${encodeURIComponent(apiKey)}&format=json&limit=200`;
  const res = await fetch(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching resource ${resourceId}`);
  const payload = await res.json();
  if (payload.status !== 'ok' || !Array.isArray(payload.records)) {
    throw new Error(`Unexpected response for ${resourceId}: ${payload.message || payload.status}`);
  }
  const total = Number(payload.total);
  if (Number.isFinite(total) && payload.records.length < total) {
    throw new Error(`Incomplete fetch for ${resourceId}: got ${payload.records.length}/${total}`);
  }
  return {
    records: payload.records,
    total: payload.records.length,
    updated_date: String(payload.updated_date || '').trim() || null,
    title: String(payload.title || '').trim() || null,
  };
}

function buildTrafficRows(port, fetched) {
  const seen = new Set();
  const rows = [];
  for (const r of fetched.records) {
    const fy = normalizeFiscalYear(r.year_ports);
    if (!fy) continue;
    if (seen.has(fy.year)) {
      throw new Error(`Duplicate fiscal year ${fy.year} for port ${port.slug}`);
    }
    seen.add(fy.year);
    const row = {
      port: port.slug,
      year: fy.year,
      start_year: fy.start_year,
      overseas_unloaded: parseNum(r.overseas_unloaded),
      overseas_loaded: parseNum(r.overseas_loaded),
      overseas_total: parseNum(r.overseas_total),
      coastal_unloaded: parseNum(r.coastal_unloaded),
      coastal_loaded: parseNum(r.coastal_loaded),
      coastal_total: parseNum(r.coastal_total),
      total_unloaded: parseNum(r.total_unloaded),
      total_loaded: parseNum(r.total_loaded),
      total_traffic: parseNum(r.total_traffic),
    };
    if (row.total_traffic === null) continue;
    rows.push(row);
  }
  rows.sort((a, b) => a.start_year - b.start_year);
  if (rows.length === 0) throw new Error(`No valid traffic rows parsed for ${port.slug}`);
  return rows;
}

function buildWideMetricRows(fetched, metricUnit) {
  const rows = [];
  for (const r of fetched.records) {
    const fy = normalizeFiscalYear(r.year_);
    if (!fy) continue;
    for (const [col, target] of Object.entries(METRIC_KEY_TO_PORT)) {
      if (!(col in r)) continue;
      const value = parseNum(r[col]);
      if (value === null) continue;
      rows.push({
        port: target.port,
        dock: target.dock,
        year: fy.year,
        start_year: fy.start_year,
        value,
        unit: metricUnit,
      });
    }
  }
  rows.sort((a, b) => a.start_year - b.start_year || a.port.localeCompare(b.port));
  if (rows.length === 0) throw new Error(`No valid ${metricUnit} rows parsed`);
  return rows;
}

function buildEmploymentRows(fetched) {
  const rows = [];
  for (const r of fetched.records) {
    const mapped = mapEmploymentPort(r.major_ports_year);
    if (!mapped) continue;
    for (const [k, v] of Object.entries(r)) {
      const m = k.match(/^_(\d{4})$/);
      if (!m) continue;
      const employees = parseNum(v);
      if (employees === null) continue;
      rows.push({
        port: mapped.slug,
        year: Number(m[1]),
        employees,
      });
    }
  }
  rows.sort((a, b) => a.year - b.year || a.port.localeCompare(b.port));
  if (rows.length === 0) throw new Error('No valid employment rows parsed');
  return rows;
}

function writeJson(name, value) {
  fs.writeFileSync(path.join(DATA_DIR, name), `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

async function run() {
  const apiKey = String(process.env.DATA_GOV_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('DATA_GOV_API_KEY is required in the environment to run ingest/fetch-ports.js');
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });

  const ports = [];
  const traffic = [];
  const reconciliationWarnings = [];

  for (const p of MAJOR_PORTS) {
    const fetched = await fetchResource(p.resource_id, apiKey);
    const portRows = buildTrafficRows(p, fetched);
    for (const r of portRows) {
      if (r.overseas_total !== null && r.coastal_total !== null) {
        const diff = Math.abs(r.overseas_total + r.coastal_total - r.total_traffic);
        if (diff > 10) {
          reconciliationWarnings.push(`${p.slug} ${r.year}: overseas+coastal differs from total by ${diff}`);
        }
      }
      traffic.push(r);
    }
    const last = portRows[portRows.length - 1];
    ports.push({
      slug: p.slug,
      name: p.name,
      short_name: p.short_name,
      state: p.state,
      coast: p.coast,
      aliases: p.aliases,
      resource_id: p.resource_id,
      first_year: portRows[0].year,
      last_year: last.year,
      years_count: portRows.length,
      latest_total_traffic: last.total_traffic,
      updated_date: fetched.updated_date,
    });
    console.log(`  ok ${p.slug}: ${portRows.length} rows (${portRows[0].year}..${last.year}, latest=${last.total_traffic})`);
  }

  const trtFetched = await fetchResource(EXTRA_RESOURCES.turnaround, apiKey);
  const turnaround = buildWideMetricRows(trtFetched, 'days');
  console.log(`  ok turnaround: ${turnaround.length} rows (${turnaround[0].year}..${turnaround[turnaround.length - 1].year})`);

  const pbdFetched = await fetchResource(EXTRA_RESOURCES.pre_berthing, apiKey);
  const preBerthing = buildWideMetricRows(pbdFetched, 'hours');
  console.log(`  ok pre-berthing: ${preBerthing.length} rows (${preBerthing[0].year}..${preBerthing[preBerthing.length - 1].year})`);

  const empFetched = await fetchResource(EXTRA_RESOURCES.employment, apiKey);
  const employment = buildEmploymentRows(empFetched);
  console.log(`  ok employment: ${employment.length} rows (${employment[0].year}..${employment[employment.length - 1].year})`);

  const fetchedAt = new Date().toISOString();
  const years = [...new Set(traffic.map((r) => r.year))].sort();
  const meta = {
    name: 'India Major Ports Cargo API',
    attribution: 'Ministry of Ports, Shipping and Waterways (MoPSW), Government of India, via Open Government Data Platform (data.gov.in)',
    source: 'Ministry of Ports, Shipping and Waterways (MoPSW) via data.gov.in',
    source_url: 'https://shipmin.gov.in/en/footer/copyrightpolicy',
    license: 'Government Open Data License - India (GODL), https://www.data.gov.in/Godl',
    unit: 'thousand metric tonnes (\'000 MT)',
    latest_fetched_at: fetchedAt,
    counts: {
      ports: ports.length,
      traffic_rows: traffic.length,
      turnaround_rows: turnaround.length,
      pre_berthing_rows: preBerthing.length,
      employment_rows: employment.length,
    },
    availability: {
      traffic_first_year: years[0],
      traffic_last_year: years[years.length - 1],
      ports_through_latest: ports.filter((p) => p.last_year === '2024-25').map((p) => p.slug),
      ports_lagging: ports.filter((p) => p.last_year !== '2024-25').map((p) => ({ slug: p.slug, last_year: p.last_year })),
      turnaround: `${turnaround[0].year} to ${turnaround[turnaround.length - 1].year}`,
      pre_berthing: `${preBerthing[0].year} to ${preBerthing[preBerthing.length - 1].year}`,
      employment: `${employment[0].year} to ${employment[employment.length - 1].year}`,
    },
    resources: {
      ports: ports.map((p) => ({ slug: p.slug, resource_id: p.resource_id, updated_date: p.updated_date, last_year: p.last_year })),
      turnaround: { resource_id: EXTRA_RESOURCES.turnaround, updated_date: trtFetched.updated_date },
      pre_berthing: { resource_id: EXTRA_RESOURCES.pre_berthing, updated_date: pbdFetched.updated_date },
      employment: { resource_id: EXTRA_RESOURCES.employment, updated_date: empFetched.updated_date },
    },
    reconciliation_warnings: reconciliationWarnings,
    caveats: [
      'Quantities are in thousand metric tonnes (\'000 MT); divide by 1,000 for million metric tonnes (MMT).',
      'Chennai and Visakhapatnam data.gov.in tables currently stop at 2020-21; JNPA stops at 2019-20.',
      'Turnaround time and pre-berthing detention tables stop at 2019-20; employment stops at 2020.',
      'Minor ±1 to ±10 rounding differences can appear between reported overseas+coastal totals and total_traffic in official tables.',
    ],
  };

  writeJson('ports.json', ports);
  writeJson('traffic.json', traffic);
  writeJson('turnaround.json', turnaround);
  writeJson('pre-berthing.json', preBerthing);
  writeJson('employment.json', employment);
  writeJson('meta.json', meta);

  console.log(`Done: ${traffic.length} traffic rows, ${reconciliationWarnings.length} rounding warnings.`);
}

if (require.main === module) {
  run().catch((err) => {
    console.error(`[fetch-ports] ${err.message}`);
    process.exit(1);
  });
}

module.exports = { parseNum, normalizeFiscalYear, mapEmploymentPort, buildTrafficRows, buildWideMetricRows, buildEmploymentRows };
