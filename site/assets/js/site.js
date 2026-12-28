(() => {
// Shared by the build script and the browser: schedule reading, search and row markup.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const arrow = '<svg class="i i--arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
const small = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const closeIcon = small('M5 5l14 14M19 5L5 19');
const addButton = x => `<button class="add" type="button" aria-pressed="false" data-add="${x.slug}" data-title="${esc(x.title)}" title="Add to your training list">${small('M12 4v16M4 12h16')}${small('M4 12l6 6L20 6')}<span class="vh">Add ${esc(x.title)} to your training list</span></button>`;
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/* ---------- Schedule ---------- */
// Accepts 2027-01-18 or 18/01/2027, and the serial number Excel sometimes saves instead (46040).
// Impossible dates such as 31/02/2027 are refused, never shifted to another day.
function parseDate(v) {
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
function parseSchedule(csv, onError = () => {}) {
  const [head, ...rows] = csv.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim()), keys = cells(head).map(k => k.toLowerCase()), good = [];
  rows.forEach((l, i) => {
    const r = Object.fromEntries(cells(l).map((c, k) => [keys[k], c])), start = parseDate(r.start_date), end = r.end_date ? parseDate(r.end_date) : start;
    if (!r.course) return onError(`Row ${i + 2}: no course name`);
    if (!start || !end || end < start) return onError(`Row ${i + 2} (${r.course}): check the dates "${r.start_date}" and "${r.end_date}"`);
    good.push({ row: i, start, end, course: r.course, venue: r.venue, status: r.status, topic: r.topic, days: +r.days || Math.round((end - start) / 864e5) + 1, tag: /sample/i.test(r.note) ? 'SAMPLE' : /confirm/i.test(r.note) ? 'CONFIRM' : '' });
  });
  return good.sort((a, b) => a.start - b.start);
}
const upcoming = (rows, now, n) => { const t = new Date(now.getFullYear(), now.getMonth(), now.getDate()); return rows.filter(r => r.start >= t).slice(0, n); };
function formatRange(a, b) {
  const one = d => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  if (+a === +b) return one(a);
  if (a.getFullYear() !== b.getFullYear()) return `${one(a)} – ${one(b)}`;
  return a.getMonth() === b.getMonth() ? `${a.getDate()}–${one(b)}` : `${a.getDate()} ${MONTHS[a.getMonth()]} – ${one(b)}`;
}
// The class file sent to browsers. One line per course: topic, days, title, then its classes as 270104+1 (start date, days after it), with ~tag~status~venue only when there is one
const packClasses = (rows, topics) => {
  const by = new Map(); rows.forEach(r => { if (!by.has(r.course)) by.set(r.course, []); by.get(r.course).push(r); });
  return `${topics.map(t => `${t.id}=${t.name}${t.home ? '*' : ''}`).join(';')}\n` + [...by].map(([t, rs]) => [rs[0].topic, rs[0].days, t, rs.map(r => { const n = Math.round((r.end - r.start) / 864e5), x = [r.tag, r.status, r.venue].join('~').replace(/~+$/, ''); return iso(r.start).slice(2).replace(/-/g, '') + (n ? '+' + n : '') + (x ? '~' + x : ''); }).join(';')].join('\t')).join('\n');
};
const readClasses = (text, now) => {
  const [head, ...lines] = text.split('\n'), topics = Object.fromEntries(head.split(';').map(t => { const [id, n] = t.split('='); return [id, { name: n.replace('*', ''), home: n.endsWith('*') }]; })), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return lines.map(l => {
    const [topic, days, title, codes] = l.split('\t'), topicName = topics[topic].name;
    const classes = codes.split(';').map(c => { const [d, tag = '', status = '', venue = ''] = c.split('~'), [s, n = 0] = d.split('+'), y = 2000 + +s.slice(0, 2), m = s.slice(2, 4) - 1, k = +s.slice(4, 6); return { start: new Date(y, m, k), end: new Date(y, m, k + +n), tag, status, venue }; }).filter(x => x.start >= today).sort((a, b) => a.start - b.start);
    return { title, topic, topicName, home: topics[topic].home, days: +days, classes };
  }).filter(c => c.classes.length);
};
const CERT = /CompTIA|Cisco CC|ISC2|Certified|EC-Council|^(AZ|AI|DP|PL)-\d|Microsoft SC-|AWS (Cloud Prac|Sol|Dev|Sys)|Google Cloud (Dig|Ass|Prof)|LPIC|ITIL|PMP|CAPM|PRINCE2|Scrum Master Prep|Lead (Impl|Aud)/;
// Home page: the next class in each main topic, taking certification and AI courses first
const homeClasses = list => {
  const best = {}; list.filter(c => c.home).forEach(c => { const x = c.classes.find(k => !k.tag) || c.classes[0], r = (CERT.test(c.title) || /\bAI\b/.test(c.title) ? 0 : 1) * 1e14 + +x.start; if (!best[c.topic] || r < best[c.topic].r) best[c.topic] = { r, ...x, course: c.title, topicName: c.topicName }; });
  return Object.values(best).sort((a, b) => a.start - b.start);
};
const courseSearch = list => makeSearch(list.map(c => Object.assign(c, { category: c.topic, subcategory: c.topicName, alternativeNames: CERT.test(c.title) ? ['certification certificate exam'] : [] })), Object.fromEntries(list.map(c => [c.topic, c.topicName])));
const classRow = (x, sub = '') => {
  const f = formatRange(x.start, x.end), c = esc(x.course);
  return `<li class="cls"><p class="cls__date"><span class="cls__d">${String(x.start.getDate()).padStart(2, '0')}</span><span>${MONTHS[x.start.getMonth()]} ${x.start.getFullYear()}</span></p><div class="cls__main"><h3>${c}</h3><p>${[sub, x.venue, x.status].filter(Boolean).map(esc).join(' · ')}</p></div><p class="cls__range">${f}${x.tag ? ` <span class="tbc">[${x.tag}]</span>` : ''}<span class="cls__days" data-start="${iso(x.start)}"></span></p><a class="link" href="#quote" data-enquire="${c}" data-date="${f}">Enquire${arrow}<span class="vh"> about ${c}, ${f}</span></a><button class="add add--cal" type="button" data-ics="${c}" data-from="${iso(x.start)}" data-to="${iso(x.end)}"${x.tag ? ` data-tag="${x.tag}"` : ''} title="Save the date to your calendar">${small('M4 6h16v14H4zM4 11h16M8 3v5M16 3v5')}<span class="vh">Save ${c}, ${f}, to your calendar</span></button></li>`;
};

/* ---------- Course rows and search ---------- */
const courseRow = (root, x) => {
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
function makeSearch(courses, catNames) {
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

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* Header, Training menu, mobile menu */
const header = $('[data-header]'), megaBtn = $('[data-mega-btn]'), mega = $('[data-mega]');
const bar = $('[data-progress]');
const onScroll = () => { header.classList.toggle('is-stuck', scrollY > 8); bar.style.setProperty('--p', Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)).toFixed(4)); };
addEventListener('scroll', onScroll, { passive: true }); onScroll();
let timer, hoveredAt = 0;
const setMega = open => { clearTimeout(timer); mega.hidden = !open; megaBtn.setAttribute('aria-expanded', open); header.classList.toggle('is-open', open); };
megaBtn.addEventListener('click', () => { if (Date.now() - hoveredAt < 500) return; setMega(mega.hidden); }); // a click straight after hovering must not close it again
[megaBtn, mega].forEach(el => {
  el.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; clearTimeout(timer); if (mega.hidden) timer = setTimeout(() => { hoveredAt = Date.now(); setMega(true); }, 120); });
  el.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; clearTimeout(timer); timer = setTimeout(() => setMega(false), 300); });
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !mega.hidden) { const inside = mega.contains(document.activeElement); setMega(false); if (inside) megaBtn.focus(); } });
document.addEventListener('click', e => { if (!mega.hidden && !e.target.closest('[data-mega],[data-mega-btn]')) setMega(false); });
header.addEventListener('focusout', e => { if (!mega.hidden && e.relatedTarget && !e.relatedTarget.closest('[data-mega],[data-mega-btn]')) setMega(false); });
// The menu sits after the navigation links in the page, so Tab from the open button goes straight into it
megaBtn.addEventListener('keydown', e => { if (e.key === 'Tab' && !e.shiftKey && !mega.hidden) { e.preventDefault(); $('a', mega).focus(); } });
const menu = $('[data-menu]');
$('[data-menu-open]').addEventListener('click', () => menu.showModal());
$$('[data-menu-close]').forEach(b => b.addEventListener('click', () => menu.close()));

/* Continuous motion: off-screen sections rest. People who ask their device for less motion get a still page */
const html = document.documentElement, moving = matchMedia('(prefers-reduced-motion: no-preference)');
if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('off', !e.isIntersecting)), { rootMargin: '100px' }); $$('main > section').forEach(s => io.observe(s)); }

/* Section entrances: blocks slide up as they come into view. They are never hidden, so nothing is blank if this does not run */
const calm = () => !moving.matches || html.matches('.calm');
if ('IntersectionObserver' in window) {
  const groups = '.section h2, .finder h2, .quote h2, .course, .cat, .focus li, .trainer, .film__chaps li, .steps li, .cls, .why__text h3, .why__text h3 + p, .logos li, .photo, .founder__art, .founder__text p, .ins, .qform';
  const io = new IntersectionObserver(es => {
    let i = 0;
    es.forEach(e => {
      if (!e.isIntersecting) return; io.unobserve(e.target);
      if (calm() || e.boundingClientRect.top < innerHeight * .5) return; // already well in view: leave it still
      e.target.animate([{ transform: 'translateY(40px)' }, { transform: 'none' }], { duration: 700, delay: Math.min(i++, 5) * 70, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' });
    });
  });
  $$(groups).forEach(el => io.observe(el));
}

/* Counting numbers. The page holds the final figures; they are only set back when the section is about to appear, and count once */
const figs = $('[data-figures]');
if (figs && 'IntersectionObserver' in window) {
  const items = $$('[data-count]', figs).map(el => ({ el, to: +el.dataset.count, from: +el.dataset.from, after: el.dataset.after, final: el.textContent }));
  const write = (x, v) => { x.el.textContent = (x.from ? String(v) : v.toLocaleString('en-MY')) + x.after; };
  const count = () => {
    figs.classList.remove('is-waiting'); figs.classList.add('is-counting');
    const t0 = performance.now(), D = 1800;
    const step = now => {
      const t = calm() ? 1 : Math.min(1, (now - t0) / D), e = 1 - (1 - t) ** 4;
      items.forEach(x => t < 1 ? write(x, Math.round(x.from + (x.to - x.from) * e)) : x.el.textContent = x.final);
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  let ready = false;
  const near = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; near.disconnect(); if (calm()) return; ready = true; items.forEach(x => write(x, x.from)); figs.classList.add('is-waiting'); seen.observe(figs); }, { rootMargin: '0px 0px 300px 0px' });
  const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting && ready) { seen.disconnect(); count(); } }, { threshold: .35 });
  near.observe(figs);
}

/* Footer groups: folded on phones and tablets, always open on desktop */
const wide = matchMedia('(min-width: 1024px)');
const fold = () => $$('.fgroup').forEach(d => { d.open = wide.matches; $('summary', d).tabIndex = wide.matches ? -1 : 0; });
wide.addEventListener('change', fold); fold();

/* Course finder and upcoming classes */
const finder = $('[data-finder]'), cls = $('[data-classes]');
const data = $('#course-data') ? JSON.parse($('#course-data').textContent) : null;
if (finder) {
  const { root, courses, cats } = data, search = makeSearch(courses, cats), LIMIT = 6;
  const input = $('#q'), list = $('[data-finder-results]'), count = $('[data-finder-count]'), more = $('[data-finder-more]');
  const first = [list.innerHTML, count.innerHTML, more.innerHTML];
  const run = () => { redraw(); document.dispatchEvent(new Event('rows')); };
  const redraw = () => {
    const text = input.value.trim(), cat = $('input[name=category]:checked', finder).value;
    if (!text && !cat) { [list.innerHTML, count.innerHTML, more.innerHTML] = first; return; }
    const { hits, close } = search(text, cat), n = hits.length, where = cat ? ` in ${esc(cats[cat])}` : '';
    list.innerHTML = hits.slice(0, LIMIT).map(x => courseRow(root, x)).join('');
    if (!n) { count.innerHTML = `We couldn’t find that course, but we may be able to build it for you. <a href="#quote" data-enquire="${esc(text)}">Tell us what you need.</a>`; more.innerHTML = ''; return; }
    count.textContent = `${close ? 'No exact match. Closest: ' : ''}${n} ${n > 1 ? 'programmes' : 'programme'}${where}${n > LIMIT ? `, showing the first ${LIMIT}` : ''}`.replace(/&amp;/g, '&');
    more.innerHTML = (n > LIMIT ? `<a class="link" href="${root}training/?${new URLSearchParams({ q: text, category: cat })}">See all ${n} results${arrow}</a>` : '') + (text ? `<a class="link" href="${root}public-schedule/?${new URLSearchParams({ q: text })}">Class dates for “${esc(text)}”${arrow}</a>` : '');
  };
  input.addEventListener('input', run); $$('input[name=category]', finder).forEach(r => r.addEventListener('change', run)); // not the text field: redrawing as it loses focus would swallow a click on a result
  $('.finder__form').addEventListener('submit', e => { e.preventDefault(); run(); });
  $('[data-finder-go]').hidden = true; // results are instant, so the button is only needed without JavaScript
}
/* Enquire links fill in the form */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-enquire]'), form = $('[data-quote]');
  if (!b || !form) return;
  const { enquire, date = '' } = b.dataset;
  form.need.value = date ? `${enquire}, public class on ${date}` : enquire; form.course.value = enquire; form.class_date.value = date;
  setTimeout(() => form.elements.name.focus({ preventScroll: true }), 50);
});

/* Quotation form */
const form = $('[data-quote]');
if (form) {
  const born = Date.now(), sum = $('[data-form-summary]'), status = $('[data-form-status]'), fields = $$('[data-msg]', form);
  const warn = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l10 18H2zM12 9v6M12 17v2"/></svg>';
  const bad = f => !f.checkValidity() || (f.type !== 'checkbox' && !f.value.trim());
  const show = (f, on) => {
    const box = f.closest('.f'); let e = $('.f__err', box);
    if (on && !e) { e = document.createElement('p'); e.className = 'f__err'; e.id = f.id + '-err'; e.innerHTML = warn + esc(f.dataset.msg); box.append(e); }
    if (!on) e?.remove();
    f.setAttribute('aria-invalid', on);
    const ids = new Set((f.getAttribute('aria-describedby') || '').split(' ').filter(Boolean)); on ? ids.add(f.id + '-err') : ids.delete(f.id + '-err');
    ids.size ? f.setAttribute('aria-describedby', [...ids].join(' ')) : f.removeAttribute('aria-describedby');
  };
  // Check a field when the person leaves it. If they left by pressing somewhere else, wait until the press is over: a message that appears mid-click would move the page and lose the click.
  let pressing = false;
  addEventListener('pointerdown', () => { pressing = true; }, true);
  ['pointerup', 'pointercancel'].forEach(t => addEventListener(t, () => setTimeout(() => { pressing = false; }), true));
  const later = fn => pressing ? setTimeout(() => later(fn), 50) : fn();
  fields.filter(f => f.type !== 'checkbox').forEach(f => f.addEventListener('blur', () => { if (f.value) later(() => show(f, bad(f))); }));
  fields.forEach(f => f.addEventListener(f.type === 'checkbox' ? 'change' : 'input', () => { if (f.getAttribute('aria-invalid') === 'true' && !bad(f)) show(f, false); }));
  form.addEventListener('submit', async e => {
    e.preventDefault(); status.innerHTML = '';
    const wrong = fields.filter(bad); fields.forEach(f => show(f, wrong.includes(f)));
    sum.hidden = !wrong.length;
    if (wrong.length) { sum.innerHTML = `<p>${wrong.length === 1 ? 'One thing needs' : wrong.length + ' things need'} your attention:</p><ul>${wrong.map(f => `<li><a href="#${f.id}">${esc(f.dataset.msg)}</a></li>`).join('')}</ul>`; sum.focus(); return; }
    const d = new FormData(form), url = form.getAttribute('action');
    if (d.get('website') || Date.now() - born < 3000) return; // spam trap: hidden field filled, or sent faster than a person can type
    if (!url) {
      const body = `Name: ${d.get('name')}\nCompany: ${d.get('company')}\nEmail: ${d.get('email')}\nPhone: ${d.get('phone')}\n\nWhat we would like to improve:\n${d.get('need')}`;
      status.innerHTML = `<p><strong>This form is not connected yet, so nothing has been sent.</strong> <a href="mailto:enquiry@bigtechmalaysia.com?subject=${encodeURIComponent('Quotation request')}&body=${encodeURIComponent(body)}">Send these details by email instead</a>.</p>`;
      return;
    }
    const btn = $('[data-send]', form), label = btn.innerHTML; btn.disabled = true; btn.setAttribute('aria-busy', 'true');
    btn.innerHTML = '<svg class="busy" viewBox="0 0 120 120" aria-hidden="true"><path fill="#E8735A" d="M0 0h120v120H0z"/><path fill="#fff" d="M0 0h120A120 120 0 0 1 0 120z"/></svg>Sending';
    try { const r = await fetch(url, { method: 'POST', body: d, headers: { Accept: 'application/json' } }); if (!r.ok) throw 0; location.href = siteRoot + 'thank-you/'; }
    catch { btn.disabled = false; btn.removeAttribute('aria-busy'); btn.innerHTML = label; status.innerHTML = '<p><strong>We could not send your request.</strong> Everything you typed is still here. Please try again, or email enquiry@bigtechmalaysia.com.</p>'; }
  });
}

/* ---------- Training list: programmes a visitor has picked, kept on their own device ---------- */
const KEY = 'training-list', sheet = $('[data-sheet]'), qs = $('[data-qs]');
const people = n => n ? `, ${n} ${+n === 1 ? 'person' : 'people'}` : '';
const readList = () => {
  try {
    const a = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(a) ? a.filter(x => x && typeof x.slug === 'string' && typeof x.title === 'string').map(x => ({ slug: x.slug, title: x.title, people: /^[1-9]\d{0,3}$/.test(x.people) ? String(x.people) : '' })).slice(0, 30) : [];
  } catch { return []; }
};
let list = readList();
const listText = () => list.map(x => `- ${x.title}${people(x.people)}`).join('\n');
const paint = () => {
  $$('[data-add]').forEach(b => b.setAttribute('aria-pressed', list.some(x => x.slug === b.dataset.add)));
  $$('[data-list-open]').forEach(b => { b.hidden = !list.length; $('[data-list-count]', b).textContent = list.length; });
};
const drawSheet = () => {
  $('[data-list-items]').innerHTML = list.map((x, i) => `<li class="pick"><strong>${esc(x.title)}</strong><label for="ppl-${i}">People <span class="vh">for ${esc(x.title)}</span></label><input id="ppl-${i}" type="number" inputmode="numeric" min="1" max="9999" value="${esc(x.people)}" data-people="${esc(x.slug)}"><button class="add" type="button" data-remove="${esc(x.slug)}">${closeIcon}<span class="vh">Remove ${esc(x.title)}</span></button></li>`).join('');
  $('[data-list-empty]').hidden = !!list.length; $('[data-list-full]').hidden = !list.length;
};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* private window: the list lasts until the page closes */ } paint(); };
const say = t => { $('[data-say]').textContent = t; };
addEventListener('storage', e => { if (e.key === KEY) { list = readList(); paint(); if (sheet.open) drawSheet(); } }); // the same list in every open tab
document.addEventListener('rows', paint); paint();

document.addEventListener('click', e => {
  const add = e.target.closest('[data-add]'), del = e.target.closest('[data-remove]');
  if (add) {
    const { add: slug, title } = add.dataset, had = list.some(x => x.slug === slug);
    if (!had && list.length >= 30) return say('Your training list is full.');
    list = had ? list.filter(x => x.slug !== slug) : [...list, { slug, title, people: '' }]; save();
    say(`${title} ${had ? 'removed from' : 'added to'} your training list. ${list.length} in the list.`);
    if (!had && !calm()) $$('[data-list-open]').forEach(b => $('[data-list-count]', b).animate([{ transform: 'rotate(-90deg) scale(.7)' }, { transform: 'none' }], { duration: 400, easing: 'cubic-bezier(.16, 1, .3, 1)' }));
  }
  if (del) { const i = list.findIndex(x => x.slug === del.dataset.remove); list = list.filter(x => x.slug !== del.dataset.remove); save(); drawSheet(); ($$('[data-remove]', sheet)[Math.min(i, list.length - 1)] || $('[data-sheet-close]', sheet)).focus(); say('Removed.'); }
});
$$('[data-list-open]').forEach(b => b.addEventListener('click', () => { if (menu.open) menu.close(); drawSheet(); $('[data-copy-status]').textContent = ''; sheet.showModal(); }));
sheet.addEventListener('input', e => { const x = list.find(y => y.slug === e.target.dataset.people); if (x) { x.people = /^[1-9]\d{0,3}$/.test(e.target.value) ? e.target.value : ''; save(); } });
$('[data-list-copy]').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(`Training list\n${listText()}`); $('[data-copy-status]').textContent = 'Copied. You can paste it into an email or a message.'; }
  catch { $('[data-copy-status]').textContent = 'This browser did not allow copying.'; }
});
// Put the list into the quotation form. Anything the visitor typed themselves is kept
let filled = '';
const fillForm = () => {
  const f = $('[data-quote]'); if (!f || !list.length) return;
  const own = f.need.value.trim() === filled.trim() ? '' : f.need.value.replace(filled, '').trim();
  filled = `We are interested in:\n${listText()}`;
  f.need.value = own ? `${own}\n\n${filled}` : filled; f.course.value = list.map(x => x.title).join('; '); f.class_date.value = '';
};
$('[data-list-quote]').addEventListener('click', () => { fillForm(); sheet.close(); const f = $('[data-quote]'); if (f) setTimeout(() => f.elements.name.focus({ preventScroll: true }), 50); });
if (location.hash === '#quote' && $('[data-quote]') && !$('[data-quote]').need.value) fillForm(); // arriving from another page with a list

/* ---------- Dialogs: close button, or a press outside ---------- */
[sheet, qs].forEach(d => { d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-sheet-close]')) d.close(); }); });

/* ---------- Quick search: every programme and page, from the header or Ctrl K ---------- */
const qi = $('[data-qs-input]'), out = $('[data-qs-out]'), said = $('[data-qs-count]'), pagesHtml = out.innerHTML, siteRoot = qs.dataset.root, homeUrl = qs.dataset.home;
let find = null;
const ready = () => { const d = data || window.bigTechData; if (d && !find) find = makeSearch(d.courses, d.cats); return !!find; };
const loadData = () => { if (ready() || $('#qs-data')) return; const s = document.createElement('script'); s.id = 'qs-data'; s.src = siteRoot + 'assets/js/course-data.js'; s.onload = () => { ready(); draw(); }; document.head.append(s); };
const pageRows = $$('[data-k]', out).map(li => ({ k: li.dataset.k.toLowerCase(), html: li.outerHTML }));
const markWords = (title, text) => { // underline the letters that matched
  const words = text.split(/\s+/).filter(w => w.length > 1).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return words.length ? title.split(new RegExp(`(${words.join('|')})`, 'gi')).map((p, i) => i % 2 ? `<mark>${esc(p)}</mark>` : esc(p)).join('') : esc(title);
};
const draw = () => {
  const text = qi.value.trim();
  if (!text) { out.innerHTML = pagesHtml; said.textContent = ''; return; }
  const words = text.toLowerCase().split(/\s+/), pages = pageRows.filter(p => words.every(w => p.k.split(' ').some(k => k.startsWith(w)))).slice(0, 4);
  const dates = classHits(text), { hits, close } = find ? find(text, '') : { hits: [], close: false }, n = hits.length;
  const rows = hits.slice(0, 7).map(x => `<li class="qs__row"><a href="${siteRoot}training/${x.category}/#${x.slug}"><strong>${markWords(x.title, text)}</strong><span>${esc(x.subcategory)}</span></a>${addButton(x)}</li>`).join('');
  out.innerHTML = (pages.length ? `<h3>Pages</h3><ul>${pages.map(p => p.html).join('')}</ul>` : '') + (n ? `<h3>${close ? 'Closest programmes' : 'Programmes'}</h3><ul>${rows}</ul>` : '')
    + (n > 7 ? `<p><a class="link" href="${siteRoot}training/?${new URLSearchParams({ q: text })}">See all ${n} results${arrow}</a></p>` : '')
    + dates
    + (n || dates || !find ? '' : `<p class="qs__none">We couldn’t find that course, but we may be able to build it for you. <a href="${homeUrl}#quote" data-enquire="${esc(text)}">Tell us what you need.</a></p>`);
  said.textContent = find ? `${n} ${n === 1 ? 'programme' : 'programmes'}` : ''; paint();
};
const openSearch = () => { if (qs.open) return qi.select(); if (menu.open) menu.close(); if (sheet.open) sheet.close(); setMega(false); loadData(); loadClassSearch(); qs.showModal(); qi.focus(); qi.select(); };
$$('[data-qs-open]').forEach(b => b.addEventListener('click', openSearch));
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); } });
qi.addEventListener('input', draw);
qi.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); qs.close(); } }); // a search field would only clear itself on the first press
$('form', qs).addEventListener('submit', e => { e.preventDefault(); if (qi.value.trim()) $('a', out)?.click(); });
qs.addEventListener('keydown', e => {
  if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
  const links = [qi, ...$$('a', out)], row = document.activeElement.closest('.qs__row'), at = links.indexOf(row ? $('a', row) : document.activeElement);
  e.preventDefault(); links[(Math.max(at, 0) + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length].focus();
});
out.addEventListener('click', e => { if (e.target.closest('a')) qs.close(); });

/* ---------- Classes: days to go, and a file for the visitor's own calendar ---------- */
const days = () => { const n = new Date(), t = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()); $$('[data-start]').forEach(el => { const [y, m, d] = el.dataset.start.split('-'), k = Math.round((Date.UTC(y, m - 1, d) - t) / 864e5); el.textContent = k > 1 ? `In ${k} days` : k === 1 ? 'Tomorrow' : k === 0 ? 'Today' : ''; }); };
document.addEventListener('rows', days); days();
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ics]'); if (!b) return;
  const { ics: name, from, to, tag } = b.dataset, day = (s, plus = 0) => { const [y, m, d] = s.split('-'); return new Date(Date.UTC(y, m - 1, +d + plus)).toISOString().slice(0, 10).replace(/-/g, ''); }, safe = s => s.replace(/[\\;,]/g, '\\$&');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Big Tech Sdn Bhd//Website//EN', 'BEGIN:VEVENT', `UID:${from}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}@bigtechmalaysia.com`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART;VALUE=DATE:${day(from)}`, `DTEND;VALUE=DATE:${day(to, 1)}`, `SUMMARY:${safe((tag ? `[${tag}] ` : '') + name)}`, 'DESCRIPTION:Big Tech Sdn Bhd public class. Not a booking.', 'END:VEVENT', 'END:VCALENDAR'];
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar' })); a.download = `${name.replace(/[^\w+ -]/g, '')}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});

/* ---------- Company video ----------
   A short silent clip plays while the section is on screen. A press starts the full video with sound and the browser's own controls.
   The three scenes work in both. Nothing plays by itself with reduced motion or a data saver on. */
const film = $('[data-film]');
if (film) {
  const v = $('video', film), full = v.getAttribute('src'), chaps = $$('[data-at]', film), b = document.createElement('button'); let sound = false, seen = false;
  const quiet = () => calm() || navigator.connection?.saveData;
  const at = el => +(sound ? el.dataset.at : el.dataset.pre), end = i => i < 2 ? at(chaps[i + 1]) : sound ? 21.6 : 14;
  const seek = t => { const go = () => { v.currentTime = t; }; v.readyState ? go() : v.addEventListener('loadedmetadata', go, { once: true }); };
  const play = () => v.play().catch(() => {});
  const start = t => { sound = true; v.loop = false; v.muted = false; v.src = full; v.controls = true; b.remove(); if (t) seek(t); play(); };
  const preview = () => { if (v.src.endsWith(full.replace(/^[./]+/, ''))) { v.muted = v.loop = true; v.src = v.dataset.preview; } play(); };
  b.type = 'button'; b.className = 'film__play'; b.innerHTML = '<span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>Play with sound</span>';
  v.controls = false; v.after(b); b.addEventListener('click', () => { start(); v.focus({ preventScroll: true }); });
  chaps.forEach(el => el.addEventListener('click', () => { if (!sound && quiet()) return start(+el.dataset.at); if (!sound) preview(); seek(at(el)); play(); }));
  const mark = () => chaps.forEach((el, i) => { const t = v.currentTime, on = t >= at(el) && t < end(i) && (sound || seen); el.toggleAttribute('aria-current', on); el.style.setProperty('--p', on ? (t - at(el)) / (end(i) - at(el)) : 0); });
  const tick = () => { mark(); if (!v.paused) requestAnimationFrame(tick); };
  v.addEventListener('playing', () => { seen = true; tick(); }); v.addEventListener('seeked', mark);
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { if (!e.isIntersecting) v.pause(); else if (!sound && !quiet()) preview(); }, { threshold: .4 }).observe(v);
}

/* ---------- Public classes: one data file, loaded only when a visitor needs it ---------- */
let classData;
const loadClasses = fn => {
  const go = () => { classData ??= readClasses(window.bigTechClasses, new Date()); fn(classData); };
  if (window.bigTechClasses) return go();
  let s = $('#classes-data');
  if (!s) { s = document.createElement('script'); s.id = 'classes-data'; s.src = siteRoot + 'assets/js/classes.js'; document.head.append(s); }
  s.addEventListener('load', go);
};

/* Home page: refresh the rows as they come near, so past classes drop off by themselves */
if (cls && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return; io.disconnect();
    loadClasses(d => { const rows = homeClasses(d); if (!rows.length) return; cls.innerHTML = rows.map(x => classRow(x, x.topicName)).join(''); document.dispatchEvent(new Event('rows')); });
  }, { rootMargin: '600px' });
  io.observe(cls);
}

/* Quick search also finds courses with class dates */
let classFind = null;
const classHits = text => {
  if (!classFind) return '';
  const hits = classFind(text, '').hits;
  return hits.length ? `<h3>Public classes</h3><ul>${hits.slice(0, 5).map(c => `<li class="qs__row"><a href="${siteRoot}public-schedule/?${new URLSearchParams({ q: c.title })}"><strong>${markWords(c.title, text)}</strong><span>Next class ${formatRange(c.classes[0].start, c.classes[0].end)}</span></a></li>`).join('')}</ul>${hits.length > 5 ? `<p><a class="link" href="${siteRoot}public-schedule/?${new URLSearchParams({ q: text })}">See all ${hits.length} on the schedule${arrow}</a></p>` : ''}` : '';
};
function loadClassSearch() { loadClasses(d => { if (classFind) return; classFind = courseSearch(d); draw(); }); }

/* The Public schedule page */
const sch = $('[data-schedule]');
if (sch) loadClasses(all => {
  const month = $('#s-month'), topic = $('#s-topic'), q = $('#s-q'), body = $('[data-s-out]'), count = $('[data-s-count]'), clear = $('[data-s-clear]'), more = $('[data-s-more]');
  const desk = matchMedia('(min-width: 1024px)'), search = courseSearch(all), key = d => d.getFullYear() * 12 + d.getMonth();
  const keys = [...new Set(all.flatMap(c => c.classes.map(x => key(x.start))))].sort((a, b) => a - b), first = keys[0], last = keys.at(-1);
  const label = (k, long) => `${(long ? LONG_MONTHS : MONTHS)[k % 12]} ${Math.floor(k / 12)}`, code = k => `${Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}`;
  month.insertAdjacentHTML('beforeend', keys.map(k => `<option value="${code(k)}">${label(k, 1)}</option>`).join(''));
  const url = new URLSearchParams(location.search);
  month.value = keys.map(code).includes(url.get('month')) ? url.get('month') : ''; topic.value = [...topic.options].some(o => o.value === url.get('topic')) ? url.get('topic') : ''; q.value = url.get('q') || '';
  let from = first, shown = 0, printing = false; const STEP = () => desk.matches ? 40 : 25;
  const picked = () => { const m = keys.find(k => code(k) === month.value); return m; };
  const toMonth = () => { from = Math.max(first, Math.min(picked() ?? first, last - 5)); };
  const chip = (c, x) => `<button class="day" type="button" data-enquire="${esc(c.title)}" data-date="${formatRange(x.start, x.end)}" data-from="${iso(x.start)}" data-to="${iso(x.end)}"${x.tag ? ` data-tag="${x.tag}"` : ''}><span class="vh">Enquire about ${esc(c.title)}, </span>${x.start.getMonth() === x.end.getMonth() ? (+x.start === +x.end ? '' : x.start.getDate() + '–') + x.end.getDate() : `${x.start.getDate()} ${MONTHS[x.start.getMonth()]}–${x.end.getDate()} ${MONTHS[x.end.getMonth()]}`}<span class="vh"> ${label(key(x.start), 1)}</span>${x.status ? `<small>${esc(x.status)}</small>` : ''}${x.tag ? `<small class="tbc">[${x.tag}]</small>` : ''}</button>`;
  const table = (list, limit, flat) => {
    const cols = [...Array(6).keys()].map(i => from + i).filter(k => k <= last), m = picked(); let group = '', html = '';
    list.slice(0, limit).forEach(c => {
      if (!flat && c.topic !== group) { html += `${group ? '</tbody>' : ''}<tbody><tr class="sch__group"><th colspan="${cols.length + 2}" scope="rowgroup">${esc(c.topicName)}</th></tr>`; group = c.topic; }
      html += `<tr><th scope="row">${esc(c.title)}${flat ? `<span>${esc(c.topicName)}</span>` : ''}</th><td class="sch__len">${c.days} ${c.days === 1 ? 'day' : 'days'}</td>${cols.map(k => `<td${k === m ? ' class="is-on"' : ''}>${c.classes.filter(x => key(x.start) === k).map(x => chip(c, x)).join('')}</td>`).join('')}</tr>`;
    });
    const step = (to, text, icon, on) => `<button class="sch__step" type="button" data-s-step="${to}"${on ? '' : ' disabled'}>${icon}<span class="vh">${text}</span></button>`;
    return `<table class="sch"><caption class="vh">Public classes, ${label(cols[0], 1)} to ${label(cols.at(-1), 1)}</caption><thead><tr><th scope="col">Course</th><th scope="col">Length</th>${cols.map((k, i) => `<th scope="col"${k === m ? ' class="is-on"' : ''}>${i ? '' : step(-1, 'Earlier months', small('M15 5l-7 7 7 7'), from > first)}<span>${label(k)}</span>${i === cols.length - 1 ? step(1, 'Later months', small('M9 5l7 7-7 7'), from + 5 < last) : ''}</th>`).join('')}</tr></thead>${flat ? '<tbody>' : ''}${html}</tbody></table>`;
  };
  const monthList = (rows, limit) => { let g = -1, html = ''; rows.slice(0, limit).forEach(x => { const k = key(x.start); if (k !== g) { html += `${g < 0 ? '' : '</ul>'}<h2 class="sch__month">${label(k, 1)}</h2><ul class="clist">`; g = k; } html += classRow(x, `${x.days} ${x.days === 1 ? 'day' : 'days'}`); }); return html + (rows.length ? '</ul>' : ''); };
  const render = () => {
    const text = q.value.trim(), m = picked(), found = text ? search(text, topic.value) : null;
    const list = (found ? found.hits : all.filter(c => !topic.value || c.topic === topic.value)).filter(c => m === undefined || c.classes.some(x => key(x.start) === m));
    const rows = list.flatMap(c => c.classes.filter(x => m === undefined || key(x.start) === m).map(x => ({ ...x, course: c.title, days: c.days }))).sort((a, b) => a.start - b.start);
    const asTable = desk.matches || printing, total = asTable ? list.length : rows.length, limit = printing ? Infinity : shown;
    body.innerHTML = !list.length ? `<p class="sch__none">No public class matches that. <button class="linkish" type="button" data-s-clear2>Clear the filters</button>, or <a href="#quote" data-enquire="${esc(text)}">tell us which course you need</a>.</p>` : asTable ? table(list, limit, !!found) : monthList(rows, limit);
    count.textContent = `${found?.close && list.length ? 'No exact match. Closest: ' : ''}${rows.length.toLocaleString('en-MY')} ${rows.length === 1 ? 'class' : 'classes'} in ${list.length.toLocaleString('en-MY')} ${list.length === 1 ? 'course' : 'courses'}${m === undefined ? '' : `, ${label(m, 1)}`}`;
    more.hidden = total <= limit; $('span', more).textContent = `Show ${Math.min(STEP(), total - limit)} more`; clear.hidden = !(text || topic.value || month.value);
    document.dispatchEvent(new Event('rows'));
  };
  const change = () => {
    shown = STEP(); toMonth(); render();
    const p = new URLSearchParams(Object.entries({ month: month.value, topic: topic.value, q: q.value.trim() }).filter(([, v]) => v));
    try { history.replaceState(null, '', location.pathname + (p.size ? `?${p}` : '')); } catch { /* opened as a file */ }
  };
  const reset = () => { month.value = topic.value = q.value = ''; change(); q.focus(); };
  [month, topic].forEach(el => el.addEventListener('change', change)); q.addEventListener('input', change); clear.addEventListener('click', reset);
  $('[data-s-form]').addEventListener('submit', e => e.preventDefault());
  $$('[data-s-try]').forEach(b => b.addEventListener('click', () => { q.value = b.dataset.sTry; change(); }));
  more.addEventListener('click', () => { const n = shown; shown += STEP(); render(); const el = desk.matches ? $$('.sch tbody tr:not(.sch__group)', body)[n]?.querySelector('button') : $$('.cls', body)[n]?.querySelector('a'); el?.focus({ preventScroll: true }); });
  body.addEventListener('click', e => {
    const s = e.target.closest('[data-s-step]'); if (e.target.closest('[data-s-clear2]')) return reset(); if (!s) return;
    const d = +s.dataset.sStep; from = Math.max(first, Math.min(from + d * 3, last - 5)); render(); ($(`[data-s-step="${d}"]:not([disabled])`, body) || $(`[data-s-step="${-d}"]`, body)).focus();
  });
  desk.addEventListener('change', () => { shown = STEP(); render(); });
  addEventListener('beforeprint', () => { printing = true; render(); }); addEventListener('afterprint', () => { printing = false; render(); });
  $('[data-s-print]').addEventListener('click', () => print());
  shown = STEP(); toMonth(); render();
});

/* Enquiry panel: a date opens the form with the course and date already in it */
const enq = $('[data-enq]');
if (enq) {
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-enquire]'); if (!b) return; e.preventDefault();
    const { enquire, date = '', from, to, tag } = b.dataset, row = b.closest('.cls')?.querySelector('[data-ics]')?.dataset, f = from || row?.from, t = to || row?.to;
    $('[data-enq-what]').innerHTML = enquire ? `<strong>${esc(enquire)}</strong>${date ? `<span>${esc(date)}${tag || row?.tag ? ` <span class="tbc">[${esc(tag || row.tag)}]</span>` : ''}</span>` : ''}` : '';
    const cal = $('[data-enq-cal]'); cal.hidden = !f; if (f) Object.assign(cal.dataset, { ics: enquire, from: f, to: t, tag: tag || row?.tag || '' });
    if (qs.open) qs.close(); if (!enq.open) enq.showModal(); enq.scrollTop = 0;
  });
  enq.addEventListener('click', e => { if (e.target === enq || e.target.closest('[data-sheet-close]')) enq.close(); });
}

/* Schedule updates by email */
const upd = $('[data-updates]');
if (upd) upd.addEventListener('submit', async e => {
  e.preventDefault(); const out = $('[data-updates-status]'), mail = upd.email, wrong = !mail.value.trim() || !mail.checkValidity() ? mail : !upd.consent.checked ? upd.consent : null;
  [mail, upd.consent].forEach(f => f.setAttribute('aria-invalid', f === wrong));
  if (wrong) { out.textContent = wrong === mail ? 'Enter an email address, such as name@company.com' : 'Tick the box so we can email you'; wrong.focus(); return; }
  if (upd.website.value) return;
  if (!upd.getAttribute('action')) { out.innerHTML = `<strong>This form is not connected yet, so nothing has been sent.</strong> <a href="mailto:enquiry@bigtechmalaysia.com?subject=${encodeURIComponent('Schedule updates')}&body=${encodeURIComponent(`Please send schedule updates to ${mail.value.trim()}`)}">Ask by email instead</a>.`; return; }
  try { const r = await fetch(upd.action, { method: 'POST', body: new FormData(upd), headers: { Accept: 'application/json' } }); if (!r.ok) throw 0; upd.reset(); out.textContent = 'Thank you. We’ll email you when the schedule changes.'; }
  catch { out.textContent = 'We could not save your address. Please try again.'; }
});

})();
