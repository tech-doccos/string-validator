// One test per scenario in openspec specs/string-file-format.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadXml } from '../src/load.js';
import { runFileChecks, checkRoot, checkKeys, checkMaxLength, checkLanguageCodes } from '../src/file-checks.js';

const config = JSON.parse(fs.readFileSync(new URL('../validator.config.json', import.meta.url), 'utf8'));

// Builds a small document: one line per element, so line numbers are easy to predict.
function doc(body, rootAttrs = 'source="en"') {
  return loadXml(`<strings ${rootAttrs}>\n${body}\n</strings>`, 'test.xml');
}

test('Clean fixture: no structure findings', () => {
  const clean = loadXml(fs.readFileSync(new URL('./fixtures/clean.xml', import.meta.url), 'utf8'), 'clean.xml');
  assert.deepEqual(runFileChecks(clean, config, 'clean.xml'), { rootOk: true, findings: [] });
});

test('Root: source attribute missing', () => {
  const result = checkRoot(doc('', 'game="star-harbor"'), config, 'test.xml');
  assert.equal(result.ok, false);
  assert.match(result.findings[0].message, /source language is not declared/);
});

test('Root: source language not configured', () => {
  const result = checkRoot(doc('', 'source="nl"'), config, 'test.xml');
  assert.equal(result.ok, false);
  assert.match(result.findings[0].message, /"nl" is not configured\. Configured languages: en, de/);
});

test('Root: wrong element name', () => {
  const result = checkRoot(loadXml('<config source="en"></config>', 'test.xml'), config, 'test.xml');
  assert.equal(result.ok, false);
  assert.match(result.findings[0].message, /must be <strings>, but it is <config>/);
});

test('Key with the wrong shape', () => {
  const [found] = checkKeys(doc('<string key="UI_SPIN">\n<text lang="en">Spin</text>\n</string>'), config, 'test.xml');
  assert.equal(found.severity, 'error');
  assert.equal(found.key, 'UI_SPIN');
  assert.match(found.message, /doesn't match the allowed pattern/);
});

test('Key used twice: one error naming both lines', () => {
  const findings = checkKeys(doc([
    '<string key="ui.bet">', '<text lang="en">Bet</text>', '</string>',
    '<string key="ui.bet">', '<text lang="en">Bet</text>', '</string>',
  ].join('\n')), config, 'test.xml');
  assert.equal(findings.length, 1);
  assert.equal(findings[0].line, 2);
  assert.match(findings[0].message, /"ui\.bet" is used more than once, on lines 2, 5/);
});

test('Key missing', () => {
  const [found] = checkKeys(doc('<string>\n<text lang="en">Spin</text>\n</string>'), config, 'test.xml');
  assert.equal(found.line, 2);
  assert.match(found.message, /has no key attribute/);
});

test('maxLength: "ten" and "0" are errors, "12" is fine', () => {
  const findings = checkMaxLength(doc([
    '<string key="a.one" maxLength="ten">', '</string>',
    '<string key="a.two" maxLength="0">', '</string>',
    '<string key="a.three" maxLength="12">', '</string>',
  ].join('\n')), 'test.xml');
  assert.deepEqual(findings.map((f) => f.key), ['a.one', 'a.two']);
  assert.match(findings[0].message, /whole number greater than zero/);
});

test('Language repeated: one error naming the language and both lines', () => {
  const findings = checkLanguageCodes(doc([
    '<string key="ui.spin">', '<text lang="en">Spin</text>',
    '<text lang="de">Drehen</text>', '<text lang="de">Drehen</text>', '</string>',
  ].join('\n')), config, 'test.xml');
  assert.equal(findings.length, 1);
  assert.equal(findings[0].lang, 'de');
  assert.match(findings[0].message, /"de" appears more than once in this string, on lines 4, 5/);
});

test('Language not configured: warning', () => {
  const [found] = checkLanguageCodes(doc(
    '<string key="ui.spin">\n<text lang="nl">Draaien</text>\n</string>'), config, 'test.xml');
  assert.equal(found.severity, 'warning');
  assert.equal(found.lang, 'nl');
  assert.match(found.message, /"nl" is not a configured language/);
});

test('Text without lang: error', () => {
  const [found] = checkLanguageCodes(doc('<string key="ui.spin">\n<text>Spin</text>\n</string>'), config, 'test.xml');
  assert.equal(found.severity, 'error');
  assert.match(found.message, /no lang attribute/);
});

test('Finding on a translation gives the line where that text starts', () => {
  const [found] = checkLanguageCodes(doc([
    '<string key="ui.spin">', '<text lang="en">Spin</text>', '<text lang="xx">?</text>', '</string>',
  ].join('\n')), config, 'test.xml');
  assert.equal(found.line, 4);
});
