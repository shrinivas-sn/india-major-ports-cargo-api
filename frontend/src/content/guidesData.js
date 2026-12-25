export const GUIDES = [
  {
    id: 'india-major-ports-rankings-2024-25',
    title: 'How to rank India major ports in FY 2024-25 without silent gaps',
    summary: 'Use /v1/ranking to compare Paradip, Deendayal and the 7 other updated ports while surfacing Chennai, Visakhapatnam and JNPA.',
    date: '2026-12-25',
    modified: '2026-12-25',
    sections: [
      {
        heading: 'Why 3 ports are excluded from 2024-25 rankings',
        body: 'In data.gov.in, 9 of India’s 12 major ports carry traffic records through FY 2024-25 (updated September 2026). The official datasets for Chennai and Visakhapatnam stop at 2020-21, and Jawaharlal Nehru Port (JNPA) stops at 2019-20. Rather than blending years silently, /v1/ranking returns only ports with real rows for the requested year and names the missing ports in meta.excluded_ports.',
      },
      {
        heading: 'Reconciling Paradip and Deendayal',
        body: 'Values are published in thousand metric tonnes (\'000 MT). Dividing Paradip’s 150,408 by 1,000 yields 150.41 MMT, matching the Ministry of Ports, Shipping and Waterways press release for FY 2024-25. Deendayal (formerly Kandla) sits second among the nine updated tables at 150,157 (150.16 MMT).',
      },
    ],
    sample: '/v1/ranking?year=2024-25',
  },
  {
    id: 'compare-overseas-coastal-cargo',
    title: 'Tracking overseas versus coastal cargo shifts since 1950-51',
    summary: 'Query long-horizon port traffic series using modern slugs or legacy names like Kandla, Tuticorin and Calcutta.',
    date: '2026-12-25',
    modified: '2026-12-25',
    sections: [
      {
        heading: 'Legacy aliases resolve automatically',
        body: 'Pass port=kandla for Deendayal, port=tuticorin for V.O. Chidambaranar, port=ennore for Kamarajar, or port=vizag for Visakhapatnam. The API normalises the slug in meta.port so downstream charts never double-count renamed authorities.',
      },
      {
        heading: 'Understanding rounding and Kolkata docks',
        body: 'Each row reports overseas_unloaded, overseas_loaded, overseas_total, coastal_unloaded, coastal_loaded, coastal_total and total_traffic. A small ±1 to ±10 rounding gap can occur in the official tables; one larger discrepancy (cochin 2007-08, difference 55) is preserved verbatim and listed in /v1/meta.',
      },
    ],
    sample: '/v1/traffic?port=kandla&from=2015&to=2025',
  },
  {
    id: 'turnaround-and-pre-berthing-metrics',
    title: 'Measuring vessel turnaround time and pre-berthing detention',
    summary: 'Query historical port efficiency metrics (2004-05 to 2019-20) alongside Kolkata and Haldia dock splits.',
    date: '2026-12-25',
    modified: '2026-12-25',
    sections: [
      {
        heading: 'Separate docks for Kolkata',
        body: 'On traffic tables, Syama Prasad Mookerjee Port (Kolkata) is reported combined. On turnaround time (days) and pre-berthing detention (hours), MoPSW reports Kolkata Dock System and Haldia Dock Complex separately under the dock field.',
      },
      {
        heading: 'Data horizon',
        body: 'Both turnaround and pre-berthing resources on data.gov.in currently stop at FY 2019-20 even though a newer 2023-24 title appears in the catalog (it returns Meta not found via api.data.gov.in). Always check meta.coverage before charting recent efficiency.',
      },
    ],
    sample: '/v1/turnaround?port=kolkata&from=2015',
  },
];
