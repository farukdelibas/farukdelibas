// top-langs v0.1 — "Most used languages" kartı, dış servis olmadan.
// GitHub API'den kendi repolarının (gizliler dahil, fork'lar hariç) dil byte'larını toplar, top-langs.svg yazar.
// Girdi: env GH_TOKEN (fine-grained PAT: All repositories, Metadata read-only). Çıktı: top-langs.svg (repo kökü).
// Bağımlılık yok (Node 20+ fetch).
import { writeFileSync } from 'node:fs';

const TOKEN = process.env.GH_TOKEN;
if (!TOKEN) { console.error('GH_TOKEN yok'); process.exit(1); }
const TOP = 8;
const H = { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };

async function gh(url) {
  const r = await fetch(url, { headers: H });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

// GitHub Linguist renkleri (sık kullanılanlar); listede yoksa gri.
const COLORS = {
  JavaScript: '#f1e05a', TypeScript: '#3178c6', HTML: '#e34c26', CSS: '#663399', Python: '#3572A5', PHP: '#4F5D95',
  Shell: '#89e051', PLpgSQL: '#336790', SQL: '#e38c00', Dockerfile: '#384d54', Vue: '#41b883', SCSS: '#c6538c',
  Java: '#b07219', 'C#': '#178600', Go: '#00ADD8', Ruby: '#701516', Swift: '#F05138', Kotlin: '#A97BFF', Dart: '#00B4AB',
  'Jupyter Notebook': '#DA5B0B', Makefile: '#427819', PowerShell: '#012456', Svelte: '#ff3e00', Astro: '#ff5a03',
};

const repos = [];
for (let page = 1; ; page++) {
  const batch = await gh(`https://api.github.com/user/repos?affiliation=owner&per_page=100&page=${page}`);
  repos.push(...batch);
  if (batch.length < 100) break;
}
const totals = {};
for (const repo of repos) {
  if (repo.fork || repo.archived) continue;
  const langs = await gh(repo.languages_url);
  for (const [k, v] of Object.entries(langs)) totals[k] = (totals[k] || 0) + v;
}
const sum = Object.values(totals).reduce((a, b) => a + b, 0);
if (!sum) { console.error('Dil verisi yok — token repoları görmüyor olabilir'); process.exit(1); }
const top = Object.entries(totals).sort((a, b) => b[1] - a[1]).slice(0, TOP).map(([name, bytes]) => ({ name, pct: (bytes / sum) * 100 }));

// SVG (github-readme-stats "compact" görünümüne yakın)
const W = 350, pad = 25, barW = W - 2 * pad;
const rows = Math.ceil(top.length / 2);
const Ht = 90 + rows * 25;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
let x = pad, bar = '';
for (const l of top) {
  const w = Math.max(1, (l.pct / 100) * barW * (100 / top.reduce((a, b) => a + b.pct, 0)));
  bar += `<rect x="${x.toFixed(2)}" y="50" width="${w.toFixed(2)}" height="8" fill="${COLORS[l.name] || '#858585'}"/>`;
  x += w;
}
const items = top.map((l, i) => {
  const cx = pad + (i % 2) * 150, cy = 75 + Math.floor(i / 2) * 25;
  return `<g transform="translate(${cx},${cy})"><circle cx="5" cy="6" r="5" fill="${COLORS[l.name] || '#858585'}"/><text x="15" y="10" class="t">${esc(l.name)} ${l.pct.toFixed(2)}%</text></g>`;
}).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Ht}" viewBox="0 0 ${W} ${Ht}" role="img" aria-label="Most Used Languages">
<style>.h{font:600 18px 'Segoe UI',Ubuntu,Sans-Serif;fill:#2f80ed}.t{font:400 11px 'Segoe UI',Ubuntu,Sans-Serif;fill:#434d58}</style>
<rect x="0.5" y="0.5" rx="4.5" width="${W - 1}" height="${Ht - 1}" fill="#fffefe" stroke="#e4e2e2"/>
<text x="${pad}" y="35" class="h">Most Used Languages</text>
<defs><clipPath id="c"><rect x="${pad}" y="50" width="${barW}" height="8" rx="4"/></clipPath></defs><g clip-path="url(#c)">${bar}</g>
${items}
</svg>
`;
writeFileSync('top-langs.svg', svg);
console.log(`${repos.length} repo, ${top.length} dil:`, top.map((l) => `${l.name} ${l.pct.toFixed(1)}%`).join(', '));
