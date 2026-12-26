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
