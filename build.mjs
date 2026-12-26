// Builds the static site from src/ into site/, and the design plan into design/. Run: node build.mjs   (no dependencies)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { parseSchedule, esc, arrow, classRow, courseRow, packClasses, readClasses, homeClasses, MONTHS } from './src/assets/js/shared.js';
import { tile, quad, liveQuad, live, marks, heroTiles, heroPhotos, delay, outline } from './src/lib/tiles.mjs';
import { designPlan } from './src/lib/design-plan.mjs';
const R = path.dirname(fileURLToPath(import.meta.url)), S = path.join(R, 'src'), O = path.join(R, 'site');
const read = f => fs.readFileSync(path.join(S, f), 'utf8');

const config = {
  domain: 'https://bigtechmalaysia.com',
  whatsapp: '601111550413',   // TO CONFIRM: which number is used for WhatsApp
  draft: true,                // Keeps every page out of search engines. Set to false at launch
  formEndpoint: '',           // Empty = form is not connected, and says so when submitted
};
const wa = topic => `https://wa.me/${config.whatsapp}?text=${encodeURIComponent(`Hello Big Tech, I'd like to know more about ${topic}.`)}`;

const categories = JSON.parse(read('data/categories.json')), cats = Object.fromEntries(categories.map(c => [c.id, c.name]));
const courses = JSON.parse(read('data/courses.json')).filter(c => c.status === 'active'), bySlug = Object.fromEntries(courses.map(c => [c.slug, c]));
const need = s => bySlug[s] || (() => { throw Error('Unknown course ' + s); })();
const examples = c => c.examples.map(need);

/* ---------- Icons: one family, 24px, 1.75 stroke, square ends ---------- */
const icon = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const icons = {
  iSearch: icon('M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0zM15.2 15.2L21 21'), iDown: icon('M6 9l6 6 6-6'), iTick: icon('M4 12l6 6L20 6'), iAward: icon('M12 3a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM8.5 14L7 21l5-2.5L17 21l-1.5-7'), iCalendar: icon('M4 6h16v14H4zM4 11h16M8 3v5M16 3v5'), iTarget: icon('M4 20l4.5-1L20 7.5 16.5 4 5 15.5zM14 6.5l3.5 3.5'), iPeople: icon('M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-4 2.5-6 6.5-6s6.5 2 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6M17.5 14.5c2.6.6 4 2.5 4 5.5'), iMenu: icon('M3 7h18M3 12h18M3 17h18'), iClose: icon('M5 5l14 14M19 5L5 19'),
  iList: icon('M9 6h12M9 12h12M9 18h12M3 6h2M3 12h2M3 18h2'),
  iPhone: icon('M4 4h5l2 5-3 2a12 12 0 0 0 5 5l2-3 5 2v5h-2A14 14 0 0 1 4 6z'), iChat: icon('M4 4h16v12h-9l-5 4v-4H4z'),
};

const picture = (root, n, ws, w, h, alt, sizes, attrs = 'loading="lazy" decoding="async"') => `<picture><source type="image/avif" srcset="${ws.map(x => `${root}assets/img/${n}-${x}.avif ${x}w`).join(', ')}" sizes="${sizes}"><img src="${root}assets/img/${n}-${ws[1]}.webp" srcset="${ws.map(x => `${root}assets/img/${n}-${x}.webp ${x}w`).join(', ')}" sizes="${sizes}" width="${w}" height="${h}" alt="${esc(alt)}" ${attrs}></picture>`;

/* ---------- Home hero: the Building Grid ---------- */
const place = (r, c, m, d, turn) => `--r:${r};--c:${c};${m ? `--mr:${m[0]};--mc:${m[1]};` : ''}--d:${d}s;--t:turn-${turn};--h:hold-${turn}`;
const heroGrid = root => heroTiles.map((x, i) => `<span class="t${x.m ? '' : ' t--wide'}" style="${place(x.r, x.c, x.m, delay(x.r, x.c), i % 2 ? 'b' : 'a')}">${tile(x.t, live(1.2 + [4, 0, 7, 2, 5, 8, 3, 6, 1][i] * .44, i % 2))}</span>`).join('')
  + heroPhotos.map((p, i) => `<span class="ph ph--${p.corner}${p.m ? '' : ' t--wide'}" style="${place(p.r, p.c, p.m, delay(p.r, p.c, 2), i % 2 ? 'b' : 'a')};--bg:var(--${p.bg})"><span class="ph__in"><span class="live drift" style="--l:${-7 * i}s">${picture(root, 'hero-' + p.n, [240, 400, 640], 640, 640, p.alt, '(min-width:1024px) 20vw, 50vw', p.m ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"')}</span></span></span>`).join('');

// The opening scene: three photos of real workshops that fade into each other, and tiles stacked like a rising building
const stage = root => [['long', 'A trainer walking beside participants at a long training table'], ['hall', ''], ['group', '']].map(([n, alt], i) => `<div class="stage stage--${i + 1} live"><div class="live drift" style="--l:${-6 * i}s">${picture(root, 'stage-' + n, [640, 960, 1280], 1280, 800, alt, '(min-width:1024px) 64vw, 100vw', i ? 'loading="lazy" decoding="async" fetchpriority="low"' : 'fetchpriority="high"')}</div></div>`).join('');
const sky = [[3, 1, ['quarter', 'red', 'coral', 180]], [3, 2, ['half', 'coral', 'deep', 0]], [2, 2, ['lens', 'red', 'white', 0]], [3, 3, ['halves', 'deep', 'coral', 0]], [2, 3, ['disc', 'red', 'white', 0]], [1, 3, ['quarter', 'deep', 'red', 90]]]
  .map(([r, c, t], i) => `<span class="t" style="${place(r, c, null, (i * .11).toFixed(2), i % 2 ? 'b' : 'a')}">${tile(t, live(1.2 + [0, 2, 4, 1, 3, 5][i] * .66, i % 2))}</span>`).join('');

/* ---------- Categories ---------- */
const catLink = (root, c) => `${root}training/${c.id}/`;
const catPanel = (root, c, big) => `<article class="cat${big ? ' cat--big' : ''}">${big ? `<div class="photo photo--tr cat__pic">${picture(root, 'cat-it', [480, 800, 1080], 1080, 607, 'Participants working on laptops during an IT class', '(min-width:1024px) 50vw, 100vw')}</div>` : ''}
  ${liveQuad(marks[c.id], categories.indexOf(c) * .4)}<h3>${esc(c.name)}</h3><p>${esc(c.line)}</p><p class="cat__eg">${examples(c).slice(0, big ? 4 : 2).map(x => esc(x.title)).join(', ')}</p><p class="cat__go"><a class="link" href="${catLink(root, c)}">View courses<span class="vh"> in ${esc(c.name)}</span>${arrow}</a></p></article>`;
const defaults = ['microsoft-excel-level-1', 'generative-ai-for-business', 'the-new-manager', 'six-sigma-green-belt', 'outdoor-team-building', 'halal-quality-assurance'];
const logos = ['CompTIA', 'Microsoft', 'Tabung Pembangunan Kemahiran', 'CESMED', 'Department of Skills Development', 'HEARTS', '1Malaysia GRIP'].map(n => `<li>[LOGO: ${n}]</li>`).join('');
const outlineTiles = `<div class="outline" aria-hidden="true">${[['quarter', 180], ['lens'], ['half'], ['ring', 90], ['disc'], ['quarter', 270], ['halves'], ['quarter'], ['lens', 90], ['ring'], ['half', 90], ['quarter', 90]].map(([s, r = 0], i) => `<svg ${live((i * 5 % 12) / 3, i % 2)} viewBox="-1 -1 122 122">${outline([[s, 0, 0, r]])}</svg>`).join('')}</div>`;
// Public classes. src/data/schedule.csv is made from the Excel calendar by tools/import-calendar.py
const topics = JSON.parse(read('data/topics.json')), schedule = parseSchedule(read('data/schedule.csv'), m => console.warn('schedule.csv: ' + m));
schedule.filter(r => !topics.some(t => t.id === r.topic)).forEach(r => { throw Error(`schedule.csv: unknown topic "${r.topic}" for ${r.course}`); });
const packed = packClasses(schedule.sort((a, b) => topics.findIndex(t => t.id === a.topic) - topics.findIndex(t => t.id === b.topic) || a.row - b.row), topics), publicCourses = readClasses(packed, new Date()), publicTotal = publicCourses.length, classTotal = publicCourses.reduce((n, c) => n + c.classes.length, 0);
const shortDate = x => { const d = v => `${v.getDate()} ${MONTHS[v.getMonth()]}`; return +x.start === +x.end ? d(x.start) : x.start.getMonth() === x.end.getMonth() ? `${x.start.getDate()}–${d(x.end)}` : `${d(x.start)}–${d(x.end)}`; };
// The whole schedule as plain text, for search engines and browsers without JavaScript. The page's script replaces it with the filterable table
const scheduleFallback = topics.map(t => [t, publicCourses.filter(c => c.topic === t.id)]).filter(([, l]) => l.length).map(([t, l]) => `<h2 class="sch__month">${esc(t.name)}</h2><ul class="sfall">${l.map(c => `<li><h3>${esc(c.title)}</h3><p>${c.days} ${c.days === 1 ? 'day' : 'days'}. ${[...new Set(c.classes.map(x => x.start.getFullYear()))].map(y => `${y}: ${c.classes.filter(x => x.start.getFullYear() === y).map(shortDate).join(', ')}`).join('. ')}</p></li>`).join('')}</ul>`).join('');
const nextClasses = homeClasses(publicCourses);
// [label, number, text after it, where counting starts, still to confirm]. The course total comes from the catalogue itself
const figures = [['Year established', 2011, '', 1990], ['Courses on our public schedule', publicTotal, ''], ['Clients', 1000, '+', 0, 1], ['Trainers in our network', 1000, '+', 0, 1]].map(([l, n, after, from = 0, tbc]) => {
  const t = (l.startsWith('Year') ? n : n.toLocaleString('en-MY')) + after;
  return `<div><dt>${l}${tbc ? ' <span class="tbc">[CONFIRM]</span>' : ''}</dt><dd><span class="vh">${t}</span><span aria-hidden="true" data-count="${n}" data-from="${from}" data-after="${after}">${t}</span></dd></div>`;
}).join('');
const strip = (cls, ts) => `<div class="${cls}" aria-hidden="true">${ts.map((t, i) => tile(t, live((i * 3 % ts.length) * 4 / ts.length, i % 2))).join('')}</div>`;
const quoteTiles = strip('quote__tiles', [['quarter', 'red', 'coral', 180], ['lens', 'deep', 'white', 0], ['half', 'red', 'deep', 0], ['ring', 'deep', 'coral', 90], ['halves', 'deep', 'coral', 0], ['quarter', 'red', 'white', 270], ['disc', 'deep', 'red', 0], ['lens', 'red', 'coral', 90]]);
const headTiles = strip('phead__tiles', [['quarter', 'red', 'coral', 180], ['half', 'coral', 'deep', 0], ['lens', 'red', 'white', 0], ['ring', 'deep', 'coral', 180]]);
const founderTiles = strip('founder__tiles', [['quarter', 'red', 'coral', 90], ['lens', 'ink', 'white', 0], ['disc', 'coral', 'ink', 0]]);
// Moving line of course names. It is decoration: the same courses are in the finder, so screen readers skip it
const ribbonNames = ['microsoft-excel-level-1', 'coaching-and-mentoring', 'six-sigma-green-belt', 'generative-ai-for-business', 'family-days', 'halal-quality-assurance', 'power-bi-essentials', 'negotiation-skills', 'value-stream-mapping', 'cybersecurity-awareness-and-best-practices', 'job-coach-for-pwd', 'project-management'];
const ribbonTiles = [['lens', 'red', 'coral'], ['quarter', 'ink', 'coral'], ['half', 'red', 'deep'], ['disc', 'ink', 'red']];
const ribbon = `<div class="ribbon" aria-hidden="true"><div class="live ribbon__in">${[0, 1].map(() => ribbonNames.map((s, i) => `<span>${esc(need(s).title.replace(/ Level 1$/, ''))}</span>${tile(ribbonTiles[i % 4], live(i % 4))}`).join('')).join('')}</div></div>`;

/* ---------- Pages ---------- */
const stub = t => `<section class="section"><div class="wrap stub"><h1>${esc(t)}</h1><p class="lead">This page is built in the next stage, after the home page is approved.</p><p><a class="btn btn--line" href="{{home}}">Back to the home page</a></p></div></section>`;
const pages = [
  { out: 'index.html', title: 'HRD Corp Claimable Training in Malaysia | Big Tech Sdn Bhd', desc: 'IT, certification, AI, soft skills and quality management training across Malaysia. Join a public class or book customised training for your team.', body: read('pages/en/index.html'), home: true, dark: true },
  { out: 'public-schedule/index.html', path: 'public-schedule/', name: 'Public schedule', nav: 'Schedule', title: 'Public Training Schedule | Big Tech Sdn Bhd', desc: 'Find upcoming public classes by month and topic, then enquire online.', body: read('pages/en/public-schedule.html'), dark: true },
  ...[['training/', 'Training', 'Training'], ...categories.map(c => [`training/${c.id}/`, c.name, 'Training']), ['hrd-corp-claims/', 'HRD Corp claims', 'Claims'], ['about/', 'About', 'About'], ['gallery/', 'Gallery', 'About'], ['insights/', 'Insights', 'Insights'], ['contact/', 'Contact', 'Contact'], ['privacy-policy/', 'Privacy policy', '']]
    .map(([p, t, nav]) => ({ out: p + 'index.html', title: `${t} | Big Tech Sdn Bhd`, body: stub(t), nav, stub: true })),
];
const orgLd = JSON.stringify({ '@context': 'https://schema.org', '@type': 'EducationalOrganization', name: 'Big Tech Sdn Bhd', url: config.domain + '/', logo: config.domain + '/assets/img/logo-symbol.svg', slogan: 'Building. Intelligent. Generation.', foundingDate: '2011-02-01', founder: { '@type': 'Person', name: 'Haslina Hamidon' }, email: 'enquiry@bigtechmalaysia.com', telephone: '+60364114143', address: { '@type': 'PostalAddress', streetAddress: 'Unit 610, Block B, Pusat Dagangan Phileo Damansara 1, Jalan 16/11, Seksyen 16', postalCode: '46350', addressLocality: 'Petaling Jaya', addressRegion: 'Selangor', addressCountry: 'MY' } });

// Files are overwritten in place. Nothing is deleted, so a page or photo removed from src/ has to be removed from site/ by hand.
fs.cpSync(path.join(S, 'assets'), path.join(O, 'assets'), { recursive: true, filter: f => !f.endsWith('.js') });
// One plain script, so the pages also work when opened directly as files
fs.mkdirSync(path.join(O, 'assets/js'), { recursive: true });
fs.writeFileSync(path.join(O, 'assets/js/site.js'), `(() => {\n${read('assets/js/shared.js').replace(/^export /gm, '')}\n${read('assets/js/site.js').replace(/^import .*\n/gm, '')}\n${read('assets/js/tools.js')}\n${read('assets/js/schedule.js')}\n})();\n`);

// The course list for quick search on pages that do not already carry it
const courseData = courses.map(({ status, ...c }) => c);
fs.writeFileSync(path.join(O, 'assets/js/course-data.js'), `window.bigTechData = ${JSON.stringify({ cats, courses: courseData })};\n`);
// Pages that quick search can find: [address, name, line underneath, extra words people may type]
const searchPages = [['public-schedule/', 'Public schedule', 'Find a class by month, topic or keyword', 'dates calendar classes'], ['hrd-corp-claims/', 'HRD Corp claims', 'HRD Corp claimable training', 'hrdf levy grant claimable'], ['about/', 'About', 'Who we are', 'company founder haslina profile'], ['contact/', 'Contact', 'Phone, email and address', 'location map whatsapp office'], ['insights/', 'Insights', 'Ideas for developing your people', 'articles blog'], ...categories.map(c => [`training/${c.id}/`, c.name, c.line, 'training category'])];

fs.writeFileSync(path.join(O, 'assets/js/classes.js'), `window.bigTechClasses = ${JSON.stringify(packed)};\n`);

for (const p of pages) {
  const root = '../'.repeat(p.out.split('/').length - 1), home = p.home ? '' : root + 'index.html';
  const cur = Object.fromEntries(['Training', 'Schedule', 'Claims', 'About', 'Insights', 'Contact'].map(n => ['cur' + n, p.nav === n ? ' aria-current="page"' : '']));
  const v = {
    root, home, arrow, ...icons, ...cur, whatsapp: esc(wa('your training programmes')), formEndpoint: config.formEndpoint, year: new Date().getFullYear(), heroGrid: heroGrid(root), logos, figures, outlineTiles, stage: stage(root), sky, quoteTiles, founderTiles, ribbon,
    searchPages: searchPages.map(([u, n, l, k]) => `<li class="qs__row" data-k="${esc(`${n} ${k}`)}"><a href="${root}${u}"><strong>${esc(n)}</strong><span>${esc(l)}</span></a></li>`).join(''),
    megaItems: categories.map(c => `<li><a class="mega__cat" href="${catLink(root, c)}">${quad(marks[c.id])}<strong>${esc(c.name)}</strong></a><p>${esc(c.line)}</p><ul>${examples(c).map(x => `<li><a href="${catLink(root, c)}#${x.slug}">${esc(x.title)}</a></li>`).join('')}</ul></li>`).join(''),
    mobileCats: categories.map(c => `<li><a href="${catLink(root, c)}">${quad(marks[c.id])}${esc(c.name)}</a></li>`).join(''),
    footerCats: categories.map(c => `<li><a href="${catLink(root, c)}">${esc(c.name)}</a></li>`).join(''),
    finderChips: categories.map(c => `<label class="chip"><input type="radio" name="category" value="${c.id}"><span>${esc(c.short)}</span></label>`).join(''),
    courseTotal: courses.length, finderDefault: defaults.map(s => courseRow(root, need(s))).join(''),
    categories: categories.map((c, i) => catPanel(root, c, !i)).join(''), classes: nextClasses.map(x => classRow(x, x.topicName)).join('') || '<li class="cls--none">New dates are being finalised. <a href="#quote">Tell us which course you need</a> and we’ll contact you.</li>',
    quoteForm: read('partials/quote-form.html'), pageName: p.name || 'Home', headTiles, scheduleFallback, classTotal: classTotal.toLocaleString('en-MY'), publicTotal, topicOptions: topics.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join(''),
    photoWhy: picture(root, 'why', [480, 800, 1280], 1280, 902, 'Five participants working through an exercise together at a round table', '(min-width:1024px) 45vw, 100vw'),
    photoInsight: picture(root, 'insight-data', [480, 800, 1200], 1200, 900, 'A trainer pointing at a spreadsheet on a projector screen', '(min-width:1024px) 60vw, 100vw'),
  };
  const fill = s => { for (let i = 0; i < 3; i++) s = s.replace(/\{\{(\w+)\}\}/g, (m, k) => { if (!(k in v)) throw Error(`${p.out}: unknown {{${k}}}`); return v[k]; }); return s; };
  const html = `<!doctype html>
<html lang="en-MY">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
${p.stub || config.draft ? '<meta name="robots" content="noindex, nofollow">\n' : ''}${p.stub ? '' : `<meta name="description" content="${esc(p.desc)}">
<link rel="canonical" href="${config.domain}/${p.path || ''}">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${config.domain}/${p.path || ''}">
<script type="application/ld+json">${p.path ? JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: config.domain + '/' }, { '@type': 'ListItem', position: 2, name: p.name, item: `${config.domain}/${p.path}` }] }) : orgLd}</script>`}
<link rel="icon" href="${root}assets/img/logo-symbol.svg" type="image/svg+xml">
<link rel="preload" href="${root}assets/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;700&display=swap">
<link rel="stylesheet" href="${root}assets/css/site.css">
<script src="${root}assets/js/site.js" defer></script>
</head>
<body${p.dark ? ' class="dark-top"' : ''}>
${fill(read('partials/header.html'))}
<main id="main" tabindex="-1">
${fill(p.body)}
</main>
${fill(read('partials/footer.html'))}
${fill(read('partials/dialogs.html'))}
${p.home ? `<script type="application/json" id="course-data">${JSON.stringify({ root, cats, courses: courseData }).replace(/</g, '\\u003c')}</script>\n` : ''}</body>
</html>
`;
  const f = path.join(O, p.out); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html);
}
fs.mkdirSync(path.join(R, 'design'), { recursive: true });
fs.writeFileSync(path.join(R, 'design/design-plan.html'), designPlan({ categories, heroGrid: heroGrid('../site/'), arrow }));
console.log(`Built ${pages.length} pages, ${courses.length} courses, ${classTotal} classes in ${publicTotal} public courses.`);
