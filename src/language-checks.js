// Checks on each language's text: completeness, placeholders, length,
// spacing and terminology. Runs only when the root is valid (see file-checks.js).
//
// Output: { findings, notes }. Notes are things a person should know
// that aren't errors, such as a term with no approved translation yet.

import { finding } from './load.js';
import { maxLengthOf } from './file-checks.js';

// Finds placeholders like {count}. Group 1 is the name inside the braces.
export const PLACEHOLDER = /\{([^{}]*)\}/g;

// Counts characters the way a reader sees them: "é", "ス" or an emoji is one.
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

export function runLanguageChecks(doc, config, termbase, file) {
  const source = doc.root.attrs.source;
  const findings = [];
  const notes = new Set(); // a Set ignores duplicates, so each note appears once

  for (const string of doc.strings) {
    // Only configured languages, and only the first text per language:
    // unknown and repeated languages are already reported by file-checks.js.
    const textByLang = new Map();
    for (const text of string.texts) {
      if (config.languages.includes(text.lang) && !textByLang.has(text.lang)) {
        textByLang.set(text.lang, text);
      }
    }

    const sourceText = textByLang.get(source);
    if (!sourceText) {
      findings.push(finding('error', file, string.line, null, string.key,
        `The string has no ${source} text, so its translations can't be compared.`));
    }

    for (const lang of config.languages) {
      if (lang !== source && !textByLang.has(lang)) {
        findings.push(finding('error', file, string.line, lang, string.key,
          `The ${lang} translation is missing.`));
      }
    }

    for (const [lang, text] of textByLang) {
      const isTranslation = lang !== source && sourceText !== undefined;

      // An empty translation is reported once. The other checks would only repeat it.
      if (isTranslation && text.text.trim() === '' && sourceText.text.trim() !== '') {
        findings.push(finding('error', file, text.line, lang, string.key, 'The translation is empty.'));
        continue;
      }

      findings.push(...checkPlaceholderNames(text, string, config, file));
      findings.push(...checkLength(text, string, file));
      findings.push(...checkWhitespace(text, string, file));

      if (isTranslation) {
        findings.push(...checkPlaceholderParity(sourceText, text, string, file));
        findings.push(...checkTerms(sourceText, text, string, termbase, notes, file));
        findings.push(...checkDoNotTranslate(sourceText, text, string, termbase, file));
      }
    }
  }

  return { findings, notes: [...notes] };
}

export function checkPlaceholderNames(text, string, config, file) {
  const findings = [];
  for (const [placeholder, name] of text.text.matchAll(PLACEHOLDER)) {
    if (!config.allowedPlaceholders.includes(name)) {
      findings.push(finding('error', file, text.line, text.lang, string.key,
        `The placeholder "${placeholder}" is not allowed. Allowed names: ${config.allowedPlaceholders.join(', ')}.`));
    }
  }
  return findings;
}

export function checkLength(text, string, file) {
  const limit = maxLengthOf(string);
  if (limit === null) return [];
  const length = characterCount(text.text);
  if (length <= limit) return [];
  return [finding('error', file, text.line, text.lang, string.key,
    `The text is ${length} characters long, but the limit is ${limit}.`)];
}

export function characterCount(text) {
  return [...graphemes.segment(text)].length;
}

export function checkWhitespace(text, string, file) {
  if (!/^\s|\s$/.test(text.text)) return [];
  return [finding('warning', file, text.line, text.lang, string.key,
    'The text starts or ends with a space. This can affect alignment and line wrapping.')];
}

export function checkPlaceholderParity(sourceText, text, string, file) {
  const expected = countPlaceholders(sourceText.text);
  const actual = countPlaceholders(text.text);
  const problems = [];

  for (const [placeholder, count] of expected) {
    if ((actual.get(placeholder) ?? 0) < count) problems.push(`"${placeholder}" is missing`);
  }
  for (const [placeholder, count] of actual) {
    if (count > (expected.get(placeholder) ?? 0)) problems.push(`"${placeholder}" is not in the source`);
  }

  if (problems.length === 0) return [];
  return [finding('error', file, text.line, text.lang, string.key,
    `Placeholders don't match the source: ${problems.join(', ')}.`)];
}

// "{a} and {a} and {b}" -> Map { "{a}" => 2, "{b}" => 1 }
function countPlaceholders(text) {
  const counts = new Map();
  for (const [placeholder] of text.matchAll(PLACEHOLDER)) {
    counts.set(placeholder, (counts.get(placeholder) ?? 0) + 1);
  }
  return counts;
}

export function checkTerms(sourceText, text, string, termbase, notes, file) {
  const findings = [];
  const translated = text.text.toLocaleLowerCase(text.lang);

  for (const [term, translations] of Object.entries(termbase.terms)) {
    // Whole word, any case: "Spin" matches "spin" but not "Spins" or "Respin".
    if (!wholeWord(term, 'i').test(sourceText.text)) continue;

    const approved = translations[text.lang];
    if (approved === undefined) {
      notes.add(`"${term}" has no approved ${text.lang} translation in the termbase.`);
      continue;
    }

    // One approved form or a list of accepted forms. A form only has to appear
    // somewhere in the text, because Japanese has no spaces between words and
    // many languages change the ending of a word.
    const forms = Array.isArray(approved) ? approved : [approved];
    const usesApprovedForm = forms.some((form) => translated.includes(form.toLocaleLowerCase(text.lang)));
    if (!usesApprovedForm) {
      findings.push(finding('error', file, text.line, text.lang, string.key,
        `"${term}" must be translated as ${forms.map((f) => `"${f}"`).join(' or ')}, but the approved term was not found.`));
    }
  }
  return findings;
}

export function checkDoNotTranslate(sourceText, text, string, termbase, file) {
  const findings = [];
  for (const term of termbase.doNotTranslate) {
    // Exact case, whole word on both sides: "GRAND" is a jackpot name, "grand" is an
    // ordinary word, and "GRANDIOSE" doesn't count as keeping "GRAND".
    const pattern = wholeWord(term);
    if (pattern.test(sourceText.text) && !pattern.test(text.text)) {
      findings.push(finding('error', file, text.line, text.lang, string.key,
        `"${term}" must stay unchanged in every language, but it was not found.`));
    }
  }
  return findings;
}

// \b only knows ASCII letters, so "GRAND" next to Japanese or Cyrillic text
// still counts as a whole word.
function wholeWord(term, flags = '') {
  // Escape characters that have a special meaning in regular expressions, such as "." or "+".
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, flags);
}
