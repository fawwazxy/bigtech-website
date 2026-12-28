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
