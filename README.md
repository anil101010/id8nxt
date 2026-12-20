# Relay | Service overview

Run `node server.mjs` with Node.js 22 and open http://127.0.0.1:3000.
No install or network access is needed. Run `node --test` for the tests.

## Morning review

Start with Search. Its error rate rose from 0.84% on October 17–23 to 2.70% on October 24–30. Select Search and the Error rate tab to see when it started climbing. The warning shows the largest increase of at least 0.1 percentage points across two complete seven-day windows. Shorter selections hide it.

Requests show traffic volume, failed requests show impact, and error rate (total errors divided by total requests) accounts for traffic differences. Zero traffic has no rate. The service and date filters update the whole page. Search narrows the table only. Dates end at the latest observation. Sparklines use independent scales.

## Data decisions

[Assignment dataset](https://hiring.id8devhub.com/datasets/service-usage.json) is included unchanged. The server reads it once, validates daily counts and returns the fields used by the page at `GET /api/usage`. The browser computes summaries from the filtered rows.

- October 12 has an exact payments-api duplicate. Count it once.
- October 19 has conflicting payments-api and Payments-API counts. Prefer the lowercase spelling used throughout the file. For equal priority, keep the first valid row. The other row resembles the missing web-gateway entry, but its identity is uncertain. Exclude it and show the gap instead of treating it as zero. Totals are partial.
- Two missing latency values and a negative Search cost on October 9 do not invalidate request counts. Cost and latency are outside the dashboard metrics.
- Reject invalid dates, blank services, negative or noninteger counts and more errors than requests. Assume one region per service as observed in this file.

## Verification

I cross-checked the cleaned totals independently in Python. Expect 239 of 240 service days, 44,229,319 requests, 167,518 errors and a 0.38% error rate. The tests cover validation, duplicate handling and these counts.

## What I would change

I would add a review view for conflicting records with both source rows side by side. An operator could then check October 19 against the upstream logs before assigning the missing traffic.
# id8nxt
