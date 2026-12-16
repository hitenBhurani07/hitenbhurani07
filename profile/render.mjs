import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import sharp from 'sharp';
import * as icons from 'simple-icons';

const config = JSON.parse(await fs.readFile('profile/config.json', 'utf8'));
let gh;
let isSample = false;

try {
  gh = JSON.parse(await fs.readFile('profile/data/github.json', 'utf8'));
} catch {
  isSample = true;
  gh = {
    stats: { commits: 482, prs: 29, issues: 18, stars: 34, repos: 22, followers: 45 },
    languages: [
      { name: 'JavaScript', pct: 38 },
      { name: 'Java', pct: 27 },
      { name: 'Python', pct: 21 },
      { name: 'SQL / HTML', pct: 14 }
    ],
    streak: {
      total: null,
      current: null,
      currentRange: 'Fetch live GitHub data',
      longest: null,
      longestRange: 'Fetch live GitHub data',
      days: Array.from({ length: 364 }, () => ({ level: 0, inLongest: false }))
    }
  };
}

const esc = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

function wrapText(text, maxChars) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length <= maxChars) line = candidate;
    else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

const languageColors = {
  'JavaScript': '#F7DF1E',
  'Java': '#F89820',
  'Python': '#3B82F6',
  'SQL': '#10B981',
  'SQL / HTML': '#10B981',
  'HTML': '#10B981'
};

const stackColors = {
  Java: '#F89820',
  JavaScript: '#F7DF1E',
  PostgreSQL: '#60A5FA',
  'Node.js': '#339933',
  Express: 'mode',
  MongoDB: '#47A248',
  Firebase: '#FFCA28',
  React: '#61DAFB',
  Android: '#3DDC84',
  'AWS EC2': '#FF9900',
  Vercel: 'mode',
  Git: '#F05032'
};

const linkedInPath = 'M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z';

const font = {
  H:['10001','10001','10001','11111','10001','10001','10001'],
  I:['11111','00100','00100','00100','00100','00100','11111'],
  T:['11111','00100','00100','00100','00100','00100','00100'],
  E:['11111','10000','10000','11110','10000','10000','11111'],
  N:['10001','11001','10101','10011','10001','10001','10001'],
  B:['11110','10001','10001','11110','10001','10001','11110'],
  U:['10001','10001','10001','10001','10001','01110'],
  R:['11110','10001','10001','11110','10100','10010','10001'],
  A:['01110','10001','10001','11111','10001','10001','10001'],
  ' ':['00000','00000','00000','00000','00000','00000','00000']
};

async function avatarGrid() {
  const gridSize = 48;
  const { data } = await sharp('profile/avatar.jpg')
    .trim()
    .resize(gridSize, gridSize, { fit: 'contain', background: { r: 255, g: 255, b: 255 } })
    .grayscale()
    .linear(1.4, -40)
    .sharpen({ sigma: 1.25 })
    .normalize()
    .raw()
    .toBuffer({ resolveWithObject: true });

  return Array.from({ length: gridSize }, (_, y) => Array.from({ length: gridSize }, (_, x) => {
    const value = data[y * gridSize + x];
    return value > 235 ? 0 : value > 190 ? 1 : value > 150 ? 2 : value > 100 ? 3 : 4;
  }));
}

function icon(slug) {
  if (!slug) return null;
  const key = 'si' + slug.charAt(0).toUpperCase() + slug.slice(1).replace(/[- ]/g, '');
  return icons[key]?.path || 'M8.7 15.9L4.8 12l3.9-3.9L7.3 6.7 2 12l5.3 5.3 1.4-1.4zm6.6 0l3.9-3.9-3.9-3.9 1.4-1.4L22 12l-5.3 5.3-1.4-1.4z';
}

function wrapper(width, height, palette, styles, body) {
  const badge = isSample
    ? `<text x="${width - 18}" y="22" text-anchor="end" class="mono" font-size="10" fill="${palette.muted}" opacity=".75">SAMPLE DATA</text>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none">
<style>
.mono{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace}.sans{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif}
@media (prefers-reduced-motion:reduce){*{animation:none!important;opacity:1!important;transform:none!important}}
${styles}
</style>
<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="14" fill="${palette.bg}" stroke="${palette.border}" stroke-width="1.5"/>
${badge}${body}
</svg>`;
}

const avatar = await avatarGrid();

function header(mode) {
  const p = config.theme[mode];
  const gridSize = avatar.length;
  const step = 360 / gridSize;
  const cellSize = step * 0.82;
  let portrait = '';
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      portrait += `<rect x="${36 + x * step}" y="${30 + y * step}" width="${cellSize}" height="${cellSize}" rx="1.5" fill="${p.squares[avatar[y][x]]}" class="portraitPixel" style="animation-delay:${((x + y) * .012).toFixed(2)}s"/>`;
    }
  }

  const word = config.headerName.toUpperCase().slice(0, 8);
  let name = '';
  const mask = Array.from({ length: 13 }, () => Array(34).fill(false));
  const start = Math.max(1, Math.floor((34 - (word.length * 6 - 1)) / 2));
  [...word].forEach((letter, col) => {
    const glyph = font[letter] || font[' '];
    for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (glyph[y][x] === '1') mask[y + 3][start + col * 6 + x] = true;
  });
  for (let y = 0; y < 13; y++) for (let x = 0; x < 34; x++) {
    const rx = 435 + x * 23.5;
    const ry = 42 + y * 20;
    const fill = p.squares[((x * 7 + y * 13) % 3) + 1];
    name += `<rect x="${rx}" y="${ry}" width="19" height="16" rx="3.5" fill="${mask[y][x] ? fill : p.squares[0]}" opacity="${mask[y][x] ? 1 : .75}"/>`;
    if (mask[y][x]) name += `<rect x="${rx}" y="${ry}" width="19" height="16" rx="3.5" fill="${mode === 'dark' ? '#39D353' : '#216E39'}" class="nameLit" style="animation-delay:${(x * .045).toFixed(2)}s"/>`;
  }
  const styles = `@keyframes pixelReveal{0%,8%{opacity:.15}18%,92%{opacity:1}100%{opacity:.15}}@keyframes nameReveal{0%,12%{opacity:0}18%,92%{opacity:1}100%{opacity:0}}.portraitPixel{animation:pixelReveal 12s infinite}.nameLit{animation:nameReveal 12s infinite}`;
  const body = `${portrait}${name}<text x="435" y="342" class="mono" font-size="21" font-weight="700" fill="${p.text}">${esc(config.role)}</text><text x="435" y="376" class="mono" font-size="15" fill="${p.muted}">${esc(config.location)}  •  github.com/${esc(config.username)}  •  4th-Year CS Undergrad</text>`;
  return wrapper(1280, 420, p, styles, body);
}

function about(mode) {
  const p = config.theme[mode];
  let commits = '';
  config.about.forEach((item, i) => {
    const hash = crypto.createHash('sha1').update(item.message).digest('hex').slice(0, 7);
    const y = 78 + i * 46;
    commits += `<g class="commit" style="animation-delay:${(i * .35).toFixed(2)}s"><rect x="44" y="${y - 11}" width="14" height="14" rx="3" fill="${i === 0 ? p.emerald : p.squares[3]}"/><text x="74" y="${y}" class="mono" font-size="15" font-weight="700" fill="${p.cyan}">${hash}</text><text x="152" y="${y}" class="mono" font-size="15" fill="${p.text}">${esc(item.message)}</text><text x="1236" y="${y}" text-anchor="end" class="mono" font-size="13" fill="${i === 0 ? p.emerald : p.muted}">(${esc(item.date)})</text></g>`;
  });
  const styles = `@keyframes commitReveal{0%,6%{opacity:0;transform:translateX(-8px)}18%,92%{opacity:1;transform:none}100%{opacity:0}}.commit{animation:commitReveal 12s infinite}`;
  return wrapper(1280, 265, p, styles, `<text x="36" y="38" class="mono" font-size="14" font-weight="700" fill="${p.muted}">$ git log --graph --oneline -n 4</text><line x1="51" y1="74" x2="51" y2="218" stroke="${p.border}" stroke-width="2" stroke-dasharray="4 4"/>${commits}`);
}

function stack(mode) {
  const p = config.theme[mode];
  let tiles = '';
  config.stack.forEach((tool, i) => {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const x = 36 + col * 203;
    const y = 62 + row * 88;
    let brandColor = stackColors[tool.name];
    if (brandColor === 'mode') brandColor = tool.name === 'Express'
      ? (mode === 'dark' ? '#E5E7EB' : '#111827')
      : (mode === 'dark' ? '#FFFFFF' : '#000000');
    tiles += `<g class="tile" style="animation-delay:${(i * .14).toFixed(2)}s"><rect x="${x}" y="${y}" width="192" height="74" rx="10" fill="${p.tile}" stroke="${p.border}"/><rect x="${x + 12}" y="${y + 15}" width="44" height="44" rx="8" fill="${p.squares[0]}"/><svg x="${x + 22}" y="${y + 25}" width="24" height="24" viewBox="0 0 24 24"><path d="${icon(tool.icon)}" fill="${brandColor}"/></svg><text x="${x + 68}" y="${y + 42}" class="mono" font-size="15" font-weight="700" fill="${p.text}">${esc(tool.name)}</text></g>`;
  });
  const styles = `@keyframes tileFlip{0%,6%{opacity:0;transform:scale(.92)}18%,92%{opacity:1;transform:scale(1)}100%{opacity:0}}.tile{animation:tileFlip 12s infinite;transform-origin:center}`;
  return wrapper(1280, 250, p, styles, `<text x="36" y="38" class="mono" font-size="14" font-weight="700" fill="${p.muted}">TECHNICAL ARSENAL</text>${tiles}`);
}

function stats(mode) {
  const p = config.theme[mode];
  const entries = [
    ['COMMITS', gh.stats.commits, mode === 'dark' ? '#39D353' : '#1A7F37'],
    ['PRS', gh.stats.prs, mode === 'dark' ? '#38BDF8' : '#0969DA'],
    ['ISSUES', gh.stats.issues, mode === 'dark' ? '#F59E0B' : '#BF8700'],
    ['STARS', gh.stats.stars, mode === 'dark' ? '#EAB308' : '#9A6700'],
    ['REPOS', gh.stats.repos, mode === 'dark' ? '#A78BFA' : '#8250DF']
  ];
  let towers = '';
  entries.forEach(([label, value, accent], i) => {
    const x = 52 + i * 112;
    const blocks = Math.max(1, Math.min(10, Math.round(Math.log10(value + 1) * 3.5)));
    for (let block = 0; block < 10; block++) {
      const active = block < blocks;
      const y = 224 - block * 16;
      const color = active ? accent : p.squares[0];
      towers += `<rect x="${x}" y="${y}" width="72" height="12" rx="3" fill="${color}" class="${active ? 'block' : ''}" style="animation-delay:${(i * .2 + block * .08).toFixed(2)}s"/>`;
    }
    towers += `<text x="${x + 36}" y="${224 - blocks * 16 - 6}" text-anchor="middle" class="mono" font-size="15" font-weight="700" fill="${p.text}">${value}</text>`;
    towers += `<text x="${x + 36}" y="264" text-anchor="middle" class="mono" font-size="12" font-weight="700" fill="${p.muted}">${label}</text>`;
  });
  const styles = `@keyframes drop{0%,6%{opacity:0;transform:translateY(-10px)}18%,92%{opacity:1;transform:none}100%{opacity:0}}.block{animation:drop 12s infinite}`;
  return wrapper(630, 295, p, styles, `<text x="32" y="36" class="mono" font-size="14" font-weight="700" fill="${p.muted}">GITHUB TELEMETRY (LOG SCALE)</text>${towers}`);
}

function languages(mode) {
  const p = config.theme[mode];
  const cells = [];
  gh.languages.forEach((language) => {
    const count = Math.max(1, Math.round(language.pct));
    const color = languageColors[language.name] || language.color || p.violet;
    for (let i = 0; i < count && cells.length < 100; i++) cells.push(color);
  });
  while (cells.length < 100) cells.push(p.squares[0]);
  let grid = '';
  for (let i = 0; i < 100; i++) {
    const x = 36 + (i % 10) * 22;
    const y = 58 + Math.floor(i / 10) * 21;
    grid += `<rect x="${x}" y="${y}" width="18" height="17" rx="3.5" fill="${cells[i]}" class="languageSquare" style="animation-delay:${(i * .025).toFixed(2)}s"/>`;
  }
  let legend = '';
  gh.languages.slice(0, 4).forEach((language, index) => {
    const y = 84 + index * 44;
    const color = languageColors[language.name] || language.color || p.violet;
    legend += `<rect x="292" y="${y - 13}" width="16" height="16" rx="4" fill="${color}"/><text x="318" y="${y}" class="mono" font-size="15" font-weight="700" fill="${p.text}">${esc(language.name)}</text><text x="594" y="${y}" text-anchor="end" class="mono" font-size="15" fill="${p.muted}">${Math.round(language.pct)}%</text>`;
  });
  const styles = `@keyframes fillSquare{0%,5%{opacity:.15}18%,92%{opacity:1}100%{opacity:.15}}.languageSquare{animation:fillSquare 12s infinite}`;
  return wrapper(630, 295, p, styles, `<text x="36" y="36" class="mono" font-size="14" font-weight="700" fill="${p.muted}">CODE DISTRIBUTION (1 SQUARE = 1%)</text>${grid}${legend}`);
}

function streak(mode) {
  const p = config.theme[mode];
  let calendar = '';
  gh.streak.days.forEach((day, index) => {
    const col = Math.floor(index / 7);
    const row = index % 7;
    const x = 36 + col * 16.5;
    const y = 66 + row * 19;
    const base = p.squares[day.level || 0];
    calendar += `<rect x="${x}" y="${y}" width="13.5" height="15" rx="3" fill="${base}"/>`;
    if (day.inLongest) calendar += `<rect x="${x}" y="${y}" width="13.5" height="15" rx="3" fill="${p.emerald}" class="streakGlow" style="animation-delay:${(col * .05).toFixed(2)}s"/>`;
  });
  const styles = `@keyframes glowStreak{0%,15%{opacity:0}18%,92%{opacity:1}100%{opacity:0}}.streakGlow{animation:glowStreak 12s infinite}`;
  const total = Number.isFinite(gh.streak.total) ? gh.streak.total : '—';
  const current = Number.isFinite(gh.streak.current) ? `${gh.streak.current} DAYS` : '—';
  const longest = Number.isFinite(gh.streak.longest) ? `${gh.streak.longest} DAYS` : '—';
  const status = isSample ? 'RUN FETCH WITH GITHUB_TOKEN FOR VERIFIED STREAKS' : esc(gh.streak.longestRange || '');
  const body = `<text x="36" y="38" class="mono" font-size="14" font-weight="700" fill="${p.muted}">CONTRIBUTION CADENCE &amp; VERIFIED STREAKS</text>${calendar}<line x1="908" y1="54" x2="908" y2="226" stroke="${p.border}"/><text x="930" y="76" class="mono" font-size="11" fill="${p.muted}">TOTAL CONTRIBUTIONS</text><text x="930" y="99" class="mono" font-size="22" font-weight="700" fill="${p.text}">${total}</text><text x="930" y="128" class="mono" font-size="11" fill="${p.muted}">CURRENT STREAK</text><text x="930" y="151" class="mono" font-size="20" font-weight="700" fill="${p.emerald}">${current}</text><text x="930" y="180" class="mono" font-size="11" fill="${p.muted}">LONGEST STREAK</text><text x="930" y="203" class="mono" font-size="20" font-weight="700" fill="${p.emerald}">${longest}</text><text x="930" y="223" class="mono" font-size="9" fill="${p.muted}">${status}</text>`;
  return wrapper(1280, 250, p, styles, body);
}

function project(project, mode) {
  const p = config.theme[mode];
  const tags = project.tags.map((tag, i) => {
    const x = 32 + i * 116;
    return `<rect x="${x}" y="122" width="106" height="26" rx="6" fill="${p.tile}"/><text x="${x + 53}" y="139" text-anchor="middle" class="mono" font-size="12" font-weight="700" fill="${p.violet}">${esc(tag)}</text>`;
  }).join('');
  const descriptionLines = wrapText(project.description, 62).slice(0, 2);
  const languageColor = languageColors[project.language] || p.cyan;
  const description = descriptionLines.map((line, i) => `<text x="32" y="${76 + i * 22}" class="sans" font-size="15" fill="${p.muted}">${esc(line)}</text>`).join('');
  return wrapper(630, 175, p, '', `<rect x="32" y="28" width="14" height="14" rx="3.5" fill="${p.emerald}"/><text x="56" y="40" class="mono" font-size="17" font-weight="700" fill="${p.text}">${esc(project.name)}</text><text x="598" y="40" text-anchor="end" class="mono" font-size="13" fill="${p.muted}"><tspan fill="${languageColor}">●</tspan> ${esc(project.language)}</text>${description}${tags}`);
}

function link(link, mode) {
  const p = config.theme[mode];
  let path = icon(link.icon);
  let brandColor = p.text;
  if (link.icon === 'linkedin') {
    path = linkedInPath;
    brandColor = '#0A66C2';
  } else if (link.icon === 'gmail') {
    brandColor = '#EA4335';
  } else if (link.icon === 'github') {
    brandColor = mode === 'dark' ? '#F0F6FC' : '#1F2328';
  }
  return wrapper(410, 82, p, '', `<rect x="22" y="19" width="44" height="44" rx="10" fill="${p.tile}"/><svg x="32" y="29" width="24" height="24" viewBox="0 0 24 24"><path d="${path}" fill="${brandColor}"/></svg><text x="82" y="38" class="mono" font-size="16" font-weight="700" fill="${p.text}">${esc(link.label)}</text><text x="82" y="59" class="mono" font-size="13" fill="${p.muted}">${esc(link.handle)}</text>`);
}

function footer(mode) {
  const p = config.theme[mode];
  let bars = '';
  for (let i = 0; i < 24; i++) {
    const x = 350 + i * 24;
    bars += `<rect x="${x}" y="38" width="18" height="20" rx="4" fill="${p.squares[0]}"/><rect x="${x}" y="38" width="18" height="20" rx="4" fill="${p.emerald}" class="bar" style="animation-delay:${(i * .12).toFixed(2)}s"/>`;
  }
  const styles = `@keyframes loadBar{0%,8%{opacity:0}18%,92%{opacity:1}100%{opacity:0}}.bar{animation:loadBar 12s infinite}`;
  return wrapper(1280, 96, p, styles, `<text x="36" y="53" class="mono" font-size="16" font-weight="700" fill="${p.text}">$ git push origin main</text>${bars}<text x="1244" y="53" text-anchor="end" class="mono" font-size="15" font-weight="700" fill="${p.emerald}">Everything up-to-date ✓</text>`);
}

await fs.mkdir('profile/cards', { recursive: true });
for (const mode of ['light', 'dark']) {
  await fs.writeFile(`profile/cards/header-${mode}.svg`, header(mode));
  await fs.writeFile(`profile/cards/about-${mode}.svg`, about(mode));
  await fs.writeFile(`profile/cards/stack-${mode}.svg`, stack(mode));
  await fs.writeFile(`profile/cards/stats-${mode}.svg`, stats(mode));
  await fs.writeFile(`profile/cards/languages-${mode}.svg`, languages(mode));
  await fs.writeFile(`profile/cards/streak-${mode}.svg`, streak(mode));
  await fs.writeFile(`profile/cards/footer-${mode}.svg`, footer(mode));
  for (let i = 0; i < config.projects.length; i++) {
    await fs.writeFile(`profile/cards/project-${i}-${mode}.svg`, project(config.projects[i], mode));
  }
  for (let i = 0; i < config.links.length; i++) {
    await fs.writeFile(`profile/cards/link-${i}-${mode}.svg`, link(config.links[i], mode));
  }
}

const picture = (name, alt, width = '100%') => `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg" />
  <img alt="${esc(alt)}" src="profile/cards/${name}-dark.svg" width="${width}" />
</picture>`;

const readme = `<div align="center">

${picture('header', 'Hiten Bhurani - Backend and Applied AI Engineer')}

${picture('about', 'Git log engineering timeline')}

${picture('stack', 'Technical arsenal')}

<p>
  ${picture('stats', 'GitHub telemetry', '49%')}
  ${picture('languages', 'Language distribution', '49%')}
</p>

${picture('streak', 'Contribution cadence and longest streak')}

### Selected Builds

<p>
  <a href="${config.projects[0].url}">${picture('project-0', config.projects[0].name, '49%')}</a>
  <a href="${config.projects[1].url}">${picture('project-1', config.projects[1].name, '49%')}</a>
</p>
<p>
  <a href="${config.projects[2].url}">${picture('project-2', config.projects[2].name, '49%')}</a>
  <a href="${config.projects[3].url}">${picture('project-3', config.projects[3].name, '49%')}</a>
</p>

<p>
  <a href="${config.links[0].url}">${picture('link-0', 'GitHub', '32%')}</a>
  <a href="${config.links[1].url}">${picture('link-1', 'LinkedIn', '32%')}</a>
  <a href="${config.links[2].url}">${picture('link-2', 'Email', '32%')}</a>
</p>

${picture('footer', 'Git push progress')}

</div>
`;

await fs.writeFile('README.md', readme);
