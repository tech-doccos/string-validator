# Tasks

## 1. Format and loader

- [x] 1.1 Rewrite `src/load.js` for the format in design.md section 1: validator first, then parsing with line numbers (metadata, or the line-scan fallback; record which in a comment). Remove JSON loading. Write `test/fixtures/clean.xml`, `broken.xml` and `no-source.xml`, and rewrite `test/load.test.js` to check the parsed structure, exact line numbers, entity decoding and the malformed-file error. Verify with `npm test`.
- [x] 1.2 Replace `validator.config.json` with the shape in design.md section 2. Verify that `node -e "JSON.parse(require('fs').readFileSync('validator.config.json','utf8'))"` succeeds and that the config lists 10 languages.

## 2. Checks

- [x] 2.1 Rewrite `src/file-checks.js` to cover every requirement in `specs/string-file-format` (root and source, keys, `maxLength` value, `lang`), and remove the font check. Rewrite `test/file-checks.test.js` with one test per scenario. Verify with `npm test`.
- [x] 2.2 Rewrite `src/language-checks.js` to cover every requirement in `specs/translation-checks`, including the grapheme-based length check and whole-word do-not-translate. Rewrite `test/language-checks.test.js` with one test per scenario, including the Japanese length scenario and both do-not-translate scenarios. Verify with `npm test`.
- [x] 2.3 Rewrite `termbase.json` for 10 languages as in design.md section 7. Verify that every term has a form for every target language except the deliberate `Respin`/`tr` gap. The owner reviews and approves the forms.

## 3. Report and color

- [x] 3.1 Rewrite `src/report.js` for the file and language groups, `(no problems)` headers, notes and summary in design.md section 5. Rewrite `test/report.test.js` for: group order, clean languages, a file group only when needed, a malformed file, the finding line form, and singular/plural counts. Verify with `npm test`.
- [x] 3.2 Add the ANSI helper and colors (design.md section 6) and the color decision in `cli.js`. Add tests: piped output has no `\x1b[`, `NO_COLOR=1` has none, `FORCE_COLOR=1` has some, and the summary color is right for error, warning-only and clean results. Verify with `npm test`.

## 4. CLI, fixtures and example

- [x] 4.1 Update `cli.js` for a file or folder of `.xml` (exit 2 for anything else), and pass the language order to the report. Write `test/fixtures/planted.xml`, `test/fixtures/README.md` (one row per planted problem) and `test/fixtures/games/`. Rewrite `test/cli.test.js` so the planted file produces exactly the listed findings and the exit codes are 0, 1 and 2 in the right cases. Verify with `npm test`.
- [x] 4.2 Write `examples/star-harbor/strings.xml` (about 20 strings × 10 languages, all new text) with the realistic problems in design.md section 8, and add an end-to-end test that checks `6 errors, 1 warning.` and the `Respin`/`tr` note. Verify with `npm test`.
- [x] 4.3 Delete `test/fixtures/original-test-task.xml`, `test/fixtures/locales/` and `examples/comet-coins/`. Verify that `grep -rniE "original-test-task|FEATURE_|Roboto|\\$\\{variable" --exclude-dir=node_modules --exclude-dir=openspec .` finds nothing, and `npm test` passes.
- [ ] 4.4 Run `node cli.js examples/star-harbor/strings.xml` in a real terminal and check by eye that the colors are readable on a light and a dark theme.

## 5. Repository files

- [x] 5.1 Add the MIT `LICENSE`, and set `license`, `engines.node >=20` and `repository` in `package.json`. Add `.gitignore` (`node_modules/`, `.DS_Store`). Verify that `npm test` passes and `git status` doesn't list `node_modules`.
- [ ] 5.2 Add `.github/workflows/ci.yml` (push and pull_request, Node 20 and 22, `npm ci`, `npm test`). Verify that `npx --yes yaml-lint .github/workflows/ci.yml` passes, and after task 7.2 that the first run is green.

## 6. README

- [x] 6.1 Rewrite `README.md` in the order given in design.md section 9: badge, Why, format with a short XML sample, checks table (the font check is gone and length is added), config, termbase, exit codes, tests. Verify that every command in it runs and prints what it shows.
- [x] 6.2 Render `docs/report.svg` from the real colored output with `scripts/report-svg.js` (`npm run report:svg`), embed it with alt text, and put the plain-text output under it. Verify that the SVG is well-formed and matches the current output.

## 7. Publish

- [ ] 7.1 Keep `.claude/` and `.agents/` out of the repo (`.gitignore`). Make the first commit and check with `git ls-files` that no file from the first version's data, `materials/` or `node_modules/` is included.
- [ ] 7.2 Owner creates the empty public repo `tech-doccos/string-validator`. Add the remote, push `main`, and verify that the Actions run is green and the badge shows "passing".

## Workflow follow-up

- Archive this change after the repo is public and CI is green, so `string-file-format`, `translation-checks` and `report-output` become the project's main specs.
- Then build the Tools section of the portfolio (change `refresh-portfolio` in `tech-doccos.github.io`, task group 6).
