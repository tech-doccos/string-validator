// One test per scenario in openspec specs/translation-checks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadXml } from '../src/load.js';
import { runLanguageChecks, characterCount } from '../src/language-checks.js';

const read = (path) => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), 'utf8'));
const termbase = read('../termbase.json');
// Two languages keep the test documents short. The real config has ten.
const config = { ...read('../validator.config.json'), languages: ['en', 'de'] };

// One <string> with the given texts, one element per line.
// Line 1 <strings>, line 2 <string>, the texts from line 3.
function check(texts, { attrs = 'key="ui.test"', languages = config.languages, base = termbase } = {}) {
  const body = Object.entries(texts).map(([lang, text]) => `<text lang="${lang}">${text}</text>`).join('\n');
  const doc = loadXml(`<strings source="en">\n<string ${attrs}>\n${body}\n</string>\n</strings>`, 'test.xml');
  return runLanguageChecks(doc, { ...config, languages }, base, 'test.xml');
}
const messages = (result) => result.findings.map((f) => `${f.severity} ${f.lang} ${f.message}`);

test('Clean fixture with all ten languages: no findings and no notes', () => {
  const doc = loadXml(fs.readFileSync(new URL('./fixtures/clean.xml', import.meta.url), 'utf8'), 'clean.xml');
  assert.deepEqual(runLanguageChecks(doc, read('../validator.config.json'), termbase, 'clean.xml'),
    { findings: [], notes: [] });
});

test('Source text missing: one error, translations not compared', () => {
  const result = check({ de: 'Freispiele' }, { languages: ['en', 'de', 'es'] });
  assert.deepEqual(messages(result), [
    "error null The string has no en text, so its translations can't be compared.",
    'error es The es translation is missing.',
  ]);
});

test('Language missing: one error per string and language, on the string\'s line', () => {
  const result = check({ en: 'Autoplay', de: 'Autoplay' }, { languages: ['en', 'de', 'tr'] });
  assert.equal(result.findings.length, 1);
  assert.equal(result.findings[0].lang, 'tr');
  assert.equal(result.findings[0].line, 2);
  assert.match(result.findings[0].message, /tr translation is missing/);
});

test('Empty translation: one error, no other checks on that text', () => {
  const result = check({ en: 'Win {amount} on the GRAND Spin', de: '' });
  assert.deepEqual(messages(result), ['error de The translation is empty.']);
});

test('Placeholder name not allowed, in source or translation', () => {
  const result = check({ en: 'You won {cuont} Free Spins!', de: 'Du hast {cuont} Freispiele gewonnen!' });
  assert.equal(result.findings.length, 2);
  assert.match(result.findings[0].message, /"\{cuont\}" is not allowed\. Allowed names: count, amount/);
});

test('Placeholder dropped', () => {
  const result = check({ en: 'You won {count} Free Spins!', de: 'Du hast Freispiele gewonnen!' });
  assert.deepEqual(messages(result), ['error de Placeholders don\'t match the source: "{count}" is missing.']);
});

test('Placeholder renamed: missing and extra in one error', () => {
  const result = check({ en: 'Win {amount}', de: 'Gewinne {montant}' });
  assert.ok(messages(result).includes(
    'error de Placeholders don\'t match the source: "{amount}" is missing, "{montant}" is not in the source.'));
});

test('German button too long: length and limit in the message', () => {
  const result = check({ en: 'Buy Bonus', de: 'Bonus kaufen jetzt' }, { attrs: 'key="ui.buy_bonus" maxLength="12"' });
  assert.deepEqual(messages(result), ['error de The text is 18 characters long, but the limit is 12.']);
});

test('Japanese within limit: characters, not bytes', () => {
  const result = check({ en: 'Spin', ja: 'スピン' }, { attrs: 'key="ui.spin" maxLength="10"', languages: ['en', 'ja'] });
  assert.deepEqual(result.findings, []);
  assert.equal(characterCount('スピン'), 3);
  assert.equal(characterCount('é'), 1); // "é" written as e + combining accent
});

test('Source text over the limit is reported too', () => {
  const result = check({ en: 'Spin the reels now', de: 'Drehen' }, { attrs: 'key="ui.spin" maxLength="10"' });
  assert.deepEqual(messages(result), ['error en The text is 18 characters long, but the limit is 10.']);
});

test('Invalid maxLength: length check skipped', () => {
  const result = check({ en: 'Spin the reels now', de: 'Drehen' }, { attrs: 'key="ui.spin" maxLength="ten"' });
  assert.deepEqual(result.findings, []);
});

test('Trailing space: warning', () => {
  const result = check({ en: 'Bet', it: 'Puntata ' }, { languages: ['en', 'it'] });
  assert.deepEqual(messages(result), ['warning it The text starts or ends with a space. This can affect alignment and line wrapping.']);
});

test('Unapproved Spanish term', () => {
  const result = check({ en: 'Spin', es: 'Tirada' }, { languages: ['en', 'es'] });
  assert.deepEqual(messages(result), ['error es "Spin" must be translated as "Giro", but the approved term was not found.']);
});

test('Approved forms: any listed form, any letter case', () => {
  const result = check({ en: 'Place your Bet', uk: 'Зробіть ставку' }, { languages: ['en', 'uk'] });
  assert.deepEqual(result.findings, []);
});

test('No approved form yet: one note however many strings use the term', () => {
  const doc = loadXml([
    '<strings source="en">',
    '<string key="a.one">', '<text lang="en">Respin</text>', '<text lang="tr">Respin</text>', '</string>',
    '<string key="a.two">', '<text lang="en">Respin won</text>', '<text lang="tr">Respin kazandı</text>', '</string>',
    '</strings>',
  ].join('\n'), 'test.xml');
  const result = runLanguageChecks(doc, { ...config, languages: ['en', 'tr'] }, termbase, 'test.xml');
  assert.deepEqual(result.findings, []);
  assert.deepEqual(result.notes, ['"Respin" has no approved tr translation in the termbase.']);
});

test('Do-not-translate term kept next to Japanese text', () => {
  const result = check({ en: 'GRAND jackpot', ja: 'GRANDジャックポット' }, { languages: ['en', 'ja'] });
  assert.deepEqual(result.findings, []);
});

test('Do-not-translate term absorbed into a longer word', () => {
  const result = check({ en: 'GRAND jackpot', fr: 'Jackpot GRANDIOSE' }, { languages: ['en', 'fr'] });
  assert.deepEqual(messages(result), ['error fr "GRAND" must stay unchanged in every language, but it was not found.']);
});

test('Do-not-translate term translated', () => {
  const result = check({ en: 'GRAND jackpot', de: 'GROSS-Jackpot' });
  assert.deepEqual(messages(result), ['error de "GRAND" must stay unchanged in every language, but it was not found.']);
});
