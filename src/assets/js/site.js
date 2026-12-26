import { parseSchedule, upcoming, formatRange, esc, arrow, classRow, courseRow, makeSearch, addButton, closeIcon } from './shared.js';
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
