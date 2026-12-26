(() => {
// Shared by the build script and the browser: schedule reading, search and row markup.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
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
    good.push({ start, end, course: r.course, venue: r.venue, status: r.status, sample: /sample/i.test(r.note) });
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
const classRow = (x, sub = '') => {
  const f = formatRange(x.start, x.end), c = esc(x.course);
  return `<li class="cls"><p class="cls__date"><span class="cls__d">${String(x.start.getDate()).padStart(2, '0')}</span><span>${MONTHS[x.start.getMonth()]} ${x.start.getFullYear()}</span></p><div class="cls__main"><h3>${c}</h3><p>${[sub, x.venue, x.status].filter(Boolean).map(esc).join(' · ')}</p></div><p class="cls__range">${f}${x.sample ? ' <span class="tbc">[SAMPLE]</span>' : ''}<span class="cls__days" data-start="${iso(x.start)}"></span></p><a class="link" href="#quote" data-enquire="${c}" data-date="${f}">Enquire${arrow}<span class="vh"> about ${c}, ${f}</span></a><button class="add add--cal" type="button" data-ics="${c}" data-from="${iso(x.start)}" data-to="${iso(x.end)}"${x.sample ? ' data-sample="1"' : ''} title="Save the date to your calendar">${small('M4 6h16v14H4zM4 11h16M8 3v5M16 3v5')}<span class="vh">Save ${c}, ${f}, to your calendar</span></button></li>`;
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

/* Continuous motion: off-screen sections rest, and the pause button stops everything */
const html = document.documentElement, moving = matchMedia('(prefers-reduced-motion: no-preference)');
const store = v => { try { return v === undefined ? localStorage.getItem('motion') : localStorage.setItem('motion', v); } catch { return null; } };
const labels = () => { const paused = html.matches('.still, .calm'); $$('[data-motion]').forEach(b => { b.hidden = !moving.matches || !$('.live'); $('[data-motion-label]', b).textContent = paused ? 'Play animation' : 'Pause animation'; }); };
if (store() === 'off') html.classList.add('calm');
moving.addEventListener('change', labels); labels();
$$('[data-motion]').forEach(b => b.addEventListener('click', () => { const paused = html.matches('.still, .calm'); html.classList.remove('calm'); html.classList.toggle('still', !paused); store(paused ? 'on' : 'off'); labels(); }));
if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('off', !e.isIntersecting)), { rootMargin: '100px' }); $$('main > section').forEach(s => io.observe(s)); }

/* Section entrances: blocks slide up as they come into view. They are never hidden, so nothing is blank if this does not run */
const calm = () => !moving.matches || html.matches('.still, .calm');
if ('IntersectionObserver' in window) {
  const groups = '.section h2, .finder h2, .numbers h2, .quote h2, .course, .cat, .steps li, .cls, .why__text h3, .why__text h3 + p, .logos li, .photo, .founder__art, .founder__text p, .ins, .qform';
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
    more.innerHTML = n > LIMIT ? `<a class="link" href="${root}training/?${new URLSearchParams({ q: text, category: cat })}">See all ${n} results${arrow}</a>` : '';
  };
  input.addEventListener('input', run); $$('input[name=category]', finder).forEach(r => r.addEventListener('change', run)); // not the text field: redrawing as it loses focus would swallow a click on a result
  $('.finder__form').addEventListener('submit', e => { e.preventDefault(); run(); });
  $('[data-finder-go]').hidden = true; // results are instant, so the button is only needed without JavaScript
}
// Read the schedule file again in the browser, so staff only have to replace one file
if (cls && location.protocol !== 'file:') {
  fetch(cls.dataset.src, { cache: 'no-cache' }).then(r => r.ok ? r.text() : Promise.reject(r.status)).then(t => {
    const all = upcoming(parseSchedule(t, m => console.warn('schedule.csv: ' + m)), new Date(), Infinity), rows = all.slice(0, 5), by = Object.fromEntries(data.courses.map(c => [c.title, c]));
    all.filter(x => !x.sample).forEach(x => { if (by[x.course]) by[x.course].next ??= formatRange(x.start, x.end); }); // real dates also show in the course finder
    $('[data-sample-note]').hidden = !rows.some(r => r.sample);
    cls.innerHTML = rows.map(x => classRow(x, by[x.course]?.subcategory)).join('') || '<li class="cls--none">New dates are being finalised. <a href="#quote" data-enquire="">Tell us which course you need</a> and we’ll contact you.</li>';
    document.dispatchEvent(new Event('rows'));
  }).catch(() => {}); // keep the rows already in the page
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
    try { const r = await fetch(url, { method: 'POST', body: d, headers: { Accept: 'application/json' } }); if (!r.ok) throw 0; location.href = 'thank-you/'; }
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
  const { hits, close } = find ? find(text, '') : { hits: [], close: false }, n = hits.length;
  const rows = hits.slice(0, 7).map(x => `<li class="qs__row"><a href="${siteRoot}training/${x.category}/#${x.slug}"><strong>${markWords(x.title, text)}</strong><span>${esc(x.subcategory)}</span></a>${addButton(x)}</li>`).join('');
  out.innerHTML = (pages.length ? `<h3>Pages</h3><ul>${pages.map(p => p.html).join('')}</ul>` : '') + (n ? `<h3>${close ? 'Closest programmes' : 'Programmes'}</h3><ul>${rows}</ul>` : '')
    + (n > 7 ? `<p><a class="link" href="${siteRoot}training/?${new URLSearchParams({ q: text })}">See all ${n} results${arrow}</a></p>` : '')
    + (n || !find ? '' : `<p class="qs__none">We couldn’t find that course, but we may be able to build it for you. <a href="${homeUrl}#quote" data-enquire="${esc(text)}">Tell us what you need.</a></p>`);
  said.textContent = find ? `${n} ${n === 1 ? 'programme' : 'programmes'}` : ''; paint();
};
const openSearch = () => { if (qs.open) return qi.select(); if (menu.open) menu.close(); if (sheet.open) sheet.close(); setMega(false); loadData(); qs.showModal(); qi.focus(); qi.select(); };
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
  const { ics: name, from, to, sample } = b.dataset, day = (s, plus = 0) => { const [y, m, d] = s.split('-'); return new Date(Date.UTC(y, m - 1, +d + plus)).toISOString().slice(0, 10).replace(/-/g, ''); }, safe = s => s.replace(/[\\;,]/g, '\\$&');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Big Tech Sdn Bhd//Website//EN', 'BEGIN:VEVENT', `UID:${from}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}@bigtechmalaysia.com`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART;VALUE=DATE:${day(from)}`, `DTEND;VALUE=DATE:${day(to, 1)}`, `SUMMARY:${safe((sample ? '[SAMPLE DATE] ' : '') + name)}`, 'DESCRIPTION:Big Tech Sdn Bhd public class. Not a booking.', 'END:VEVENT', 'END:VCALENDAR'];
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar' })); a.download = `${name.replace(/[^\w+ -]/g, '')}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});

/* ---------- Hero tiles answer the visitor: point at one and it turns, press anywhere and a wave runs through the grid ---------- */
const grid = $('.hero .grid5');
if (grid) {
  const tiles = $$('.t', grid), busy = new WeakSet();
  // The tile shrinks just enough at every angle to stay inside its own square
  const steps = [...Array(17).keys()].map(i => { const t = i / 16, a = 90 * t * t * (3 - 2 * t), r = a * Math.PI / 180; return [a, 1 / (Math.cos(r) + Math.sin(r))]; });
  const turn = (el, wait = 0) => {
    if (busy.has(el) || calm()) return; busy.add(el);
    const at = +(el.dataset.turned || 0), to = at + 90; el.dataset.turned = to;
    el.animate(steps.map(([a, s]) => ({ rotate: `${at + a}deg`, scale: s })), { duration: 700, delay: wait, fill: 'backwards' }).onfinish = () => { busy.delete(el); };
    el.style.rotate = `${to}deg`;
  };
  tiles.forEach(el => el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') turn(el); }));
  grid.addEventListener('click', e => {
    if (e.target.closest('button')) return;
    const g = grid.getBoundingClientRect(), u = tiles.find(t => t.offsetWidth).offsetWidth;
    tiles.forEach(t => turn(t, Math.hypot(t.offsetLeft + u / 2 - (e.clientX - g.left), t.offsetTop + u / 2 - (e.clientY - g.top)) / u * 90));
  });
}
/* The outline tile under the pointer lights up behind the figures */
const nums = $('.numbers'), bg = $('.numbers__bg');
if (nums) {
  const cellsIn = $$('svg', bg); let lit;
  const light = el => { if (el !== lit) { lit?.classList.remove('is-lit'); el?.classList.add('is-lit'); lit = el; } };
  nums.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = bg.getBoundingClientRect(), u = r.width / 4, x = Math.floor((e.clientX - r.left) / u), y = Math.floor((e.clientY - r.top) / u); light(x < 0 || x > 3 ? null : cellsIn[y * 4 + x]); });
  nums.addEventListener('pointerleave', () => light(null));
}

})();
