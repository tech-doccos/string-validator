// Renders the Star Harbor example's colored report into docs/report.svg for the README.
//
//   npm run report:svg
//
// Run it whenever the example's output changes (the end-to-end test in
// test/cli.test.js pins that output). No dependencies: it reads the ANSI color
// codes the validator prints with FORCE_COLOR=1 and turns them into SVG text.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const run = spawnSync(process.execPath, ['../../cli.js', 'strings.xml'], {
  cwd: `${root}examples/star-harbor`, // short paths keep the image narrow
  encoding: 'utf8',
  env: { ...process.env, FORCE_COLOR: '1' },
});
const input = `\x1b[36m$\x1b[0m node cli.js strings.xml\n${run.stdout}`;

// Terminal colors (GitHub dark palette) and layout, in pixels.
const COLORS = { 31: '#ff7b72', 32: '#7ee787', 33: '#e3b341', 36: '#79c0ff' };
const FG = '#c9d1d9';
const BG = '#0d1117';
const BAR = '#161b22';
const CHAR_WIDTH = 8.4; // a 14px monospace character is about 0.6em wide
const LINE_HEIGHT = 20;
const PAD = 20;
const TOP = 44;
const FONT_SIZE = 14;

const escapeXml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Each line becomes one <text>, with a <tspan> for every colored part.
let maxColumns = 0;
const rows = input.replace(/\n$/, '').split('\n').map((line) => {
  let style = { bold: false, color: null };
  let columns = 0;
  let spans = '';
  for (const part of line.split(/(\x1b\[[\d;]*m)/)) {
    const code = part.match(/^\x1b\[([\d;]*)m$/);
    if (code) {
      for (const n of code[1].split(';').map(Number)) {
        if (n === 0) style = { bold: false, color: null };
        else if (n === 1) style.bold = true;
        else if (COLORS[n]) style.color = COLORS[n];
      }
      continue;
    }
    if (part === '') continue;
    const attrs = `${style.color ? ` fill="${style.color}"` : ''}${style.bold ? ' font-weight="700"' : ''}`;
    spans += attrs ? `<tspan${attrs}>${escapeXml(part)}</tspan>` : escapeXml(part);
    columns += [...part].length;
  }
  maxColumns = Math.max(maxColumns, columns);
  return spans;
});

const width = Math.ceil(PAD * 2 + maxColumns * CHAR_WIDTH);
const height = TOP + rows.length * LINE_HEIGHT + PAD;
const lines = rows
  .map((row, i) => `<text x="${PAD}" y="${TOP + 14 + i * LINE_HEIGHT}" xml:space="preserve">${row}</text>`)
  .join('\n    ');

fs.writeFileSync(`${root}docs/report.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="String validator report for the Star Harbor example, grouped by language">
  <rect width="${width}" height="${height}" rx="10" fill="${BG}"/>
  <path d="M0 10 a10 10 0 0 1 10 -10 h${width - 20} a10 10 0 0 1 10 10 v20 h-${width} z" fill="${BAR}"/>
  <circle cx="20" cy="15" r="6" fill="#ff5f57"/><circle cx="40" cy="15" r="6" fill="#febc2e"/><circle cx="60" cy="15" r="6" fill="#28c840"/>
  <g font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="${FONT_SIZE}" fill="${FG}">
    ${lines}
  </g>
</svg>
`);
console.log(`Wrote docs/report.svg (${width} x ${height}).`);
