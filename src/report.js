// Turns findings into readable text and decides the exit code.
// This is the only part (apart from cli.js) that deals with output,
// and it never reads `process`: cli.js decides about color and passes it in.
//
// Layout, per checked file:
//
//   strings.xml  (1 error)                      <- file group: structure, keys, missing source text
//   ERROR   strings.xml:8 [ui.bet]  ...
//
//   strings.xml  en  (no problems)              <- one group per language, source first
//   strings.xml  de  (2 errors)
//   ERROR   strings.xml:31 de [ui.buy_bonus]  ...
//
// then the notes and a one-line summary. Finding lines always start with
// ERROR or WARNING and nothing else does, so scripts can filter on that.

const CODES = { bold: 1, red: 31, green: 32, yellow: 33, cyan: 36 };

// results: [{ file, languages, findings }]
//   languages: the language groups to show, in order, or null when the
//   language checks didn't run (a malformed file or a bad root element).
export function formatReport(results, notes = [], { color = false } = {}) {
  const paint = painter(color);
  const blocks = [];

  for (const { file, languages, findings } of results) {
    const groups = new Map([[null, []]]); // null = the file group
    for (const lang of languages ?? []) groups.set(lang, []);
    for (const f of findings) {
      (groups.has(f.lang) ? groups.get(f.lang) : groups.get(null)).push(f);
    }

    for (const [lang, groupFindings] of groups) {
      if (lang === null && groupFindings.length === 0) continue; // file group only when needed
      const sorted = [...groupFindings].sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
      const title = lang === null ? file : `${file}  ${lang}`;
      const lines = [`${paint(title, 'bold')}  ${counts(sorted, paint)}`];
      for (const f of sorted) lines.push(findingLine(f, paint));
      blocks.push(lines.join('\n'));
    }
  }

  const all = results.flatMap((result) => result.findings);
  const errors = all.filter((f) => f.severity === 'error').length;
  const warnings = all.filter((f) => f.severity === 'warning').length;

  // Headers without findings stay on consecutive lines; a blank line
  // separates everything else, so groups with findings stand out.
  let body = '';
  for (const [i, block] of blocks.entries()) {
    if (i > 0) body += block.includes('\n') || blocks[i - 1].includes('\n') ? '\n\n' : '\n';
    body += block;
  }

  const tail = [];
  if (notes.length > 0) tail.push(notes.map((note) => `${paint('NOTE', 'cyan')}    ${note}`).join('\n'));
  const summary = `${errors} ${plural(errors, 'error')}, ${warnings} ${plural(warnings, 'warning')}.`;
  const summaryColor = errors > 0 ? 'red' : warnings > 0 ? 'yellow' : 'green';
  tail.push(paint(summary, 'bold', summaryColor));

  return [body, ...tail].filter(Boolean).join('\n\n');
}

// "ERROR   examples/star-harbor/strings.xml:31 de [ui.buy_bonus]  The text is ..."
export function findingLine(f, paint = painter(false)) {
  const label = f.severity === 'error'
    ? paint('ERROR  ', 'bold', 'red')
    : paint('WARNING', 'yellow');
  const location = f.line ? `${f.file}:${f.line}` : f.file;
  const lang = f.lang ? ` ${f.lang}` : '';
  const key = f.key ? ` [${f.key}]` : '';
  return `${label} ${location}${lang}${key}  ${f.message}`;
}

function counts(findings, paint) {
  const errors = findings.filter((f) => f.severity === 'error').length;
  const warnings = findings.filter((f) => f.severity === 'warning').length;
  if (errors === 0 && warnings === 0) return paint('(no problems)', 'green');
  const parts = [];
  if (errors > 0) parts.push(`${errors} ${plural(errors, 'error')}`);
  if (warnings > 0) parts.push(`${warnings} ${plural(warnings, 'warning')}`);
  return `(${parts.join(', ')})`;
}

// Wraps text in ANSI color codes when color is on; returns it unchanged otherwise.
function painter(color) {
  return (text, ...styles) => {
    if (!color) return text;
    const codes = styles.map((style) => CODES[style]).join(';');
    return `\x1b[${codes}m${text}\x1b[0m`;
  };
}

// FORCE_COLOR wins, then NO_COLOR, then "is the output a terminal?".
export function shouldUseColor(env, isTTY) {
  if (env.FORCE_COLOR !== undefined && env.FORCE_COLOR !== '' && env.FORCE_COLOR !== '0') return true;
  if (env.NO_COLOR !== undefined && env.NO_COLOR !== '') return false;
  return Boolean(isTTY);
}

// 1 tells a build or CI step to stop. Warnings alone don't stop it.
export function exitCode(findings) {
  return findings.some((f) => f.severity === 'error') ? 1 : 0;
}

function plural(count, word) {
  return count === 1 ? word : `${word}s`;
}
