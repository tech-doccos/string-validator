// One test per scenario in openspec specs/report-output.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatReport, exitCode, shouldUseColor } from '../src/report.js';
import { finding } from '../src/load.js';

const err = (line, lang, key, message = 'Problem.') => finding('error', 's.xml', line, lang, key, message);
const warn = (line, lang, key, message = 'Problem.') => finding('warning', 's.xml', line, lang, key, message);
const ESC = '\x1b[';

test('Groups by language, source first, each with its counts', () => {
  const report = formatReport([{
    file: 's.xml',
    languages: ['en', 'de', 'es'],
    findings: [err(30, 'es', 'ui.b'), warn(20, 'es', 'ui.a'), err(9, 'de', 'ui.c'), err(5, 'de', 'ui.d')],
  }]);
  assert.equal(report, [
    's.xml  en  (no problems)',
    '',
    's.xml  de  (2 errors)',
    'ERROR   s.xml:5 de [ui.d]  Problem.',
    'ERROR   s.xml:9 de [ui.c]  Problem.',
    '',
    's.xml  es  (1 error, 1 warning)',
    'WARNING s.xml:20 es [ui.a]  Problem.',
    'ERROR   s.xml:30 es [ui.b]  Problem.',
    '',
    '3 errors, 1 warning.',
  ].join('\n'));
});

test('Structure problems go in the file group, before the languages', () => {
  const report = formatReport([{ file: 's.xml', languages: ['en'], findings: [err(8, null, 'ui.bet', 'Used twice.')] }]);
  assert.equal(report, [
    's.xml  (1 error)',
    'ERROR   s.xml:8 [ui.bet]  Used twice.',
    '',
    's.xml  en  (no problems)',
    '',
    '1 error, 0 warnings.',
  ].join('\n'));
});

test('A finding about a language that isn\'t configured goes in the file group', () => {
  const report = formatReport([{ file: 's.xml', languages: ['en'], findings: [warn(4, 'nl', 'ui.spin')] }]);
  assert.match(report, /^s\.xml {2}\(1 warning\)\nWARNING s\.xml:4 nl \[ui\.spin\]/);
});

test('A file the language checks couldn\'t run on: file group only, no language headers', () => {
  const report = formatReport([{ file: 'b.xml', languages: null, findings: [finding('error', 'b.xml', 6, null, null, 'Not well-formed.')] }]);
  assert.equal(report, 'b.xml  (1 error)\nERROR   b.xml:6  Not well-formed.\n\n1 error, 0 warnings.');
});

test('Several files: each file\'s groups in turn', () => {
  const report = formatReport([
    { file: 'a.xml', languages: ['en'], findings: [] },
    { file: 'b.xml', languages: ['en'], findings: [] },
  ]);
  assert.equal(report, 'a.xml  en  (no problems)\nb.xml  en  (no problems)\n\n0 errors, 0 warnings.');
});

test('Headers without findings stay together; groups with findings get blank lines around them', () => {
  const report = formatReport([{ file: 's.xml', languages: ['en', 'de', 'es', 'fr'], findings: [err(5, 'es', 'k.a')] }]);
  assert.equal(report, [
    's.xml  en  (no problems)',
    's.xml  de  (no problems)',
    '',
    's.xml  es  (1 error)',
    'ERROR   s.xml:5 es [k.a]  Problem.',
    '',
    's.xml  fr  (no problems)',
    '',
    '1 error, 0 warnings.',
  ].join('\n'));
});

test('Notes follow the groups, once each, before the summary', () => {
  const report = formatReport([{ file: 's.xml', languages: ['en'], findings: [] }], ['"Respin" has no approved tr translation in the termbase.']);
  assert.equal(report, [
    's.xml  en  (no problems)',
    '',
    'NOTE    "Respin" has no approved tr translation in the termbase.',
    '',
    '0 errors, 0 warnings.',
  ].join('\n'));
});

test('Only finding lines start with ERROR or WARNING, and only notes with NOTE', () => {
  const report = formatReport([{ file: 's.xml', languages: ['en', 'de'], findings: [err(3, 'de', 'k.a'), warn(4, null, 'k.b')] }], ['A note.']);
  const lines = report.split('\n');
  assert.equal(lines.filter((l) => /^(ERROR|WARNING)/.test(l)).length, 2);
  assert.equal(lines.filter((l) => /^NOTE/.test(l)).length, 1);
});

test('Summary uses the singular for one', () => {
  const report = formatReport([{ file: 's.xml', languages: ['en'], findings: [err(1, 'en', 'k.a'), warn(2, 'en', 'k.b')] }]);
  assert.match(report, /\n1 error, 1 warning\.$/);
});

test('No color: no escape codes at all', () => {
  const report = formatReport([{ file: 's.xml', languages: ['en'], findings: [err(1, 'en', 'k.a')] }], ['A note.']);
  assert.ok(!report.includes(ESC));
});

test('Color: ERROR and the summary in red, WARNING in yellow, labels unchanged', () => {
  const report = formatReport([{ file: 's.xml', languages: ['en'], findings: [err(1, 'en', 'k.a'), warn(2, 'en', 'k.b')] }], [], { color: true });
  assert.ok(report.includes(`${ESC}1;31mERROR  ${ESC}0m s.xml:1`));
  assert.ok(report.includes(`${ESC}33mWARNING${ESC}0m s.xml:2`));
  assert.ok(report.endsWith(`${ESC}1;31m1 error, 1 warning.${ESC}0m`));
});

test('Color: warnings only -> yellow summary; clean -> green summary', () => {
  const warningsOnly = formatReport([{ file: 's.xml', languages: ['en'], findings: [warn(2, 'en', 'k.b')] }], [], { color: true });
  assert.ok(warningsOnly.endsWith(`${ESC}1;33m0 errors, 1 warning.${ESC}0m`));
  const clean = formatReport([{ file: 's.xml', languages: ['en'], findings: [] }], [], { color: true });
  assert.ok(clean.endsWith(`${ESC}1;32m0 errors, 0 warnings.${ESC}0m`));
});

test('Color decision: FORCE_COLOR, then NO_COLOR, then the terminal', () => {
  assert.equal(shouldUseColor({}, true), true);
  assert.equal(shouldUseColor({}, false), false);
  assert.equal(shouldUseColor({ NO_COLOR: '1' }, true), false);
  assert.equal(shouldUseColor({ FORCE_COLOR: '1' }, false), true);
  assert.equal(shouldUseColor({ FORCE_COLOR: '0' }, false), false);
  assert.equal(shouldUseColor({ FORCE_COLOR: '1', NO_COLOR: '1' }, false), true);
});

test('Exit code: 1 with any error, 0 with warnings only', () => {
  assert.equal(exitCode([err(1, 'en', 'k.a'), warn(2, 'en', 'k.b')]), 1);
  assert.equal(exitCode([warn(2, 'en', 'k.b')]), 0);
  assert.equal(exitCode([]), 0);
});
