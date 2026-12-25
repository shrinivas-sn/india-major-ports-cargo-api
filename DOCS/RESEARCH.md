# India Major Ports Cargo Traffic API

Researched 25/12/2026. Area: maritime, logistics, and trade. **Question answered:** how much overseas and coastal cargo (loaded/unloaded) did each Indian major port handle per year?

**Verdict: go** (`1:pass 2:pass 3:unconfirmed 4:pass 5:pass`).

| # | Criterion | Result |
|---|---|---|
| 1 | Source and licence | pass (GODL + direct `shipmin.gov.in` policy quoted) |
| 2 | Not well served | pass (0 `public-apis` hits, 0 matching API repos) |
| 3 | Cadence | unconfirmed (one `data.gov.in` update timestamp seen: `09/14/2026`) |
| 4 | Buildable v1 | pass (~5 endpoints, static JSON refreshed from `data.gov.in`) |
| 5 | Awesome-list fit | pass (keyless, CORS, HTTPS, working root route) |

## Source and licence
- `data.gov.in` (`Ministry of Ports, Shipping and Waterways`): **84** datasets via `https://data.gov.in/backend/dmspublic/v1/resources` (`query=major port`, `filters[cdos_state_ministry]=Ministry of Ports, Shipping and Waterways`).
- Sample resource IDs returned:
  - `c2e68574-62c1-45d2-ab57-b84f3b7eadc8` — Traffic handled at V.O.C Port up to 2024-25
  - `3cde187a-0747-43e0-892d-4a454aa12ccf` — Traffic handled at New Mangalore Port Trust up to 2024-25
  - `69825b35-04a5-43fb-8c8b-317f1cf31d3b` — Year-wise traffic handled at Mormugao Port by principal commodity up to 2024-25
  - `748931b9-f7dd-4194-b2c4-18e280058035` — Principal commodity-wise traffic handled at Cochin Port up to 2024-25
  - `81781596-d361-4723-b87b-2925a5a4abb8` — Average Turn Round Time (TRT) of Major Ports from 2004-05 to 2023-24
- Direct ministry policy read at `https://shipmin.gov.in/en/footer/copyrightpolicy`:
  > "Material featured on this site may be reproduced free of charge in any format or media without requiring specific permission. This is subject to the material being reproduced accurately and not being used in a derogatory manner or in a misleading context."
- `data.gov.in` Government Open Data License (GODL) applies to OGD API resources (attribution required).

## Real records fetched
Fetched live from `https://api.data.gov.in/resource/c2e68574-62c1-45d2-ab57-b84f3b7eadc8?format=json&limit=2` on 25/12/2026:
- `status: ok`, `total: 51`, `updated: 09/14/2026 11:44:46`
- `1974-75`: `overseas_total: 648`, `coastal_total: 387`, `total_traffic: 1035`
- `1975-76`: `overseas_unloaded: 497`, `overseas_loaded: 288`, `overseas_total: 785`, `coastal_unloaded: 424`, `coastal_loaded: 156`, `coastal_total: 580`, `total_traffic: 1365`

Note: `748931b9-f7dd-4194-b2c4-18e280058035` returned `status=error` with the public sample key, so verify each port resource UUID using the repo's real `DATA_GOV_API_KEY` (via Mumbai relay if run on GitHub Actions) before pinning all 12 major ports.

## Duplication check
- `public-apis` raw README (`master`): 0 Indian port/cargo APIs.
- GitHub search `india+major+ports+api`: 0 repos.
- GitHub broader search `india+ports+cargo`: 18 repos, top results are student/ML/logistics projects (`codeb8624-hash/navigation-AI` 3*, `TwgInternational/International-Logistics` 2*, `Shivasooryan-777/SIH-2026` 2*), no hosted keyless REST API.
- `data.gov.in` requires a free API key per caller and serves one raw resource UUID per port.

## v1 endpoints
`/v1/ports`, `/v1/ports/{slug}/traffic`, `/v1/ports/{slug}/commodities`, `/v1/traffic`, `/v1/meta`.

## Limits
- Cover only the major ports whose `data.gov.in` resource UUIDs return real, validated rows up to 2024-25; do not fabricate missing ports.
- Annual updates; confirm exact unit (`'000 tonnes` vs `MT`) per table before serving.
