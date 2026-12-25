// The Building Grid: eight tiles on a 120 x 120 square. Tiles turn in 90 degree steps and use palette colours only.
export const C = { red: '#D92620', deep: '#81000A', coral: '#E8735A', ink: '#15171C', slate: '#4A5160', line: '#DFE2E7', mist: '#F4F5F7', white: '#FFFFFF' };
export const shapes = {
  quarter: '<path d="M0 0h120A120 120 0 0 1 0 120z"/>',                                              // 1 Quarter circle, corner origin
  lens: '<path d="M0 0a120 120 0 0 1 120 120A120 120 0 0 1 0 0z"/>',                                 // 2 Two quarter circles that form a lens
  half: '<path d="M0 0a60 60 0 0 1 0 120z"/>',                                                       // 3 Half circle
  disc: '<circle cx="60" cy="60" r="42"/>',                                                          // 4 Full circle, inset
  solid: '',                                                                                         // 5 Solid square
  halves: '<path d="M0 60a60 60 0 0 1 120 0zM0 120a60 60 0 0 1 120 0z"/>',                           // 6 Two stacked half circles
  ring: '<path d="M0 60v60A120 120 0 0 0 120 0H60A60 60 0 0 1 0 60z"/>',                             // 7 Quarter circle ring
};                                                                                                   // 8 Photo tile: .ph in site.css
export const names = { quarter: 'Quarter circle', lens: 'Lens', half: 'Half circle', disc: 'Inset circle', solid: 'Solid square', halves: 'Stacked half circles', ring: 'Quarter ring' };
const cell = ([shape, bg, fg, rot = 0], x = 0, y = 0) => `<g transform="translate(${x} ${y})${rot ? ` rotate(${rot} 60 60)` : ''}"><path fill="${C[bg]}" d="M0 0h120v120H0z"/><g fill="${C[fg] || 'none'}">${shapes[shape]}</g></g>`;
export const tile = (t, attrs = '') => `<svg ${attrs} viewBox="0 0 120 120" aria-hidden="true">${cell(t)}</svg>`;
export const quad = (ts, cls = 'quad') => `<svg class="${cls}" viewBox="0 0 240 240" aria-hidden="true">${ts.map((t, i) => cell(t, i % 2 * 120, (i >> 1) * 120)).join('')}</svg>`;

// The same 2 x 2 arrangement as four separate tiles that keep turning, one after another
export const liveQuad = (ts, k = 0) => `<span class="quad quad--live" aria-hidden="true">${ts.map((t, i) => tile(t, live([0, 1, 3, 2][i] + k))).join('')}</span>`;
// A tile turns a quarter every 4 seconds. The number is how many seconds it waits before it joins in
export const live = (wait, back) => `class="live turn${back ? ' turn--back' : ''}" style="--l:${wait.toFixed(2)}s"`;

// One fixed 2 x 2 arrangement per category, used wherever the category appears
export const marks = {
  'it-digital': [['quarter', 'red', 'coral', 0], ['ring', 'ink', 'white', 90], ['ring', 'ink', 'white', 270], ['quarter', 'red', 'coral', 180]],
  'leadership-soft-skills': [['lens', 'coral', 'ink', 0], ['lens', 'red', 'white', 90], ['lens', 'red', 'white', 90], ['lens', 'coral', 'ink', 0]],
  'quality-management': [['quarter', 'line', 'red', 180], ['quarter', 'ink', 'white', 270], ['quarter', 'ink', 'white', 90], ['quarter', 'line', 'red', 0]],
  'team-building-events': [['half', 'deep', 'coral', 180], ['half', 'red', 'white', 0], ['half', 'red', 'white', 180], ['half', 'deep', 'coral', 0]],
  'industry-community': [['halves', 'line', 'ink', 0], ['disc', 'red', 'white', 0], ['disc', 'coral', 'ink', 0], ['halves', 'line', 'deep', 180]],
};

// Home hero, 5 x 5. Four photos of 2 x 2 squares turn around the centre disc, as the circles do in the logo.
// [row, column, tile]. "m" is the position in the 4 x 3 phone version; tiles without it are left out there.
export const heroTiles = [
  { r: 1, c: 1, t: ['quarter', 'mist', 'red', 180] },
  { r: 2, c: 1, t: ['half', 'ink', 'coral', 0], m: [3, 1] },
  { r: 1, c: 4, t: ['lens', 'red', 'coral', 0], m: [1, 3] },
  { r: 1, c: 5, t: ['solid', 'deep'], m: [1, 4] },
  { r: 3, c: 3, t: ['disc', 'ink', 'red', 0], m: [3, 2] },
  { r: 4, c: 5, t: ['halves', 'mist', 'red', 90] },
  { r: 5, c: 5, t: ['ring', 'ink', 'white', 180] },
  { r: 5, c: 1, t: ['solid', 'red'] },
  { r: 5, c: 2, t: ['lens', 'mist', 'ink', 90] },
];
export const heroPhotos = [
  { n: 'a', r: 1, c: 2, m: [1, 1], corner: 'bl', bg: 'coral', alt: 'A trainer helping two participants at a laptop' },
  { n: 'b', r: 2, c: 4, m: [2, 3], corner: 'br', bg: 'mist', alt: 'A trainer walking past participants working at a long table' },
  { n: 'c', r: 4, c: 3, corner: 'tl', bg: 'coral', alt: 'Participants working on laptops during a computer class' },
  { n: 'd', r: 3, c: 1, corner: 'br', bg: 'ink', alt: 'Participants in discussion around a table during a workshop' },
];
// Total 1.2 seconds, starting from the lower left
export const delay = (r, c, size = 1) => (((5 - (r + size - 1)) + (c - 1)) / 8 * .58).toFixed(2);
export const outline = (list) => list.map(([s, x, y, rot = 0]) => `<g transform="translate(${x * 120} ${y * 120}) rotate(${rot} 60 60)"><path d="M0 0h120v120H0z"/>${shapes[s]}</g>`).join('');
