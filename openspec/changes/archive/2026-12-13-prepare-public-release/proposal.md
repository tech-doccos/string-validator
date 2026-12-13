# Proposal

## Why

The validator is about to become a public repository (`tech-doccos/string-validator`) linked from a technical writing portfolio. Its first version used a string format, sample data and one test fixture that weren't the project's own, so they have to be replaced before publishing. The tool also has no licence and no CI, and its plain-text report gives a first-time reader little to look at.

## What Changes

- **BREAKING:** The tool reads a new XML format of the project's own design: one file per game holding every string in every language, side by side. Each `<string key="...">` holds one `<text lang="...">` per language. The root `<strings>` element declares the source language.
- **BREAKING:** JSON files and the "folder of per-language files" mode are removed. A folder target now means "check every `.xml` file in it", one file per game.
- **BREAKING:** The configuration is replaced: a list of required languages (10 by default: en, de, es, fr, it, pt, pl, uk, tr, ja), one key pattern (lowercase dot notation such as `ui.spin`) and ICU-style placeholder names such as `{count}`. The old ID patterns, font list and `${variable}` placeholders are removed.
- **BREAKING:** The font check is removed. A new **text length** check reports any text, in any language, that is longer than its string's optional `maxLength`.
- Every other check keeps its purpose in the new format: well-formed XML, key pattern, duplicate keys, placeholder names, leading or trailing spaces, missing and empty translations, placeholder parity with the source, approved termbase terms and do-not-translate terms. Duplicate and unknown language codes are now checked too.
- The termbase covers all 10 languages.
- The report groups findings by language, with a header for each language that gives its counts. Every language is listed, including those with no problems. Color is used in an interactive terminal and turned off in pipes, in CI and when `NO_COLOR` is set. Each finding stays on one machine-readable line.
- All examples and fixtures are rewritten in the new format with new text: a clean file, a file with one planted problem per check, and a realistic example game, `examples/star-harbor`. Nothing from the first version's data remains.
- GitHub Actions CI, an MIT `LICENSE`, and a README rewrite: a "Why" section, the format, a screenshot and a CI badge.

Exit codes stay the same.

## Capabilities

### New Capabilities

- `string-file-format`: The input the validator accepts (file shape, keys, languages, `maxLength`) and the checks that apply to the file as a whole.
- `translation-checks`: The checks applied to each language's text against the source text, the configuration and the termbase.
- `report-output`: How findings are presented: grouping by language, counts, notes, color, and the machine-readable finding line.

### Modified Capabilities

None. The project has no specs yet. After archive, these three specs describe the whole tool.

## Impact

- Code: `src/load.js` (new XML loader, no JSON), `src/file-checks.js` (font check out, structure checks in), `src/language-checks.js` (works per `<text>`, length check added), `src/report.js` (language groups, color), `cli.js` (file or folder of XML, color decision).
- Data: `validator.config.json` and `termbase.json` are rewritten.
- Tests and examples: every fixture and example is replaced. `test/fixtures/original-test-task.xml`, `test/fixtures/locales/` and `examples/comet-coins/` are deleted.
- Repository: new `.github/workflows/ci.yml`, `LICENSE`, `.gitignore`, `docs/report.svg` and the script that generates it (`scripts/report-svg.js`). `README.md` and `package.json` are updated.
- Dependencies: no new ones. `fast-xml-parser` stays.
- Users: there are no outside users yet, so the breaking changes affect only the owner's own files.
