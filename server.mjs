import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function clean(input) {
  const seen = new Map();
  const canonical = new Set();
  const report = { invalid: 0, duplicates: 0, conflicts: 0 };
  for (const row of input) {
    const { date, requests, errors } = row ?? {};
    const service = typeof row?.service === 'string' && row.service.trim().toLowerCase();
    if (
      !service ||
      typeof date !== 'string' ||
      !/^\d{4}-\d\d-\d\d$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date ||
      ![requests, errors].every(Number.isSafeInteger) ||
      errors < 0 ||
      errors > requests
    ) {
      report.invalid++;
      continue;
    }
    const key = date + service;
    const existing = seen.get(key);
    const isCanonical = row.service.trim() === service;
    if (existing) {
      if (existing.requests === requests && existing.errors === errors) {
        report.duplicates++;
      } else {
        report.conflicts++;
      }
      // Prefer the lowercase identifier used throughout the file, regardless of order.
      if (canonical.has(key) || !isCanonical) continue;
    }
    if (isCanonical) canonical.add(key);
    seen.set(key, { service, date, requests, errors });
  }
  return { rows: [...seen.values()].sort((a, b) => a.date.localeCompare(b.date)), report };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.env.USAGE_FILE || new URL('./service-usage.json', import.meta.url);
  const data = clean(JSON.parse(readFileSync(file, 'utf8')));
  if (!data.rows.length) throw Error('No valid usage records');
  const routes = new Map([['/api/usage', ['application/json', JSON.stringify(data)]]]);
  for (const [name, type] of [
    ['index.html', 'text/html'],
    ['app.js', 'text/javascript'],
    ['style.css', 'text/css'],
  ]) {
    routes.set(name === 'index.html' ? '/' : '/' + name, [
      type,
      readFileSync(new URL('./public/' + name, import.meta.url)),
    ]);
  }
  const port = Number(process.env.PORT || 3000);
  createServer((req, res) => {
    const [type, body] = routes.get(req.url.split('?')[0]) || [];
    res.writeHead(body ? 200 : 404, { 'Content-Type': (type || 'text/plain') + '; charset=utf-8' });
    res.end(body || 'Not found');
  }).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
}
