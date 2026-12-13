#!/usr/bin/env node
// Command line entry point.
//
//   node cli.js <file.xml or folder> [--config <file>] [--termbase <file>]
//
// Reads the arguments, loads the rules, runs the checks and prints the report.
// A folder means: check every .xml file directly inside it (one file per game).

import fs from 'node:fs';
import path from 'node:path';
import { loadFile } from './src/load.js';
import { runFileChecks } from './src/file-checks.js';
import { runLanguageChecks } from './src/language-checks.js';
import { formatReport, exitCode, shouldUseColor } from './src/report.js';

const DEFAULT_CONFIG = new URL('./validator.config.json', import.meta.url).pathname;
const DEFAULT_TERMBASE = new URL('./termbase.json', import.meta.url).pathname;
const USAGE = 'Usage: node cli.js <file.xml or folder> [--config <file>] [--termbase <file>]';

function parseArgs(args) {
  const options = { target: null, config: DEFAULT_CONFIG, termbase: DEFAULT_TERMBASE };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--config') options.config = args[++i];
    else if (args[i] === '--termbase') options.termbase = args[++i];
    else options.target = args[i];
  }
  return options;
}

function readJsonFile(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

// The .xml files to check, or an error message for the usage output.
function filesToCheck(target) {
  if (!fs.existsSync(target)) return { error: `Not found: ${target}` };

  if (fs.statSync(target).isDirectory()) {
    const files = fs.readdirSync(target)
      .filter((name) => path.extname(name).toLowerCase() === '.xml')
      .sort()
      .map((name) => path.join(target, name));
    return files.length > 0 ? { files } : { error: `No .xml files in ${target}` };
  }

  if (path.extname(target).toLowerCase() !== '.xml') return { error: `Not an .xml file: ${target}` };
  return { files: [target] };
}

// One file: structure checks, then the language checks if the root allows it.
function checkFile(file, config, termbase) {
  const doc = loadFile(file);
  if (!doc.wellFormed) return { file, languages: null, findings: doc.findings, notes: [] };

  const structure = runFileChecks(doc, config, file);
  if (!structure.rootOk) return { file, languages: null, findings: structure.findings, notes: [] };

  const languages = runLanguageChecks(doc, config, termbase, file);
  const source = doc.root.attrs.source;
  return {
    file,
    languages: [source, ...config.languages.filter((lang) => lang !== source)],
    findings: [...structure.findings, ...languages.findings],
    notes: languages.notes,
  };
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (!options.target) {
    console.error(USAGE);
    return 2;
  }

  const { files, error } = filesToCheck(options.target);
  if (error) {
    console.error(`${error}\n${USAGE}`);
    return 2;
  }

  const config = readJsonFile(options.config);
  const termbase = readJsonFile(options.termbase);
  const results = files.map((file) => checkFile(file, config, termbase));
  const notes = [...new Set(results.flatMap((result) => result.notes))];

  const color = shouldUseColor(process.env, process.stdout.isTTY);
  console.log(formatReport(results, notes, { color }));
  return exitCode(results.flatMap((result) => result.findings));
}

process.exitCode = main();
