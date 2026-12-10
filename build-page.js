'use strict';

// Renders data.json + providers.json into the static table of index.html,
// between the <!-- build:... --> markers, so the page works without JavaScript
// and its content is visible to search engines.

const fs = require('fs');

const data = JSON.parse(fs.readFileSync('data.json', 'utf8'));
const providers = JSON.parse(fs.readFileSync('providers.json', 'utf8'));
let html = fs.readFileSync('index.html', 'utf8');

const esc = s => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmtNum = n => n.toLocaleString('en-US');
const fmtDate = iso => iso
  ? new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })
  : '';

function limitCell(value, isEstimated, label) {
  if (value === null || value === undefined) {
    return `<td class="num" data-label="${label}"><span class="muted">No cap</span></td>`;
  }
  const text = fmtNum(value);
  return isEstimated
    ? `<td class="num" data-label="${label}"><abbr title="Derived from the other limit, not published by the provider">≈ ${text}</abbr></td>`
    : `<td class="num" data-label="${label}">${text}</td>`;
}

const rows = data.map(s => {
  const meta = providers[s.name] || {};
  const changed = s.lastChanged ? fmtDate(s.lastChanged) : '';
  let delta = '';
  if (s.lastChanged && typeof s.previousMonthlyLimit === 'number' && s.previousMonthlyLimit !== s.monthlyLimit) {
    const diff = s.monthlyLimit - s.previousMonthlyLimit;
    delta = ` <span class="delta ${diff > 0 ? 'up' : 'down'}" title="Previously ${fmtNum(s.previousMonthlyLimit)}/month">${diff > 0 ? '+' : '−'}${fmtNum(Math.abs(diff))}/mo</span>`;
  }
  const checked = s.scrapedSuccessfully
    ? fmtDate(s.lastScraped)
    : `${fmtDate(s.lastScraped)}<br><span class="muted small">manual value</span>`;

  // Sort keys: "no cap" sorts as the monthly limit (the most you can send in a day)
  const dailyKey = s.dailyLimit ?? s.monthlyLimit;

  return `        <tr data-name="${esc(s.name.toLowerCase())}" data-daily="${dailyKey}" data-monthly="${s.monthlyLimit}" data-eu="${meta.eu ? 1 : 0}" data-changed="${s.lastChanged || ''}">
          <th scope="row" data-label="Provider"><a href="${esc(s.url)}" rel="noopener">${esc(s.name)}</a>${meta.eu ? ' <span class="tag" title="EU-based company">EU</span>' : ''}</th>
          ${limitCell(s.dailyLimit, s.estimated === 'daily', 'Per day')}
          ${limitCell(s.monthlyLimit, s.estimated === 'monthly', 'Per month')}
          <td class="note" data-label="Notes">${esc(meta.note || '')}</td>
          <td class="date" data-label="Checked">${checked}</td>
          <td class="date" data-label="Last change">${changed || '<span class="muted">—</span>'}${delta}</td>
        </tr>`;
}).join('\n');

const scraped = data.filter(s => s.scrapedSuccessfully && s.lastScraped).map(s => s.lastScraped).sort();
const lastCheck = scraped.length ? scraped[scraped.length - 1] : null;

function inject(name, content) {
  const re = new RegExp(`(<!-- build:${name} -->)[^]*?(<!-- /build:${name} -->)`);
  if (!re.test(html)) throw new Error(`Marker build:${name} not found in index.html`);
  html = html.replace(re, (_, a, b) => `${a}${content}${b}`);
}

inject('count', String(data.length));
inject('lastcheck', lastCheck ? `<time datetime="${lastCheck}">${fmtDate(lastCheck)}</time>` : 'never');
inject('rows', `\n${rows}\n        `);

fs.writeFileSync('index.html', html);
console.log(`✅ index.html built with ${data.length} providers`);
