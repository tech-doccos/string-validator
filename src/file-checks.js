// Checks on the file's structure: the root, keys, maxLength values and
// language codes. They don't compare languages; language-checks.js does that.
//
// Input: a loaded document from load.js (only when wellFormed is true).
// Each check returns a list of findings and never prints anything.

import { finding } from './load.js';

// The root must be <strings source="..."> with a configured source language.
// Returns { findings, ok }. When ok is false, the language checks can't run.
export function checkRoot(doc, config, file) {
  const { name, attrs, line } = doc.root;
  if (name !== 'strings') {
    return { ok: false, findings: [finding('error', file, line, null, null,
      `The root element must be <strings>, but it is <${name}>.`)] };
  }
  if (!attrs.source) {
    return { ok: false, findings: [finding('error', file, line, null, null,
      'The source language is not declared. Add source="..." to <strings>.')] };
  }
  if (!config.languages.includes(attrs.source)) {
    return { ok: false, findings: [finding('error', file, line, null, null,
      `The source language "${attrs.source}" is not configured. Configured languages: ${config.languages.join(', ')}.`)] };
  }
  return { ok: true, findings: [] };
}

export function checkKeys(doc, config, file) {
  const pattern = new RegExp(config.keyPattern);
  const findings = [];
  const linesByKey = new Map(); // "ui.bet" -> [8, 40]

  for (const string of doc.strings) {
    if (string.key === null) {
      findings.push(finding('error', file, string.line, null, null, 'The string has no key attribute.'));
      continue;
    }
    if (!pattern.test(string.key)) {
      findings.push(finding('error', file, string.line, null, string.key,
        `The key "${string.key}" doesn't match the allowed pattern. Use lowercase words joined by dots, such as ui.spin.`));
    }
    if (!linesByKey.has(string.key)) linesByKey.set(string.key, []);
    linesByKey.get(string.key).push(string.line);
  }

  for (const [key, lines] of linesByKey) {
    if (lines.length > 1) {
      findings.push(finding('error', file, lines[0], null, key,
        `The key "${key}" is used more than once, on lines ${lines.join(', ')}.`));
    }
  }
  return findings;
}

// "12" -> 12. Anything that isn't a whole number above zero -> null.
// The language checks use this too, so they skip a broken limit.
export function maxLengthOf(string) {
  if (string.maxLength === null) return null;
  return /^[1-9]\d*$/.test(string.maxLength.trim()) ? Number(string.maxLength) : null;
}

export function checkMaxLength(doc, file) {
  return doc.strings
    .filter((string) => string.maxLength !== null && maxLengthOf(string) === null)
    .map((string) => finding('error', file, string.line, null, string.key,
      `maxLength must be a whole number greater than zero, but it is "${string.maxLength}".`));
}

export function checkLanguageCodes(doc, config, file) {
  const findings = [];
  for (const string of doc.strings) {
    const linesByLang = new Map();
    for (const text of string.texts) {
      if (text.lang === null) {
        findings.push(finding('error', file, text.line, null, string.key, 'The text has no lang attribute.'));
        continue;
      }
      if (!config.languages.includes(text.lang)) {
        findings.push(finding('warning', file, text.line, text.lang, string.key,
          `"${text.lang}" is not a configured language, so this text isn't checked.`));
        continue;
      }
      if (!linesByLang.has(text.lang)) linesByLang.set(text.lang, []);
      linesByLang.get(text.lang).push(text.line);
    }
    for (const [lang, lines] of linesByLang) {
      if (lines.length > 1) {
        findings.push(finding('error', file, lines[0], lang, string.key,
          `The language "${lang}" appears more than once in this string, on lines ${lines.join(', ')}.`));
      }
    }
  }
  return findings;
}

// Runs every structure check. Returns { findings, rootOk }.
export function runFileChecks(doc, config, file) {
  const root = checkRoot(doc, config, file);
  return {
    rootOk: root.ok,
    findings: [
      ...root.findings,
      ...checkKeys(doc, config, file),
      ...checkMaxLength(doc, file),
      ...checkLanguageCodes(doc, config, file),
    ],
  };
}
