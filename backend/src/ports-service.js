'use strict';

const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_DATA_DIR = path.resolve(__dirname, '..', '..', 'data');
const SOURCE_NAME = 'Ministry of Ports, Shipping and Waterways (MoPSW) via data.gov.in';
const VALID_COASTS = ['east', 'west'];

class ApiError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

function readJson(dataDir, name) {
  return JSON.parse(fs.readFileSync(path.join(dataDir, name), 'utf8'));
}

function scalar(value, paramName) {
  if (value === undefined || value === null || value === '') return null;
  if (Array.isArray(value) || typeof value === 'object') {
    throw new ApiError(400, 'INVALID_PARAM', `Parameter "${paramName}" must be a single value.`);
  }
  return String(value).trim();
}

function parseStartYearParam(raw, paramName) {
  const s = scalar(raw, paramName);
  if (!s) return null;
  const m = s.match(/^(\d{4})(?:-(\d{2,4}))?$/);
  if (!m) {
    throw new ApiError(400, 'INVALID_PARAM', `Parameter "${paramName}" must be a year like 2020 or fiscal year like 2024-25.`);
  }
  return Number(m[1]);
}

function normalizeYearQuery(raw, paramName) {
  const s = scalar(raw, paramName);
  if (!s) return null;
  const m = s.match(/^(\d{4})-(\d{2,4})$/);
  if (m) {
    return `${m[1]}-${m[2].length === 4 ? m[2].slice(2) : m[2]}`;
  }
  if (/^\d{4}$/.test(s)) {
    const start = Number(s);
    const next = String((start + 1) % 100).padStart(2, '0');
    return `${start}-${next}`;
  }
  throw new ApiError(400, 'INVALID_PARAM', `Parameter "${paramName}" must be a fiscal year like 2024-25 or start year like 2024.`);
}

function createPortsService(options = {}) {
  const dataDir = options.dataDir ?? DEFAULT_DATA_DIR;
  const ports = readJson(dataDir, 'ports.json');
  const traffic = readJson(dataDir, 'traffic.json');
  const turnaround = readJson(dataDir, 'turnaround.json');
  const preBerthing = readJson(dataDir, 'pre-berthing.json');
  const employment = readJson(dataDir, 'employment.json');
  const meta = readJson(dataDir, 'meta.json');

  const validSlugs = ports.map((p) => p.slug);
  const aliasMap = new Map();
  for (const p of ports) {
    aliasMap.set(p.slug, p.slug);
    for (const a of p.aliases || []) aliasMap.set(a.toLowerCase(), p.slug);
  }
  aliasMap.set('all-ports', 'all-ports');
  aliasMap.set('all', 'all-ports');

  const trafficYears = [...new Set(traffic.map((r) => r.year))].sort();
  const portBySlug = new Map(ports.map((p) => [p.slug, p]));

  function resolvePort(raw, { allowAll = false } = {}) {
    const s = scalar(raw, 'port');
    if (!s) return null;
    const key = s.toLowerCase().replace(/\s+/g, '-');
    const resolved = aliasMap.get(key) ?? aliasMap.get(s.toLowerCase());
    if (!resolved || (!allowAll && resolved === 'all-ports')) {
      const choices = allowAll ? [...validSlugs, 'all-ports'] : validSlugs;
      throw new ApiError(404, 'UNKNOWN_PORT', `Unknown port "${s}". Valid values: ${choices.join(', ')}.`, {
        valid_values: choices,
      });
    }
    return resolved;
  }

  function filterRange(rows, query, { allowAll = false } = {}) {
    const port = resolvePort(query.port, { allowAll });
    const fromYear = parseStartYearParam(query.from, 'from');
    const toYear = parseStartYearParam(query.to, 'to');
    if (fromYear !== null && toYear !== null && fromYear > toYear) {
      throw new ApiError(400, 'INVALID_RANGE', `Parameter "from" (${fromYear}) cannot be after "to" (${toYear}).`);
    }
    const filtered = rows.filter((r) => {
      if (port && r.port !== port) return false;
      if (fromYear !== null && r.start_year < fromYear) return false;
      if (toYear !== null && r.start_year > toYear) return false;
      return true;
    });
    const filters = {};
    if (port) filters.port = port;
    if (fromYear !== null) filters.from = fromYear;
    if (toYear !== null) filters.to = toYear;
    return { rows: filtered, meta: filters };
  }

  return {
    meta,
    listPorts(query = {}) {
      const coastRaw = scalar(query.coast, 'coast');
      if (coastRaw) {
        const coast = coastRaw.toLowerCase();
        if (!VALID_COASTS.includes(coast)) {
          throw new ApiError(404, 'UNKNOWN_COAST', `Unknown coast "${coastRaw}". Valid values: ${VALID_COASTS.join(', ')}.`, {
            valid_values: VALID_COASTS,
          });
        }
        return { rows: ports.filter((p) => p.coast === coast), meta: { coast } };
      }
      return { rows: ports, meta: {} };
    },
    getTraffic(query = {}) {
      const result = filterRange(traffic, query, { allowAll: false });
      return { rows: result.rows, meta: { ...result.meta, unit: meta.unit } };
    },
    getLatestTraffic() {
      const rows = ports.map((p) => {
        const pRows = traffic.filter((r) => r.port === p.slug);
        const latest = pRows[pRows.length - 1];
        return {
          ...latest,
          port_name: p.name,
          short_name: p.short_name,
          state: p.state,
          coast: p.coast,
          updated_date: p.updated_date,
        };
      });
      rows.sort((a, b) => b.total_traffic - a.total_traffic);
      return {
        rows,
        meta: {
          unit: meta.unit,
          note: 'Each port shows its own latest available fiscal year in data.gov.in (9 ports are 2024-25; Chennai & Visakhapatnam are 2020-21; JNPA is 2019-20).',
        },
      };
    },
    getRanking(query = {}) {
      const year = normalizeYearQuery(query.year, 'year') || '2024-25';
      const rows = traffic
        .filter((r) => r.year === year)
        .map((r) => {
          const p = portBySlug.get(r.port);
          return {
            port: r.port,
            port_name: p ? p.name : r.port,
            short_name: p ? p.short_name : r.port,
            state: p ? p.state : null,
            coast: p ? p.coast : null,
            year: r.year,
            total_traffic: r.total_traffic,
            total_traffic_mmt: Number((r.total_traffic / 1000).toFixed(3)),
            overseas_total: r.overseas_total,
            coastal_total: r.coastal_total,
          };
        })
        .sort((a, b) => b.total_traffic - a.total_traffic)
        .map((r, i) => ({ rank: i + 1, ...r }));

      if (rows.length === 0) {
        throw new ApiError(404, 'YEAR_NOT_FOUND', `No traffic records for "${year}". Available range: ${trafficYears[0]} to ${trafficYears[trafficYears.length - 1]}.`, {
          first_year: trafficYears[0],
          last_year: trafficYears[trafficYears.length - 1],
        });
      }

      const present = new Set(rows.map((r) => r.port));
      const excluded = ports
        .filter((p) => !present.has(p.slug))
        .map((p) => ({ slug: p.slug, name: p.short_name, available_range: `${p.first_year}..${p.last_year}` }));

      return {
        rows,
        meta: {
          year,
          unit: meta.unit,
          excluded_ports: excluded,
        },
      };
    },
    getTurnaround(query = {}) {
      const result = filterRange(turnaround, query, { allowAll: true });
      return { rows: result.rows, meta: { ...result.meta, unit: 'days', coverage: meta.availability.turnaround } };
    },
    getPreBerthing(query = {}) {
      const result = filterRange(preBerthing, query, { allowAll: true });
      return { rows: result.rows, meta: { ...result.meta, unit: 'hours', coverage: meta.availability.pre_berthing } };
    },
    getEmployment(query = {}) {
      const port = resolvePort(query.port, { allowAll: true });
      const yearRaw = scalar(query.year, 'year');
      let year = null;
      if (yearRaw) {
        if (!/^\d{4}$/.test(yearRaw)) {
          throw new ApiError(400, 'INVALID_PARAM', 'Parameter "year" must be a 4-digit year like 2020.');
        }
        year = Number(yearRaw);
      }
      const rows = employment.filter((r) => {
        if (port && r.port !== port) return false;
        if (year !== null && r.year !== year) return false;
        return true;
      });
      const filters = { coverage: meta.availability.employment };
      if (port) filters.port = port;
      if (year !== null) filters.year = year;
      return { rows, meta: filters };
    },
  };
}

module.exports = { ApiError, SOURCE_NAME, VALID_COASTS, createPortsService };
