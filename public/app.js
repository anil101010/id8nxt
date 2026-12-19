const $ = (s) => document.querySelector(s);
const fmt = (n) => n.toLocaleString('en-US');
const pct = (n) => (n == null ? '—' : n.toFixed(2) + '%');
const title = (s) => s[0].toUpperCase() + s.slice(1);
const date = (d) =>
  new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const colors = ['#5057eb', '#de6933', '#00887a'];
const labels = ['Total requests', 'Failed requests', 'Error rate'];
let metric = 0;
function totals(rows) {
  const [n, e] = rows.reduce(([n, e], r) => [n + r.requests, e + r.errors], [0, 0]);
  return [n, e, n ? (100 * e) / n : null];
}
function graph(values, k, large = false) {
  const top = Math.max(...values, 0) || 1;
  const w = large ? 1000 : 110,
    h = large ? 155 : 42;
  const points = values.map((v, i) =>
    v == null
      ? ''
      : [(values.length === 1 ? 0.5 : i / (values.length - 1)) * w, h - (v / top) * (h - 6)],
  );
  const segments = points.join(' ').trim().split(/  +/).filter(Boolean);
  const color = colors[k];
  const paths = segments
    .map((s) => {
      const parts = s.split(' ');
      if (parts.length === 1)
        return (
          '<circle cx="' +
          parts[0].split(',')[0] +
          '" cy="' +
          parts[0].split(',')[1] +
          '" r="3" fill="' +
          color +
          '"/>'
        );
      return (
        (large
          ? '<polygon points="' +
            parts[0].split(',')[0] +
            ',' +
            h +
            ' ' +
            s +
            ' ' +
            parts.at(-1).split(',')[0] +
            ',' +
            h +
            '" fill="url(#shade)"/>'
          : '') +
        '<polyline points="' +
        s +
        '" fill="none" stroke="' +
        color +
        '" stroke-linejoin="round" stroke-width="' +
        (large ? 3 : 2) +
        '" vector-effect="non-scaling-stroke"/>'
      );
    })
    .join('');
  const svg =
    '<svg aria-hidden="true" viewBox="0 0 ' +
    w +
    ' ' +
    h +
    '" preserveAspectRatio="none">' +
    (large
      ? '<defs><linearGradient id="shade" x2="0" y2="1"><stop stop-color="' +
        color +
        '" stop-opacity=".21"/><stop offset="1" stop-color="' +
        color +
        '" stop-opacity=".015"/></linearGradient></defs>'
      : '') +
    paths +
    '</svg>';
  if (!large) return svg;
  return (
    [0, 1, 2, 3, 4]
      .map((i) => {
        const v = (top * i) / 4;
        return (
          '<i style="bottom:' +
          (i * 25 * 149) / 155 +
          '%"><span>' +
          (k === 2
            ? pct(v)
            : Intl.NumberFormat('en', { notation: 'compact', maximumSignificantDigits: 3 }).format(
                v,
              )) +
          '</span></i>'
        );
      })
      .join('') + svg
  );
}
async function start() {
  if (location.protocol === 'file:') {
    $('#period').textContent =
      'Run node server.mjs and open http://127.0.0.1:3000 to load the API.';
    return;
  }
  const response = await fetch('/api/usage');
  const { rows, report } = await response.json();
  const names = [...new Set(rows.map((r) => r.service))].sort();
  const last = rows.at(-1).date;
  $('#source').textContent = 'Usage data';
  names.forEach((n) => $('#service').add(new Option(title(n), n)));
  $('#trend').hidden = $('#details').hidden = false;
  function render() {
    const selected = $('#service').value;
    const days = Array.from({ length: +$('#range').value }, (_, i) =>
      new Date(Date.parse(last) - i * 86400000).toISOString().slice(0, 10),
    ).reverse();
    const active = names.filter((n) => !selected || n === selected);
    const subset = rows.filter((r) => active.includes(r.service) && days.includes(r.date));
    const series = (list) =>
      days.map((d) => {
        const found = list.filter((r) => r.date === d);
        return found.length ? totals(found) : [null, null, null];
      });
    const daily = series(subset);
    const total = totals(subset);
    const display = (n, k) => (n == null ? '—' : k === 2 ? pct(n) : fmt(n));
    $('#period').textContent =
      (days.length > 1 ? date(days[0]) + ' – ' : '') +
      date(last) +
      ', ' +
      last.slice(0, 4) +
      '  ·  ' +
      active.length +
      ' service' +
      (active.length === 1 ? '' : 's');
    const missing = active.flatMap((n) =>
      days
        .filter((d) => !subset.some((r) => r.service === n && r.date === d))
        .map((d) => n + ' on ' + date(d)),
    );
    $('#coverage').textContent = missing.length
      ? 'Incomplete totals. Missing ' +
        missing.slice(0, 3).join(', ') +
        (missing.length > 3 ? ' and ' + (missing.length - 3) + ' more.' : '.')
      : '';
    $('#cards').innerHTML = labels
      .map(
        (label, k) =>
          '<article><div>' +
          label +
          '<strong>' +
          (subset.length ? display(total[k], k) : '—') +
          '</strong></div>' +
          graph(
            daily.map((a) => a[k]),
            k,
          ) +
          '</article>',
      )
      .join('');
    const list = active.map((name) => {
      const records = subset.filter((r) => r.service === name);
      const rates = series(records).map((a) => a[2]);
      function weeklyRate(dates) {
        const group = records.filter((r) => dates.includes(r.date));
        return group.length === 7 ? totals(group)[2] : null;
      }
      const previous = weeklyRate(days.slice(-14, -7));
      const recent = weeklyRate(days.slice(-7));
      const delta = previous == null || recent == null ? 0 : recent - previous;
      return {
        name,
        rates,
        delta,
        previous,
        recent,
        stats: records.length ? totals(records) : [null, null, null],
      };
    });
    const worst = list.sort((a, b) => b.delta - a.delta)[0];
    $('aside').hidden = worst.delta < 0.1;
    $('aside').textContent =
      title(worst.name) +
      ' error rate rose from ' +
      pct(worst.previous) +
      ' to ' +
      pct(worst.recent) +
      ' (last 7 days vs. previous 7).';
    document
      .querySelectorAll('button')
      .forEach((b, k) => b.setAttribute('aria-pressed', k === metric));
    const plot = $('#plot');
    plot.innerHTML = graph(
      daily.map((a) => a[metric]),
      metric,
      true,
    );
    days.forEach((d, i) => {
      const x = days.length === 1 ? 50 : (i * 100) / (days.length - 1);
      if (
        days.length <= 5 ||
        [0, 1, 2, 3, 4].some((j) => Math.round((j * (days.length - 1)) / 4) === i)
      )
        plot.insertAdjacentHTML(
          'beforeend',
          '<small style="left:' + x + '%">' + date(d) + '</small>',
        );
      const point = document.createElement('div');
      point.style.left = x + '%';
      point.style.width = 100 / days.length + '%';
      point.tabIndex = 0;
      point.dataset.tip = date(d) + ' · ' + display(daily[i][metric], metric);
      point.setAttribute('aria-label', point.dataset.tip);
      plot.append(point);
    });
    const body = $('tbody');
    body.replaceChildren();
    for (const { name, stats, rates } of list.sort(
      (a, b) => (b.stats[2] ?? -1) - (a.stats[2] ?? -1),
    )) {
      if (!name.includes($('input').value.trim().toLowerCase())) continue;
      const tr = body.insertRow();
      tr.insertCell().textContent = title(name);
      stats.forEach((n, k) => (tr.insertCell().textContent = display(n, k)));
      tr.insertCell().innerHTML = graph(rates, 2);
    }
    if (!body.rows.length) body.innerHTML = '<tr><td colspan="5">No matching services</td></tr>';
    $('footer').textContent =
      subset.length +
      ' of ' +
      days.length * active.length +
      ' service days reported · Missing days excluded · File cleanup — ' +
      report.duplicates +
      ' duplicate(s), ' +
      report.conflicts +
      ' conflict(s), ' +
      report.invalid +
      ' invalid row(s)';
  }
  document.querySelectorAll('select,input').forEach((el) => (el.oninput = render));
  document.querySelectorAll('button').forEach(
    (b, k) =>
      (b.onclick = () => {
        metric = k;
        render();
      }),
  );
  render();
}
start().catch((error) => {
  console.error(error);
  $('#period').textContent = 'Unable to load usage. Check the server and reload.';
});
