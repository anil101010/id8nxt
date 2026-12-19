# Relay

Run `node server.mjs` with Node 22 and open http://127.0.0.1:3000. No packages required. Run tests with `node --test`.

The default data is synthetic. For local data, set USAGE_FILE to the path of a JSON array outside this repository before starting. Each entry represents a complete service day, for example

```json
[{"service":"Search","date":"2026-11-30","requests":100,"errors":2}]
```

GET /api/usage returns cleaned rows, cleanup counts and a demo indicator. The server reads the file once on startup. Use only data suitable for local browser access.

- Trim and lowercase names. Keep the last valid snapshot per day and service. This assumes duplicates are revisions, not separate batches.
- Skip blank names, invalid calendar dates, noninteger or negative counts and errors above requests. The footer reports file-wide cleanup and selected coverage.
- Date presets end at the newest valid UTC date. Missing observations are excluded, so incomplete days may understate volume. A zero denominator displays a dash.
- Error rate divides total failures by total requests. The warning highlights the largest increase of at least 0.1 percentage points between the final two selected calendar days with traffic on both. This is a heuristic, especially on low volume.
- Service and time filters apply across the dashboard. Search narrows the table only. Sparklines have independent scales.
