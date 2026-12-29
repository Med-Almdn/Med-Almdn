// Draws every picture in the README. No dependencies: `node scripts/draw.mjs`
// `node scripts/draw.mjs cards` draws everything except the desk, and works offline.
// `node scripts/draw.mjs desk` draws only the desk, with the latest commits.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const USER = 'Med-Almdn';
// Repositories outside the user's own account whose commits should show too, as 'owner/name'.
const MORE_REPOS = [];

const here = (path) => new URL(path, import.meta.url);
const ICONS = JSON.parse(readFileSync(here('icons.json'), 'utf8')); // mostly from Simple Icons (CC0)
mkdirSync(here('../art/'), { recursive: true });

const C = { card: '#121627', tile: '#1d2442', blue: '#3d5cff', light: '#a9b8ff', white: '#eceef3', soft: '#b4bbcf' };
const SANS = `-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans','PingFang SC','Microsoft YaHei',Helvetica,Arial,sans-serif`;
const MONO = `ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace`;

// ---------------------------------------------------------------- helpers

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const base64 = (path) => readFileSync(here(path)).toString('base64');
// Pictures and the font are stored inside the SVG files, because an SVG shown on GitHub can't load other files.
const picture = (name, x, y, w, h) =>
  `<image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none" href="data:image/${name.split('.')[1].replace('jpg', 'jpeg')};base64,${base64(`pictures/${name}`)}"/>`;
const text = (s, x, y, size, fill = C.white, more = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}"${more}>${esc(s)}</text>`;
const title = (s, x, y, size, fill = '#fff', more = '') => text(s, x, y, size, fill, ` class="t"${more}`);
const lines = (list, x, y, step, size, fill) => list.map((s, i) => text(s, x, y + i * step, size, fill)).join('');
const card = (w, h) => `<rect width="${w}" height="${h}" rx="14" fill="${C.card}"/>`;
const rounded = (w, h, r, body) => `<defs><clipPath id="r"><rect width="${w}" height="${h}" rx="${r}"/></clipPath></defs><g clip-path="url(#r)">${body}</g>`;

function svg(name, w, h, label, body, css = '') {
  const font = body.includes('class="t"') ? `@font-face{font-family:T;src:url(data:font/woff;base64,${base64('fonts/title.woff')})}` : '';
  writeFileSync(
    here(`../art/${name}.svg`),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}">` +
      `<style>${font}text{font-family:${SANS}}.t{font-family:T,${SANS};letter-spacing:-.02em}.m{font-family:${MONO}}${css}` +
      `@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>${body}</svg>\n`,
  );
}

const drawn = (d) => `<g fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></g>`;
const OWN = {
  agents: drawn('M4.5 10a8 8 0 0 1 14.2-3M19.5 14a8 8 0 0 1-14.2 3M19 3v4.3h-4.3M5 21v-4.3h4.3M12 9.4l.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8z'),
  rag: drawn('M13 3H6a1.5 1.5 0 0 0-1.5 1.5v15A1.5 1.5 0 0 0 6 21h4M13 3l5 5v2M13 3v5h5M8 12h4M8 16h2M16 13a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.4M18.4 18.6 21 21.2'),
  vision: drawn('M3 7.5V5a2 2 0 0 1 2-2h2.5M16.5 3H19a2 2 0 0 1 2 2v2.5M21 16.5V19a2 2 0 0 1-2 2h-2.5M7.5 21H5a2 2 0 0 1-2-2v-2.5M5.5 12S8 7.8 12 7.8 18.5 12 18.5 12 16 16.2 12 16.2 5.5 12 5.5 12M12 10.2a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6'),
};
const icon = (name, x, y, size) => `<g transform="translate(${x} ${y}) scale(${size / 24})">${OWN[name] ?? `<path fill="#fff" d="${ICONS[name]}"/>`}</g>`;
const tile = (name, x, y, size) => `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${size * 0.24}" fill="${C.tile}"/>${icon(name, x + size * 0.23, y + size * 0.23, size * 0.54)}`;

// ---------------------------------------------------------------- the desk

async function getJson(url, headers = {}) {
  const r = await fetch(url, { headers: { 'User-Agent': 'profile-desk', ...headers } });
  if (!r.ok) throw new Error(`${r.status} from ${new URL(url).host}${new URL(url).pathname}`);
  return r.json();
}

async function latestCommits(count) {
  const headers = { Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const api = 'https://api.github.com';
  const repos = await getJson(`${api}/users/${USER}/repos?sort=pushed&per_page=30`, headers);
  const names = repos.filter((r) => !r.fork && r.name !== USER).slice(0, 3).map((r) => r.full_name);
  const lists = await Promise.all(
    [...names, ...MORE_REPOS].map((n) => getJson(`${api}/repos/${n}/commits?author=${USER}&per_page=${count}`, headers)),
  );
  const commits = lists
    .flat()
    .sort((a, b) => b.commit.author.date.localeCompare(a.commit.author.date))
    .slice(0, count)
    .map((c) => ({ repo: c.url.split('/')[5], text: c.commit.message.split('\n')[0].replace(/[^\x20-\uffff]/g, '') }));
  if (!commits.length) throw new Error('No commits came back, so the old picture stays.');
  return commits;
}

function desk(commits) {
  const step = 25;
  const row = (c, i) => {
    const s = `${c.repo}: ${c.text}`;
    return `<text class="m" x="494" y="${293 + i * step}" font-size="16" fill="#7fdcf2">${esc(s.length > 33 ? `${s.slice(0, 32).trimEnd()}…` : s)}</text>`;
  };
  // Two copies, one after the other, so the list can scroll round without a jump.
  const log = [...commits, ...commits].map(row).join('');
  const at = (i, part, size) => Math.round((((i + 1) * part) % 1) * size);
  const drops = `<path d="${Array.from({ length: 44 }, (_, i) => `M${28 + at(i, 0.7549, 300)} ${122 + at(i, 0.5698, 252)}l-5 14`).join('')}"/>`;
  // The name in the neon sign, one square per dot.
  const letters = ['11110 10001 10001 11110 10100 10010 10001', '11111 10000 10000 11110 10000 10000 11111', '11110 10001 10001 10001 10001 10001 11110', '01110 10001 10001 11111 10001 10001 10001'];
  const name = letters.map((l, n) => l.split(' ').map((r, y) => [...r].map((on, x) => (on === '1' ? `M${565 + n * 40 + x * 6} ${119 + y * 6}h6v6h-6z` : '')).join('')).join('')).join('');
  // Moving parts: 30 frames, stacked in one tall picture.
  const moving = (file, x, y, w, h) => `<svg x="${x}" y="${y}" width="${w}" height="${h}"><g class="${file}">${picture(`${file}.webp`, 0, 0, w, h * 30)}</g></svg>`;
  svg('desk', 1280, 720,
    'Pixel art of a cosy blue room at night. A monitor on a wooden desk lists the latest commits under a neon sign that says Reda. ' +
      'Rain falls outside the window, books fill the shelves and an orange cat sleeps on the floor.',
    `<defs><clipPath id="r"><rect width="1280" height="720" rx="20"/></clipPath><clipPath id="list"><path d="M480 276h342v126H480z"/></clipPath>` +
      // the four panes, without the plant on the sill
      `<clipPath id="panes"><path d="M28 122h136v118H28zM178 122h138v118H178zM178 252h138v122H178zM28 252h136v122h-48v-88H28z"/></clipPath>` +
      `<filter id="glow" x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="9"/></filter></defs>` +
      `<g clip-path="url(#r)">${picture('room.webp', 0, 0, 1280, 720)}${moving('steam', 832, 172, 104, 252)}${moving('sleep', 992, 476, 216, 188)}` +
      `<g clip-path="url(#panes)"><g class="rain" fill="none" stroke="#b9cdf5" stroke-width="1.6" opacity=".5">${drops}<g transform="translate(0 -252)">${drops}</g></g></g>` +
      `<g class="neon" opacity=".6" filter="url(#glow)"><path fill="#37b6ff" d="${name}"/></g><path fill="#c9f7ff" d="${name}"/>` +
      `<text class="m" x="494" y="265" font-size="16" fill="#e4f3fb">$ git log --oneline<tspan class="cur" fill="#7fdcf2"> ▌</tspan></text>` +
      `<g clip-path="url(#list)"><g class="log">${log}</g></g></g>`,
    `.log{animation:log ${commits.length * 3}s linear infinite}@keyframes log{to{transform:translateY(${-commits.length * step}px)}}` +
      `.steam{transform:translateY(-5040px);animation:steam 4.5s steps(30) infinite}@keyframes steam{0%{transform:none}to{transform:translateY(-7560px)}}` +
      `.sleep{transform:translateY(-3760px);animation:sleep 4.5s steps(30) infinite}@keyframes sleep{0%{transform:none}to{transform:translateY(-5640px)}}` +
      `.rain{animation:fall 1s linear infinite}@keyframes fall{to{transform:translateY(252px)}}` +
      `.neon{animation:neon 4s ease-in-out infinite}@keyframes neon{50%{opacity:1}}` +
      `.cur{animation:cur 1.1s step-end infinite}@keyframes cur{50%{opacity:0}}`);
}

// ---------------------------------------------------------------- the cards

function about() {
  const label = `Hi, I'm Reda, a full-stack developer in Nanjing, China. I build the whole path a request takes: ` +
    `the screen someone touches, the server behind it, and the AI models and agents that work out the answer.`;
  const face = (x, y, size) =>
    `<defs><clipPath id="f"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="14"/></clipPath></defs><g clip-path="url(#f)">${picture('portrait.png', x, y, size, size)}</g>`;
  svg('about', 880, 268, label,
    card(880, 268) + title('Hi, I’m Reda', 40, 82, 46) + text('Full-stack developer in Nanjing, China', 40, 116, 18, C.light) +
      lines(['I build the whole path a request takes: the screen someone touches,', 'the server behind it, and the AI models and agents that work out', 'the answer.'], 40, 164, 30, 19) +
      face(660, 44, 180));
  svg('about-narrow', 440, 322, label,
    card(440, 322) + face(28, 28, 116) + title('Hi, I’m Reda', 166, 78, 38) + lines(['Full-stack developer', 'in Nanjing, China'], 166, 108, 25, 18, C.light) +
      lines(['I build the whole path a request takes:', 'the screen someone touches, the server', 'behind it, and the AI models and agents', 'that work out the answer.'], 28, 194, 32, 21));
}

function project(name, heading, badge, mark, wide, narrow, label) {
  const h = 116 + wide.length * 27;
  svg(name, 880, h, label,
    card(880, h) + `<g transform="translate(40 ${(h - 92) / 2}) scale(.92)">${mark}</g>` + title(heading, 168, 63, 28) +
      text(badge, 840, 60, 15, C.light, ' class="m" text-anchor="end"') + lines(wide, 168, 98, 27, 18));
  const sh = 152 + narrow.length * 31;
  svg(`${name}-narrow`, 440, sh, label,
    card(440, sh) + `<g transform="translate(28 28) scale(.72)">${mark}</g>` + title(heading, 120, 60, 28) + text(badge, 120, 88, 16, C.light, ' class="m"') + lines(narrow, 28, 144, 31, 20));
}

function projects() {
  // overgranted's own logo: the ring is the access, the green part is what is used
  const logo = `<rect width="100" height="100" rx="24" fill="${C.blue}"/><circle cx="50" cy="50" r="29" fill="none" stroke="#fff" stroke-opacity=".64" stroke-width="11"/>` +
    `<path d="M50 21a29 29 0 0 1 29 29" fill="none" stroke="#7dff6a" stroke-width="11" stroke-linecap="round"/><path fill="#fff" d="M45.3 53.75a9.8 9.8 0 1 1 9.4 0l2.85 9.7a2.35 2.35 0 0 1-2.25 3h-10.6a2.35 2.35 0 0 1-2.25-3z"/>`;
  project('overgranted', 'overgranted', 'npx overgranted', logo,
    ['See what Claude Code can do on your computer, what it actually did,', 'and what to lock down. Free and open source.'],
    ['See what Claude Code can do on your', 'computer, what it actually did, and', 'what to lock down.', 'Free and open source.'],
    'overgranted. See what Claude Code can do on your computer, what it actually did, and what to lock down. Free and open source. To try it, run npx overgranted.');
  const gate = `<rect width="100" height="100" rx="24" fill="#22358f"/><g fill="none" stroke="${C.light}" stroke-width="5" stroke-linecap="round"><path d="M16 50h22M50 50C62 50 58 26 74 26M50 50h24M50 50c12 0 8 24 24 24"/></g>` +
    `<circle cx="46" cy="50" r="13" fill="#fff"/><circle cx="46" cy="50" r="5" fill="${C.blue}"/><g fill="#fff"><circle cx="78" cy="26" r="7"/><circle cx="78" cy="50" r="7"/><circle cx="78" cy="74" r="7"/></g>`;
  project('gateway', 'LLM gateway', 'in progress', gate,
    ['One server in front of many AI models. It picks a model for each request,', 'moves to another when one stops responding, and keeps costs under a limit.'],
    ['One server in front of many AI models.', 'It picks a model for each request,', 'moves to another when one stops', 'responding, and keeps costs under', 'a limit.'],
    'LLM gateway, in progress. One server in front of many AI models. It picks a model for each request, moves to another when one stops responding, and keeps costs under a limit.');
}

function tools() {
  const groups = [
    ['Frontend', [['react', 'React'], ['next', 'Next.js'], ['typescript', 'TypeScript'], ['tailwind', 'Tailwind CSS']]],
    ['Backend', [['node', 'Node.js'], ['python', 'Python'], ['spring', 'Spring Boot'], ['docker', 'Docker']]],
    ['AI', [['agents', 'AI agents'], ['rag', 'RAG'], ['mcp', 'MCP servers'], ['vision', 'Computer vision']]],
  ];
  const label = `${groups.map(([n, l]) => `${n}: ${l.map(([, s]) => s).join(', ')}.`).join(' ')} These are the ones I reach for first. ` +
    `I've also worked with Java, Kotlin, C++, PHP, Django, Firebase, MongoDB and PyTorch, and I learn what a project needs.`;
  svg('tools', 880, 442, label,
    card(880, 442) + groups.map(([n, l], i) => title(n, 40 + i * 280, 66, 25) + l.map(([k, s], j) => tile(k, 40 + i * 280, 90 + j * 58, 46) + text(s, 100 + i * 280, 119 + j * 58, 18)).join('')).join('') +
      `<path fill="${C.tile}" d="M0 342h880v86a14 14 0 0 1-14 14H14a14 14 0 0 1-14-14z"/>` + title('And whatever the project needs', 40, 382, 21) +
      text('I’ve also worked with Java, Kotlin, C++, PHP, Django, Firebase, MongoDB and PyTorch, and I learn new tools fast.', 40, 411, 15, C.soft));
  svg('tools-narrow', 440, 792, label,
    card(440, 792) + groups.map(([n, l], i) => title(n, 28, 58 + i * 208, 26) + l.map(([k, s], j) => tile(k, 28 + (j % 2) * 196, 80 + i * 208 + Math.floor(j / 2) * 62, 46) + text(s, 86 + (j % 2) * 196, 109 + i * 208 + Math.floor(j / 2) * 62, 18)).join('')).join('') +
      `<path fill="${C.tile}" d="M0 636h440v142a14 14 0 0 1-14 14H14a14 14 0 0 1-14-14z"/>` + title('And whatever the project needs', 28, 680, 24) +
      lines(['I’ve also worked with Java, Kotlin, C++,', 'PHP, Django, Firebase, MongoDB and', 'PyTorch, and I learn new tools fast.'], 28, 712, 27, 18, C.soft));
}

// A video game box with stepped corners.
const pixelBox = (x, y, w, h, s, fill, line) => {
  const shape = (o) => {
    const [l, u, a, b] = [x + o, y + o, x + w - o, y + h - o];
    return `M${l + 2 * s} ${u}H${a - 2 * s}v${s}h${s}v${s}h${s}V${b - 2 * s}h${-s}v${s}h${-s}v${s}H${l + 2 * s}v${-s}h${-s}v${-s}h${-s}V${u + 2 * s}h${s}v${-s}h${s}z`;
  };
  return `<path fill="#060a1f" d="${shape(-s)}"/><path fill="${line}" d="${shape(0)}"/><path fill="${fill}" d="${shape(s)}"/>`;
};

function contact() {
  const words = ['Reda is busy coding.', 'Want me to pass on a message?'];
  const label = `An orange cat waves from a desk at night. Reda's cat says: ${words.join(' ')}`;
  // The cat picture is 640 by 246. Its 30 moving frames are stacked in cat-moves.webp and play forwards, then backwards.
  const drops = Array.from({ length: 34 }, (_, i) => `M${78 + Math.round((((i + 1) * 0.7549) % 1) * 490)} ${Math.round((((i + 1) * 0.5698) % 1) * 150)}l-3 10`).join('');
  const cat =
    `<defs><clipPath id="glass"><path d="M78 0h163v146H78zM251 0h138v146H251zM400 0h162v146H400z"/></clipPath></defs>${picture('cat.webp', 0, 0, 640, 246)}` +
    `<g clip-path="url(#glass)"><g class="rain" fill="none" stroke="#a9c0f5" opacity=".4"><path d="${drops}"/><path transform="translate(0 -150)" d="${drops}"/></g></g>` +
    `<svg x="24" y="26" width="238" height="200"><g class="cat">${picture('cat-moves.webp', 0, 0, 238, 6000)}</g></svg>`;
  const css =
    `.cat{animation:cat 3s steps(30) infinite alternate}@keyframes cat{to{transform:translateY(-6000px)}}` +
    `.rain{animation:fall .9s linear infinite}@keyframes fall{to{transform:translateY(150px)}}` +
    `.next{animation:next 1s step-end infinite}@keyframes next{50%{opacity:0}}`;
  // Each line is uncovered one letter at a time. Without motion the covers stay out of the way.
  const speech = (x, y, step, size) => {
    const letter = size * 0.6;
    const cover = (s, i) => {
      const w = Math.ceil(s.length * letter) + 4;
      return [
        `<text class="m" x="${x}" y="${y + i * step}" font-size="${size}" fill="#fff" textLength="${(s.length * letter).toFixed(1)}">${esc(s)}</text>` +
          `<svg x="${x}" y="${y + i * step - size}" width="${w}" height="${size * 1.4}"><rect class="c${i}" width="${w}" height="${size * 1.4}" fill="#0b1030" transform="translate(${w} 0)"/></svg>`,
        `.c${i}{animation:c${i} 12s infinite}@keyframes c${i}{0%,${i ? 16 : 3}%{transform:none;animation-timing-function:steps(${s.length})}${i ? 36 : 14}%,100%{transform:translateX(${w}px)}}`,
      ];
    };
    const both = words.map(cover);
    return [both.map((b) => b[0]).join(''), both.map((b) => b[1]).join('')];
  };
  const [wide, wideCss] = speech(396, 256, 38, 25);
  svg('contact', 880, 338, label,
    rounded(880, 338, 14, `<svg width="880" height="338.25" viewBox="0 0 640 246">${cat}</svg>${pixelBox(354, 186, 518, 142, 5, '#0b1030', C.white)}` +
      pixelBox(380, 166, 176, 46, 4, C.blue, C.light) + title('Reda’s cat', 468, 197, 22, '#fff', ' text-anchor="middle"') + wide +
      `<path class="next" fill="${C.light}" d="M830 300h20v4h-4v4h-4v4h-4v-4h-4v-4h-4z"/>`), css + wideCss);
  const [narrow, narrowCss] = speech(38, 422, 36, 21);
  svg('contact-narrow', 440, 508, label,
    rounded(440, 508, 14, `<path fill="${C.card}" d="M0 0h440v508H0z"/><svg width="440" height="382" viewBox="0 8 258 224">${cat}</svg>` +
      pixelBox(12, 348, 416, 148, 5, '#0b1030', C.white) + pixelBox(32, 328, 176, 46, 4, C.blue, C.light) + title('Reda’s cat', 120, 359, 22, '#fff', ' text-anchor="middle"') + narrow +
      `<path class="next" fill="${C.light}" d="M390 468h20v4h-4v4h-4v4h-4v-4h-4v-4h-4z"/>`), css + narrowCss);
  for (const [k, s] of [['linkedin', 'LinkedIn'], ['x', 'X'], ['npm', 'npm'], ['leetcode', 'LeetCode']])
    svg(`link-${k}`, 162, 56, s, pixelBox(3, 3, 156, 50, 3, k === 'linkedin' ? C.blue : '#0b1030', C.white) + icon(k, 20, 17, 22) + text(s, 54, 34.5, 18, '#fff', ' font-weight="600"'));
}

const only = process.argv[2];
if (only !== 'desk') {
  about();
  projects();
  tools();
  contact();
}
if (only !== 'cards') {
  const commits = await latestCommits(8);
  desk(commits);
  console.log(`desk: ${commits.length} commits`);
}
