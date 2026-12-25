# India Major Ports Cargo API

Free, keyless REST API for annual cargo traffic, vessel turnaround time, pre-berthing detention, and workforce across India's 12 major ports from official Ministry of Ports, Shipping and Waterways (MoPSW) tables on `data.gov.in`.

- **Live Portal & API:** https://india-major-ports-cargo-api.vercel.app
- **Source & Licence:** MoPSW via `data.gov.in` ([GODL](https://www.data.gov.in/Godl)) and [MoPSW Copyright Policy](https://shipmin.gov.in/en/footer/copyrightpolicy)

## Endpoints

- `GET /health` — status, dataset counts, coverage, rate limit
- `GET /v1/ports[?coast=east|west]` — 12 major ports with aliases and coverage
- `GET /v1/traffic[?port=&from=&to=]` — annual overseas and coastal cargo traffic (`'000 MT`)
- `GET /v1/traffic/latest` — latest fiscal year per port
- `GET /v1/ranking[?year=2024-25]` — ranked cargo traffic with `meta.excluded_ports`
- `GET /v1/turnaround[?port=&from=&to=]` — average turnaround time in days (`2004-05..2019-20`)
- `GET /v1/pre-berthing[?port=&from=&to=]` — pre-berthing detention in hours (`2004-05..2019-20`)
- `GET /v1/employment[?port=&year=]` — port workforce counts (`2001..2020`)
- `GET /v1/meta` — provenance, resource UUIDs, caveats, rounding notes

## Data Coverage

- 9 ports through `2024-25`: Paradip (`150,408` = 150.41 MMT), Deendayal (`150,157` = 150.16 MMT), Mumbai, Kolkata/Haldia, Kamarajar, New Mangalore, V.O.C (Tuticorin), Cochin, Mormugao.
- 3 ports lag in `data.gov.in`: Chennai (`2020-21`), Visakhapatnam (`2020-21`), JNPA (`2019-20`).

## Local Development

```bash
npm install
npm test
npm --prefix frontend install
SITE_URL=https://india-major-ports-cargo-api.vercel.app npm run verify
```

To re-fetch official data:

```bash
DATA_GOV_API_KEY=your_key npm run ingest
```

<!-- identity:start -->
## Built by

Built and maintained by [Shrinivas Nemagoudar](https://www.shrinivasn.com/) ([GitHub](https://github.com/shrinivas-sn)). Why this API exists, and how to report a bug, a data error or a feature request: [About page](https://india-major-ports-cargo-api.vercel.app/about).
More free India data APIs by Shrinivas Nemagoudar: [26 more on the About page](https://india-major-ports-cargo-api.vercel.app/about#more-apis).
<!-- identity:end -->
