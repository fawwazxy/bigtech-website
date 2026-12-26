// Shared by the build script and the browser: schedule reading, search and row markup.
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const arrow = '<svg class="i i--arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
export const small = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
export const closeIcon = small('M5 5l14 14M19 5L5 19');
export const addButton = x => `<button class="add" type="button" aria-pressed="false" data-add="${x.slug}" data-title="${esc(x.title)}" title="Add to your training list">${small('M12 4v16M4 12h16')}${small('M4 12l6 6L20 6')}<span class="vh">Add ${esc(x.title)} to your training list</span></button>`;
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/* ---------- Schedule ---------- */
// Accepts 2027-01-18 or 18/01/2027, and the serial number Excel sometimes saves instead (46040).
// Impossible dates such as 31/02/2027 are refused, never shifted to another day.
export function parseDate(v) {
  v = (v || '').trim(); let y, m, d, x;
  if ((x = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) [, y, m, d] = x;
  else if ((x = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/))) [, d, m, y] = x;
  else if (/^\d{5}$/.test(v)) return new Date(1899, 11, 30 + +v);
  else return null;
  const r = new Date(+y, m - 1, +d); return r.getMonth() === m - 1 && r.getDate() === +d ? r : null;
}
function cells(line) {
  const out = []; let cur = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') quoted = false; else cur += ch; }
    else if (ch === '"') quoted = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch;
  }
  return [...out, cur].map(s => s.trim());
}
export function parseSchedule(csv, onError = () => {}) {
  const [head, ...rows] = csv.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim()), keys = cells(head).map(k => k.toLowerCase()), good = [];
  rows.forEach((l, i) => {
    const r = Object.fromEntries(cells(l).map((c, k) => [keys[k], c])), start = parseDate(r.start_date), end = r.end_date ? parseDate(r.end_date) : start;
    if (!r.course) return onError(`Row ${i + 2}: no course name`);
    if (!start || !end || end < start) return onError(`Row ${i + 2} (${r.course}): check the dates "${r.start_date}" and "${r.end_date}"`);
    good.push({ row: i, start, end, course: r.course, venue: r.venue, status: r.status, topic: r.topic, days: +r.days || Math.round((end - start) / 864e5) + 1, tag: /sample/i.test(r.note) ? 'SAMPLE' : /confirm/i.test(r.note) ? 'CONFIRM' : '' });
  });
  return good.sort((a, b) => a.start - b.start);
}
export const upcoming = (rows, now, n) => { const t = new Date(now.getFullYear(), now.getMonth(), now.getDate()); return rows.filter(r => r.start >= t).slice(0, n); };
export function formatRange(a, b) {
  const one = d => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  if (+a === +b) return one(a);
  if (a.getFullYear() !== b.getFullYear()) return `${one(a)} – ${one(b)}`;
  return a.getMonth() === b.getMonth() ? `${a.getDate()}–${one(b)}` : `${a.getDate()} ${MONTHS[a.getMonth()]} – ${one(b)}`;
}
// The class file sent to browsers. One line per course: topic, days, title, then its classes as 270104+1 (start date, days after it), with ~tag~status~venue only when there is one
export const packClasses = (rows, topics) => {
  const by = new Map(); rows.forEach(r => { if (!by.has(r.course)) by.set(r.course, []); by.get(r.course).push(r); });
  return `${topics.map(t => `${t.id}=${t.name}${t.home ? '*' : ''}`).join(';')}\n` + [...by].map(([t, rs]) => [rs[0].topic, rs[0].days, t, rs.map(r => { const n = Math.round((r.end - r.start) / 864e5), x = [r.tag, r.status, r.venue].join('~').replace(/~+$/, ''); return iso(r.start).slice(2).replace(/-/g, '') + (n ? '+' + n : '') + (x ? '~' + x : ''); }).join(';')].join('\t')).join('\n');
};
export const readClasses = (text, now) => {
  const [head, ...lines] = text.split('\n'), topics = Object.fromEntries(head.split(';').map(t => { const [id, n] = t.split('='); return [id, { name: n.replace('*', ''), home: n.endsWith('*') }]; })), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return lines.map(l => {
    const [topic, days, title, codes] = l.split('\t'), topicName = topics[topic].name;
    const classes = codes.split(';').map(c => { const [d, tag = '', status = '', venue = ''] = c.split('~'), [s, n = 0] = d.split('+'), y = 2000 + +s.slice(0, 2), m = s.slice(2, 4) - 1, k = +s.slice(4, 6); return { start: new Date(y, m, k), end: new Date(y, m, k + +n), tag, status, venue }; }).filter(x => x.start >= today).sort((a, b) => a.start - b.start);
    return { title, topic, topicName, home: topics[topic].home, days: +days, classes };
  }).filter(c => c.classes.length);
};
const CERT = /CompTIA|Cisco CC|ISC2|Certified|EC-Council|^(AZ|AI|DP|PL)-\d|Microsoft SC-|AWS (Cloud Prac|Sol|Dev|Sys)|Google Cloud (Dig|Ass|Prof)|LPIC|ITIL|PMP|CAPM|PRINCE2|Scrum Master Prep|Lead (Impl|Aud)/;
// Home page: the next class in each main topic, taking certification and AI courses first
export const homeClasses = list => {
  const best = {}; list.filter(c => c.home).forEach(c => { const x = c.classes.find(k => !k.tag) || c.classes[0], r = (CERT.test(c.title) || /\bAI\b/.test(c.title) ? 0 : 1) * 1e14 + +x.start; if (!best[c.topic] || r < best[c.topic].r) best[c.topic] = { r, ...x, course: c.title, topicName: c.topicName }; });
  return Object.values(best).sort((a, b) => a.start - b.start);
};
export const courseSearch = list => makeSearch(list.map(c => Object.assign(c, { category: c.topic, subcategory: c.topicName, alternativeNames: CERT.test(c.title) ? ['certification certificate exam'] : [] })), Object.fromEntries(list.map(c => [c.topic, c.topicName])));
export const classRow = (x, sub = '') => {
  const f = formatRange(x.start, x.end), c = esc(x.course);
  return `<li class="cls"><p class="cls__date"><span class="cls__d">${String(x.start.getDate()).padStart(2, '0')}</span><span>${MONTHS[x.start.getMonth()]} ${x.start.getFullYear()}</span></p><div class="cls__main"><h3>${c}</h3><p>${[sub, x.venue, x.status].filter(Boolean).map(esc).join(' · ')}</p></div><p class="cls__range">${f}${x.tag ? ` <span class="tbc">[${x.tag}]</span>` : ''}<span class="cls__days" data-start="${iso(x.start)}"></span></p><a class="link" href="#quote" data-enquire="${c}" data-date="${f}">Enquire${arrow}<span class="vh"> about ${c}, ${f}</span></a><button class="add add--cal" type="button" data-ics="${c}" data-from="${iso(x.start)}" data-to="${iso(x.end)}"${x.tag ? ` data-tag="${x.tag}"` : ''} title="Save the date to your calendar">${small('M4 6h16v14H4zM4 11h16M8 3v5M16 3v5')}<span class="vh">Save ${c}, ${f}, to your calendar</span></button></li>`;
};

/* ---------- Course rows and search ---------- */
export const courseRow = (root, x) => {
  const t = esc(x.title), facts = [x.duration, x.next && `Next class ${x.next}`].filter(Boolean).map(f => `<span>${esc(f)}</span>`).join('');
  return `<li class="course"><a class="course__name" href="${root}training/${x.category}/#${x.slug}">${t}</a><p class="course__in"><span>${esc(x.subcategory)}</span>${facts}</p><a class="link" href="#quote" data-enquire="${t}">Enquire${arrow}<span class="vh"> about ${t}</span></a>${addButton(x)}</li>`;
};
const norm = s => s.toLowerCase().replace(/[^a-z0-9+#.& ]/g, ' ').replace(/\s+/g, ' ').trim();
const near = (a, b) => { // number of typing slips between two words
  if (Math.abs(a.length - b.length) > 2) return 9;
  let p = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = c; }
  return p[b.length];
};
export function makeSearch(courses, catNames) {
  const idx = courses.map(x => ({ x, name: norm(x.title), alt: norm((x.alternativeNames || []).join(' ')), more: norm(x.subcategory), cat: norm(catNames[x.category]) }));
  const whole = new Set(idx.flatMap(r => r.name.split(' ')));
  // A longer word that is complete in some title must match as a whole word, so "excel" does not bring up "Excellent"
  const starts = (hay, w) => (' ' + hay + ' ').includes(' ' + w + (w.length > 4 && whole.has(w) ? ' ' : ''));
  return (text, cat) => {
    const term = norm(text), words = term.split(' ').filter(w => w && !['in', 'for', 'and', 'the', 'of', 'course', 'courses', 'training'].includes(w)), pool = idx.filter(r => !cat || r.x.category === cat);
    if (!words.length) return { hits: term ? [] : pool.map(r => r.x), close: false };
    const rank = r => { let s = r.name === term ? 9 : 0; for (const w of words) { const b = starts(r.name, w) && r.name.startsWith(w) ? 6 : starts(r.name, w) ? 5 : starts(r.alt, w) ? 4 : starts(r.more, w) ? 2 : 0; if (!b) return 0; s += b; } return s; };
    const hits = pool.map((r, i) => [rank(r), i, r.x]).filter(h => h[0]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(h => h[2]);
    if (hits.length) return { hits, close: false };
    const inCat = pool.filter(r => words.every(w => starts(r.cat, w)));
    if (inCat.length) return { hits: inCat.map(r => r.x), close: false };
    const slip = (w, r) => starts(`${r.name} ${r.alt} ${r.more}`, w) || (w.length > 2 && `${r.name} ${r.alt} ${r.more}`.split(' ').some(h => h.length > 2 && !/\d/.test(h) && near(w, h) <= (w.length > 5 ? 2 : 1)));
    return { hits: pool.filter(r => words.every(w => slip(w, r))).map(r => r.x), close: true };
  };
}
