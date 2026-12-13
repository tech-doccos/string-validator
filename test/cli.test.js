// End-to-end tests: run the real command and check what it prints and returns.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const CLI = new URL('../cli.js', import.meta.url).pathname;
const fixture = (name) => new URL(`./fixtures/${name}`, import.meta.url).pathname;
const FOUR = ['--config', fixture('four-languages.config.json')];

// spawnSync pipes the output, so stdout is never a terminal here.
function run(args, env = {}) {
  const cleanEnv = { ...process.env, ...env };
  if (!('FORCE_COLOR' in env)) delete cleanEnv.FORCE_COLOR;
  if (!('NO_COLOR' in env)) delete cleanEnv.NO_COLOR;
  const result = spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', env: cleanEnv });
  return { output: result.stdout, errors: result.stderr, code: result.status };
}

// "SEVERITY line lang key" for every finding line, in report order.
function findings(output) {
  return output.split('\n')
    .filter((line) => /^(ERROR|WARNING)/.test(line))
    .map((line) => {
      const [, severity, lineNo, lang, key] = line.match(/^(\w+)\s+\S+?:(\d+)( [a-z]{2})?(?: \[([^\]]+)\])?  /);
      return [severity, lineNo, lang?.trim() ?? '-', key ?? '-'].join(' ');
    });
}

test('Clean file: every language listed with no problems, exit code 0', () => {
  const { output, code } = run([fixture('clean.xml')]);
  assert.equal(code, 0);
  assert.equal(output.match(/\(no problems\)/g).length, 10);
  assert.match(output, /\n0 errors, 0 warnings\.\n$/);
});

test('Planted file: exactly the planted problems, in report order, exit code 1', () => {
  const { output, code } = run([fixture('planted.xml'), ...FOUR]);
  assert.equal(code, 1);
  assert.deepEqual(findings(output), [
    // file group
    'ERROR 4 - UI_SPIN', // key pattern
    'ERROR 10 - ui.bet', // duplicate key
    'ERROR 22 - -', // key missing
    'ERROR 28 - ui.menu', // maxLength value
    'ERROR 39 - ui.info', // lang missing
    'WARNING 53 nl ui.settings', // unknown language
    'ERROR 55 - ui.turbo', // source text missing
    // de
    'ERROR 43 de ui.sound', // language repeated
    'ERROR 73 de bonus.multiplier', // placeholder name
    'ERROR 73 de bonus.multiplier', // placeholders don't match
    'ERROR 85 de ui.buy_bonus', // too long
    'ERROR 109 de jackpot.grand', // do not translate
    // es
    'ERROR 68 es rules.rng', // empty
    'WARNING 92 es ui.autoplay_stop', // spacing
    'ERROR 98 es ui.spin_hint', // termbase
    // tr
    'ERROR 60 tr ui.history', // missing
    'ERROR 81 tr bonus.free_spins.won', // placeholder dropped
  ]);
  assert.match(output, /\nNOTE {4}"Respin" has no approved tr translation in the termbase\.\n/);
  assert.match(output, /\n15 errors, 2 warnings\.\n$/);
});

// The README and the portfolio show this output. If this test changes, update both.
test('Star Harbor example: the documented findings, note and summary', () => {
  const example = new URL('../examples/star-harbor/strings.xml', import.meta.url).pathname;
  const { output, code } = run([example]);
  assert.equal(code, 1);
  assert.deepEqual(findings(output), [
    'ERROR 64 de ui.buy_bonus', // too long
    'ERROR 113 es bonus.free_spins.intro', // "tiradas gratis" instead of "Giros gratis"
    'ERROR 162 fr jackpot.grand.won', // GRAND absorbed into GRANDIOSE
    'WARNING 20 it ui.bet', // trailing space
    'ERROR 129 pl bonus.free_spins.remaining', // {count} dropped
    'ERROR 39 tr ui.autoplay', // missing
    'ERROR 216 ja rules.disclaimer', // empty
  ]);
  assert.match(output, /\nNOTE {4}"Respin" has no approved tr translation in the termbase\.\n/);
  assert.match(output, /\n6 errors, 1 warning\.\n$/);
});

test('Header lines never start with ERROR, WARNING or NOTE', () => {
  const { output } = run([fixture('planted.xml'), ...FOUR]);
  const headers = output.split('\n').filter((line) => line.includes('(no problems)') || / \(\d+ (error|warning)/.test(line));
  assert.ok(headers.length > 0);
  for (const header of headers) assert.doesNotMatch(header, /^(ERROR|WARNING|NOTE)/);
});

test('Malformed file: one error, no language headers', () => {
  const { output, code } = run([fixture('broken.xml')]);
  assert.equal(code, 1);
  assert.deepEqual(findings(output), ['ERROR 6 - -']);
  assert.doesNotMatch(output, /no problems/);
});

test('No source language: one error, no language checks', () => {
  const { output, code } = run([fixture('no-source.xml')]);
  assert.equal(code, 1);
  assert.match(output, /no-source\.xml:2 {2}The source language is not declared/);
  assert.doesNotMatch(output, /no problems/);
});

test('Folder: every .xml file in name order, other files ignored', () => {
  const { output, code } = run([fixture('games'), ...FOUR]);
  assert.equal(code, 1);
  assert.ok(output.indexOf('comet.xml') < output.indexOf('harbor.xml'));
  assert.doesNotMatch(output, /notes\.txt/);
  assert.deepEqual(findings(output), ['ERROR 3 tr ui.bet']);
});

test('Unsupported targets: exit code 2 with a usage message', () => {
  for (const target of [fixture('four-languages.config.json'), fixture('does-not-exist.xml'), fixture('../../src')]) {
    const { errors, code } = run([target]);
    assert.equal(code, 2, target);
    assert.match(errors, /Usage: node cli\.js/);
  }
  assert.equal(run([]).code, 2);
});

test('Piped output has no color codes', () => {
  assert.ok(!run([fixture('planted.xml'), ...FOUR]).output.includes('\x1b['));
});

test('NO_COLOR=1: no color codes', () => {
  assert.ok(!run([fixture('planted.xml'), ...FOUR], { NO_COLOR: '1' }).output.includes('\x1b['));
});

test('FORCE_COLOR=1: color codes even when piped', () => {
  const { output } = run([fixture('planted.xml'), ...FOUR], { FORCE_COLOR: '1' });
  assert.ok(output.includes('\x1b[1;31mERROR'));
});
