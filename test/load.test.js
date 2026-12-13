import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadFile, loadXml } from '../src/load.js';

const fixture = (name) => new URL(`./fixtures/${name}`, import.meta.url).pathname;

test('Reads the root element, its attributes and its line', () => {
  const { wellFormed, root, findings } = loadFile(fixture('clean.xml'));
  assert.equal(wellFormed, true);
  assert.deepEqual(findings, []);
  assert.deepEqual(root, { name: 'strings', attrs: { game: 'clean-sample', source: 'en' }, line: 2 });
});

test('Reads every string with its key, maxLength and line', () => {
  const { strings } = loadFile(fixture('clean.xml'));
  assert.equal(strings.length, 6);
  assert.deepEqual(strings.map((s) => s.line), [3, 15, 27, 39, 51, 63]);
  assert.equal(strings[0].key, 'ui.spin');
  assert.equal(strings[0].maxLength, '10');
  assert.equal(strings[2].maxLength, null);
});

test('Reads every text with its language, text and line', () => {
  const { strings } = loadFile(fixture('clean.xml'));
  const texts = strings[0].texts;
  assert.equal(texts.length, 10);
  assert.deepEqual(texts[0], { lang: 'en', text: 'Spin', line: 4 });
  assert.deepEqual(texts[9], { lang: 'ja', text: 'スピン', line: 13 });
});

test('Decodes entities such as &amp;', () => {
  const { strings } = loadFile(fixture('clean.xml'));
  assert.equal(strings[2].texts[0].text, 'Paytable & Rules');
});

test('Keeps leading and trailing spaces, so they can be checked', () => {
  const { strings } = loadXml(
    '<strings source="en">\n<string key="a.b">\n<text lang="en"> Spin </text>\n</string>\n</strings>', 'x.xml');
  assert.equal(strings[0].texts[0].text, ' Spin ');
});

test('Missing attributes become null', () => {
  const { strings } = loadXml('<strings>\n<string>\n<text>Spin</text>\n</string>\n</strings>', 'x.xml');
  assert.equal(strings[0].key, null);
  assert.equal(strings[0].texts[0].lang, null);
});

test('A malformed file gives one error with the parser\'s line, and nothing else', () => {
  const result = loadFile(fixture('broken.xml'));
  assert.equal(result.wellFormed, false);
  assert.deepEqual(result.strings, []);
  assert.equal(result.findings.length, 1);
  assert.equal(result.findings[0].severity, 'error');
  assert.equal(result.findings[0].line, 6);
  assert.match(result.findings[0].message, /not well-formed XML/);
});
