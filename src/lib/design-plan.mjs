// One-page design plan: colour, type, the eight tiles and the home page wireframe. Uses the site's own stylesheet.
import { C, tile, quad, marks, names } from './tiles.mjs';
const palette = [['Brand red', C.red, 'Main buttons, active states, key tiles', 1], ['Deep red', C.deep, 'Button hover, links on white', 1], ['Coral', C.coral, 'Tiles only'], ['Ink', C.ink, 'Headings, footer, dark section', 1], ['Slate', C.slate, 'Body text', 1], ['Field border', '#7D8594', 'Form outlines'], ['Line', C.line, 'Dividers'], ['Mist', C.mist, 'Section background'], ['White', C.white, 'Main background'], ['Success', '#1B7F4B', 'Form success only', 1]];
const type = [['Hero', 72, 40, 700, 'Moves people forward'], ['Page title', 54, 34, 700, 'Public training schedule'], ['Section title', 40, 28, 600, 'Upcoming public classes'], ['Sub-heading', 26, 22, 600, 'Leadership and soft skills'], ['Card title', 20, 18, 600, 'Coaching and Mentoring'], ['Lead', 21, 18, 400, 'We handle the paperwork.', 1], ['Body', 17, 16, 400, 'We shape each workshop around your goals.', 1], ['Small', 14, 14, 500, '18–19 January 2027', 1]];
const set = [['quarter', 'mist', 'red'], ['lens', 'red', 'coral'], ['half', 'ink', 'coral'], ['disc', 'ink', 'red'], ['solid', 'deep'], ['halves', 'mist', 'red'], ['ring', 'ink', 'white']];

// Wireframes: [label, height, boxes]. A box is [x, y, w, h, kind] in percent of the row. Kinds: t text, b button, i image, l line row, g grid
const desk = [
  ['1 Hero', 200, [[4, 26, 38, 22, 't'], [4, 52, 34, 8, 't'], [4, 68, 13, 7, 'b'], [19, 68, 11, 7, 'o'], [50, 0, 50, 100, 'g']]],
  ['2 Credibility line', 14, [[4, 35, 18, 30, 't'], [28, 35, 18, 30, 't'], [53, 35, 18, 30, 't'], [78, 35, 18, 30, 't']]],
  ['3 Course finder', 62, [[4, 10, 34, 10, 't'], [4, 28, 92, 16, 'o'], [4, 52, 44, 8, 'o'], [4, 68, 44, 22, 'l'], [52, 68, 44, 22, 'l']], 'mist'],
  ['4 Training categories', 84, [[4, 8, 40, 9, 't'], [4, 26, 45, 66, 'i'], [50, 26, 22, 32, 'o'], [74, 26, 22, 32, 'o'], [50, 60, 22, 32, 'o'], [74, 60, 22, 32, 'o']]],
  ['5 How it works', 46, [[4, 12, 42, 15, 't'], [4, 48, 21, 30, 's'], [28, 48, 21, 30, 's'], [52, 48, 21, 30, 's'], [76, 48, 20, 30, 's']], 'mist'],
  ['6 Company in numbers', 60, [[4, 12, 40, 20, 'w'], [4, 40, 46, 20, 'w'], [4, 68, 46, 20, 'w'], [62, 38, 32, 22, 'w']], 'ink'],
  ['7 Upcoming classes', 60, [[4, 10, 34, 12, 't'], [82, 10, 14, 12, 'o'], [4, 34, 92, 56, 'l']]],
  ['8 Why Big Tech', 70, [[4, 10, 37, 80, 'i'], [50, 12, 42, 18, 't'], [50, 40, 38, 46, 'l']], 'mist'],
  ['9 Partners', 30, [[33, 14, 34, 18, 't'], [6, 50, 11, 34, 'o'], [19, 50, 11, 34, 'o'], [32, 50, 11, 34, 'o'], [45, 50, 11, 34, 'o'], [58, 50, 11, 34, 'o'], [71, 50, 11, 34, 'o'], [84, 50, 11, 34, 'o']]],
  ['10 Founder', 46, [[4, 20, 50, 34, 't'], [4, 66, 20, 10, 't'], [70, 12, 22, 76, 'i']], 'mist'],
  ['11 Insights', 72, [[4, 8, 36, 10, 't'], [4, 26, 60, 46, 'i'], [68, 52, 28, 14, 't'], [4, 80, 45, 14, 'l'], [52, 80, 44, 14, 'l']]],
  ['12 Quotation form', 66, [[4, 14, 32, 26, 'w'], [44, 10, 52, 80, 'f']], 'red'],
  ['13 Footer', 36, [[4, 16, 20, 40, 'w'], [30, 16, 13, 50, 'w'], [47, 16, 11, 50, 'w'], [62, 16, 13, 50, 'w'], [78, 16, 18, 50, 'w']], 'ink'],
];
const phone = [
  ['Text, then button', 96, [[8, 8, 78, 34, 't'], [8, 50, 70, 16, 't'], [8, 76, 84, 14, 'b']]], ['4 × 3 grid', 112.5, [[0, 0, 100, 100, 'g4']]], ['2 × 2 facts', 22, [[8, 14, 36, 24, 't'], [54, 14, 36, 24, 't'], [8, 58, 36, 24, 't'], [54, 58, 36, 24, 't']]],
  ['Finder', 80, [[8, 8, 70, 10, 't'], [8, 24, 84, 12, 'o'], [8, 42, 84, 10, 'o'], [8, 60, 84, 34, 'l']], 'mist'], ['Categories, stacked', 100, [[8, 5, 84, 34, 'i'], [8, 46, 84, 48, 'l']]], ['Steps, vertical', 70, [[8, 10, 84, 80, 'l']], 'mist'],
  ['Numbers', 66, [[8, 10, 60, 14, 'w'], [8, 34, 60, 14, 'w'], [8, 56, 60, 14, 'w'], [8, 78, 60, 14, 'w']], 'ink'], ['Classes', 74, [[8, 8, 84, 84, 'l']]], ['Why', 84, [[8, 6, 84, 44, 'i'], [8, 58, 84, 36, 'l']], 'mist'], ['Form', 80, [[8, 6, 70, 14, 'w'], [8, 28, 84, 66, 'f']], 'red'], ['Fixed contact bar', 16, [[3, 20, 30, 60, 'o'], [36, 20, 26, 60, 'o'], [65, 20, 32, 60, 'b']]],
];
const wire = (rows, W) => {
  let y = 0; const fills = { mist: C.mist, ink: C.ink, red: C.red };
  const body = rows.map(([label, h, boxes, bg]) => {
    const X = p => p / 100 * W, Y = p => y + p / 100 * h; let s = `<path fill="${fills[bg] || C.white}" d="M0 ${y}h${W}v${h}H0z"/>`;
    for (const [bx, by, bw, bh, k] of boxes) {
      const [x, yy, w, hh] = [X(bx), Y(by), X(bw), bh / 100 * h], r = (f, o = '') => `<rect x="${x}" y="${yy}" width="${w}" height="${hh}" fill="${f}" ${o}/>`;
      if (k === 't') s += r(C.slate, 'opacity=".55"'); else if (k === 'w') s += r(C.white, 'opacity=".55"'); else if (k === 'b') s += r(C.red); else if (k === 'f') s += r(C.white);
      else if (k === 'o') s += r(C.white, `stroke="#7D8594"`); else if (k === 'i') s += r(C.line, 'stroke="#7D8594"') + `<path d="M${x} ${yy}l${w} ${hh}M${x + w} ${yy}l${-w} ${hh}" stroke="#7D8594" stroke-width=".6"/>`;
      else if (k === 's') s += `<rect x="${x}" y="${yy}" width="8" height="8" fill="${C.ink}"/><path d="M${x + 8} ${yy + 4}h${w - 2}" stroke="${C.ink}"/>`;
      else if (k === 'l') { const n = Math.max(1, Math.round(hh / 9)); for (let i = 0; i <= n; i++) s += `<path d="M${x} ${yy + hh / n * i}h${w}" stroke="#7D8594" stroke-width=".8"/>`; }
      else { const n = k === 'g' ? 5 : 4, m = k === 'g' ? 5 : 3, u = Math.min(w / n, hh / m), ox = x + w - u * n; const ph = k === 'g' ? [[1, 0], [3, 1], [2, 3], [0, 2]] : [[0, 0], [2, 1]];
        for (let a = 0; a < n; a++) for (let b = 0; b < m; b++) s += `<rect x="${ox + a * u}" y="${yy + b * u}" width="${u}" height="${u}" fill="${[C.red, C.ink, C.coral, C.mist][(a * 3 + b) % 4]}"/>`;
        for (const [a, b] of ph) s += `<rect x="${ox + a * u}" y="${yy + b * u}" width="${u * 2}" height="${u * 2}" fill="${C.line}" stroke="#7D8594"/><path d="M${ox + a * u} ${yy + b * u}l${u * 2} ${u * 2}m0 ${-u * 2}l${-u * 2} ${u * 2}" stroke="#7D8594" stroke-width=".6"/>`; }
    }
    s += `<text x="${W + 8}" y="${y + Math.min(h / 2 + 3, 14)}">${label}</text><path d="M0 ${y + h}h${W}" stroke="${C.line}"/>`; y += h; return s;
  }).join('');
  return `<svg viewBox="-1 -1 ${W + 112} ${y + 2}" role="img" aria-label="Home page wireframe: ${rows.map(r => r[0]).join('; ')}">${body}<rect width="${W}" height="${y}" fill="none" stroke="${C.ink}"/></svg>`;
};

export const designPlan = ({ categories, heroGrid }) => `<!doctype html>
<html lang="en-MY" class="calm"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Design plan | Big Tech Sdn Bhd</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;700&display=swap"><link rel="stylesheet" href="../site/assets/css/site.css">
<style>
  body { padding: 0; } .dp { padding-block: 48px; display: grid; gap: 64px; } .dp h2 { margin-bottom: 24px; } .dp small, .dp figcaption, .dp td, .dp text { font: 500 14px/1.5 var(--body); } .dp figure { margin: 0; }
  .top { display: grid; gap: 32px; align-items: center; } .top > div > img { width: 69px; } .top h1 { margin-block: 24px 16px; } .top .grid5 { --u: min(17vw, 88px); grid-template: repeat(5, var(--u)) / repeat(5, var(--u)); justify-content: start; }
  .top .t { grid-area: var(--r) / var(--c); display: block; } .top .ph { grid-area: var(--r) / var(--c) / span 2 / span 2; display: block; }
  .sw { display: grid; grid-template-columns: repeat(auto-fit, minmax(112px, 1fr)); border: 1px solid var(--line); } .sw div { min-height: 176px; padding: 16px; display: flex; flex-direction: column; justify-content: flex-end; color: var(--ink); } .sw b { font-weight: 600; } .sw .d { color: var(--white); } .sw small { margin-top: 4px; }
  .prop { display: grid; grid-template-columns: minmax(0, 70fr) minmax(0, 20fr) minmax(0, 10fr); margin-top: 16px; border: 1px solid var(--line); } .prop span { padding: 8px 12px; font: 500 14px/1.5 var(--body); }
  .ty { width: 100%; border-collapse: collapse; } .ty td { border-top: 1px solid var(--line); padding: 12px 16px 12px 0; vertical-align: baseline; } .ty td:last-child { color: var(--ink); overflow-wrap: anywhere; }
  .tl { display: grid; grid-template-columns: repeat(auto-fit, minmax(112px, 1fr)); gap: 24px; } .tl svg, .tl .ph { width: 100%; aspect-ratio: 1; height: auto; margin-bottom: 8px; } .tl .ph { animation: none; display: block; grid-area: auto; } .tl .ph img { animation: none; }
  .wf { display: grid; gap: 48px; } .wf svg { width: 100%; height: auto; } .wf text { fill: var(--slate); font-size: 7px; } .wf .p text { font-size: 9px; }
  @media (min-width: 900px) { .top { grid-template-columns: 1fr auto; } .two { display: grid; grid-template-columns: 7fr 5fr; gap: 64px; } .wf { grid-template-columns: 7fr 3.6fr; align-items: start; } }
</style></head><body><main class="wrap dp">
  <div class="top"><div><img src="../site/assets/img/logo-symbol.svg" alt="Big Tech Sdn Bhd" width="69" height="72"><h1>Design plan: the Building Grid</h1><p class="lead">The logo is a square built from circles, and the tagline is about building. So the site has one idea: square tiles that build into something complete. In the hero, four photos turn around a centre disc, the way the circles meet in the logo. On the site the tiles never stop: one turns a quarter every moment and photos drift slowly. Visitors whose device asks for less motion see a still page.</p></div><div class="grid5">${heroGrid}</div></div>
  <section><h2>Colour</h2><div class="sw">${palette.map(([n, v, u, d]) => `<div class="${d ? 'd' : ''}" style="background:${v}"><b>${n}</b><small>${v}</small><small>${u}</small></div>`).join('')}</div><div class="prop"><span>70% white and mist</span><span style="background:${C.ink};color:#fff">20% ink and slate</span><span style="background:${C.red};color:#fff">10% red</span></div></section>
  <section><h2>Type</h2><table class="ty">${type.map(([n, d, m, w, s, b]) => `<tr><td>${n}<br>${b ? 'Inter' : 'Archivo'} ${w}</td><td>${d} / ${m}px</td><td style="font:${w} clamp(${Math.min(m, 20)}px, ${(d / 14).toFixed(2)}vw, ${d}px)/1.15 var(--${b ? 'body' : 'head'})">${s}</td></tr>`).join('')}</table></section>
  <section><h2>The eight tiles</h2><div class="tl">${set.map((t, i) => `<figure>${tile(t)}<figcaption>${i + 1}. ${names[t[0]]}</figcaption></figure>`).join('')}<figure><span class="ph ph--bl" style="--bg:var(--coral)"><span class="ph__in"><img src="../site/assets/img/hero-a-400.webp" alt=""></span></span><figcaption>8. Photo tile</figcaption></figure></div></section>
  <section><h2>One fixed arrangement per category</h2><div class="tl">${categories.map(c => `<figure>${quad(marks[c.id])}<figcaption>${c.name}</figcaption></figure>`).join('')}</div></section>
  <section><h2>Home page wireframe</h2><div class="wf"><figure class="d">${wire(desk, 480)}<figcaption>Desktop: 12 columns, 1280px wide, 112px between sections. No two neighbouring sections share a layout.</figcaption></figure><figure class="p">${wire(phone, 150)}<figcaption>Phone: 4 columns, 64px between sections. The main button shows without scrolling.</figcaption></figure></div></section>
</main></body></html>
`;
