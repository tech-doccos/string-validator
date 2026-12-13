# Design

## Context

See proposal.md (Why). Facts that shape the approach:

- The code is split into `load.js` (parse), `file-checks.js` (one file on its own), `language-checks.js` (compare with source and termbase), `report.js` (text and exit code) and `cli.js` (arguments, `process`). That split stays.
- Every check returns findings and never prints. Rules live in `validator.config.json` and `termbase.json`, not in code. Both stay true.
- `fast-xml-parser` is the only dependency. The project has no build step.
- The first version's input format, IDs, fonts, `${variable}` placeholders and several fixtures weren't the project's own, so they are replaced, not adapted.

## Goals / Non-Goals

**Goals:**
- A string format that is clearly the project's own, that reads like the key-based multilingual sheets used in localization, and that is easy to write by hand.
- The checks keep their value: everything the old tool caught still has a counterpart, and text length is added.
- A report and repository that a stranger can trust at a glance.

**Non-Goals:**
- JSON, CSV, XLIFF or spreadsheet input.
- Pixel-width or font-aware length checks. `maxLength` counts characters.
- Cross-game term consistency (the planned "forbidden variants" and audit ideas are separate changes).
- Publishing to npm. `"private": true` stays.

## Decisions

### 1. The file format

```xml
<?xml version="1.0" encoding="UTF-8"?>
<strings game="star-harbor" source="en">
  <string key="ui.spin" maxLength="10">
    <text lang="en">Spin</text>
    <text lang="de">Drehen</text>
    <text lang="ja">スピン</text>
    <!-- ... one <text> per configured language -->
  </string>
  <string key="bonus.free_spins.won">
    <text lang="en">You won {count} Free Spins!</text>
    <text lang="de">Du hast {count} Freispiele gewonnen!</text>
  </string>
</strings>
```

- `game` is informational and isn't checked. `source` is required (see `specs/string-file-format`).
- Keys are lowercase dot notation, grouped by screen or feature: `ui.*`, `bonus.*`, `paytable.*`, `rules.*`.
- Placeholders are ICU-style `{name}`, the common choice in i18n tooling, and visibly different from the old `${name}`.
- One `<text>` per line is a format rule. It makes diffs readable and line numbers exact.
- *Alternatives considered:* XLIFF or TMX would be standard but verbose, and they would hide the checks behind format noise. One JSON file per language is common but shows no XML and needs a separate place for `maxLength`. The user chose one multilingual XML file.

### 2. Configuration

```json
{
  "languages": ["en", "de", "es", "fr", "it", "pt", "pl", "uk", "tr", "ja"],
  "keyPattern": "^[a-z][a-z0-9_]*(\\.[a-z0-9_]+)+$",
  "allowedPlaceholders": ["count", "amount", "multiplier", "rtp"]
}
```

- `languages` is both the required set and the report order. The source comes from each file's `source` attribute, which must be in this list. That way a game can, in principle, have a different source language without a config change.
- `idPatterns`, `allowedFonts` and `sourceLanguage` are removed.

### 3. Loading with line numbers

- First run `XMLValidator.validate` (from `fast-xml-parser`). It gives the error and the line of a malformed file. A malformed file stops there.
- Then parse with `XMLParser` and position metadata switched on (`captureMetaData`, available in v5). That gives each element's start offset, which is converted to a line number through a precomputed table of line-start offsets.
- *Fallback*, if the installed version can't give positions reliably: a line scan for `<string` and `<text` tags. This is safe because of the one-element-per-line rule. Task 1.1 decides which approach to use and records the choice in a comment.
- The loader returns `{ source, strings: [{ key, line, maxLength, texts: [{ lang, text, line }] }], findings }`. Entities such as `&amp;` are decoded before any check sees the text.

### 4. Checks

- `file-checks.js`: root and `source`, key presence, pattern and uniqueness, `maxLength` validity, and `lang` presence, duplication and configuration.
- `language-checks.js`: source text present, language present, empty text, placeholder names, placeholder parity, length, whitespace, termbase and do-not-translate. Each runs per `<text>`. The empty-text check short-circuits the others, as it does today.
- **Length:** counted in grapheme clusters with `Intl.Segmenter` (built into Node 20+). "é" written as two code points, an emoji or a Japanese character each count as one. Every language is checked, including the source, because an English text can be too long too.
- **Termbase matching:** a whole-word, case-insensitive match finds the term in the source, as today. In the translation, approved forms are matched as case-insensitive substrings. This keeps working for inflected languages (where forms are listed, such as `uk: ["Спін", "Спіну"]`) and for Japanese, which has no spaces between words.
- **Do-not-translate:** whole-word, exact-case matching in both the source and the translation. ASCII word boundaries work next to Japanese characters, so "GRANDジャックポット" passes and "GRANDIOSE" doesn't.

### 5. Report layout

```
star-harbor/strings.xml  de  (1 error)
ERROR   examples/star-harbor/strings.xml:31 de [ui.buy_bonus]  The text is 18 characters; the limit is 12.

star-harbor/strings.xml  es  (1 error)
ERROR   examples/star-harbor/strings.xml:52 es [bonus.free_spins.intro]  "Free Spins" must be translated as "Giros gratis", but ...

star-harbor/strings.xml  fr  (no problems)
...

NOTE    "Respin" has no approved tr translation in the termbase.

6 errors, 1 warning.
```

- The header shows the file and the language with counts. The file-level group header shows the file only. Headers with no findings sit on consecutive lines, and a blank line separates every group that has findings. A clean 10-language run is therefore 10 short lines, not 20.
- Finding lines aren't indented and keep the full path, so `file:line` stays clickable and `^(ERROR|WARNING)` stays a reliable filter.
- `formatReport(results, notes, { languages, color })` receives the findings per file plus the configured language order. `report.js` never reads `process` or the environment.

### 6. Color with plain ANSI codes and no dependency

- `cli.js` decides: `FORCE_COLOR` set and not `0` → on. Otherwise `NO_COLOR` set → off. Otherwise → `process.stdout.isTTY`.
- Colors: `ERROR` bold red, `WARNING` yellow, `NOTE` cyan, header bold, `(no problems)` green. The summary is bold red with errors, bold yellow with warnings only, and bold green when clean. Only labels and headers are colored.
- *Alternatives considered:* `chalk` or `picocolors` add a dependency for about ten lines. `util.styleText` changed its terminal detection between Node 20 and 22. Rejected both.

### 7. Termbase for ten languages

- The same four terms (Spin, Bet, Free Spins, Respin) get approved forms for de, es, fr, it, pt, pl, uk, tr and ja. Forms are listed where a language inflects. `Respin` deliberately has no `tr` form, so the example shows a `NOTE`.
- The do-not-translate list stays: MINI, MINOR, MAJOR, GRAND.
- The owner checks the approved forms before publishing, because they are linguistic decisions.

### 8. Examples and fixtures

| File | Purpose | Expected result |
|---|---|---|
| `examples/star-harbor/strings.xml` | Realistic game, about 20 strings × 10 languages, with problems a real project would have: German button too long, Spanish unapproved term, Polish dropped `{count}`, empty Japanese disclaimer, missing Turkish string, French jackpot name absorbed, Italian trailing space | 6 errors, 1 warning, 1 note |
| `test/fixtures/clean.xml` | Every check passes | 0 errors, 0 warnings |
| `test/fixtures/planted.xml` | One planted problem per check, listed in `test/fixtures/README.md` | Exactly the listed findings |
| `test/fixtures/broken.xml` | Not well-formed | 1 error, no language groups |
| `test/fixtures/no-source.xml` | No `source` attribute | 1 error, no language checks |
| `test/fixtures/games/` | Two small files, for folder mode | Both checked, in name order |

All text is new, written for this project.

### 9. CI, licence, README, screenshot

- `.github/workflows/ci.yml`: on push and pull_request, Node 20 and 22, `npm ci` and `npm test`. A badge in the README.
- `engines.node` is `>=20`, because `Intl.Segmenter` is guaranteed there and Node 18 is past end of life.
- `LICENSE`: MIT, 2026, Iryna Soproniuk. In `package.json`: `"license": "MIT"` and `repository`. `.gitignore`: `node_modules/` and `.DS_Store`.
- The README order is: badge → one-line summary → **Why** (the term-consistency story in about five lines) → report image → setup → the file format → what it checks → configuration and termbase → exit codes → tests.
- `docs/report.svg` is rendered from the real output (`FORCE_COLOR=1`, run inside `examples/star-harbor` so paths stay short) by `scripts/report-svg.js` (`npm run report:svg`). The script has no dependencies: it turns the ANSI color codes into SVG text, so the image shows exactly what the tool prints and stays sharp at any zoom. A plain-text copy of the output goes under it. *Alternatives considered:* `freeze` (needs a Homebrew install) and a manual screenshot (can't be regenerated). The owner chose a generated image.
- `.claude/` and `.agents/` (the local OpenSpec skill files) are in `.gitignore`. Visitors don't need them, and `openspec/` is committed as the record of the spec-driven work.

## Risks / Trade-offs

- [Position metadata in `fast-xml-parser` behaves differently from what's expected] → Fallback line scan, which is safe under the one-element-per-line rule. Tests pin exact line numbers in every fixture.
- [`maxLength` counts characters, but a Japanese character is visually wider than a Latin one] → This is documented in the README as a character limit, not a width limit. A width-aware check is out of scope.
- [Substring matching of approved forms can give a false pass, for example "giro" inside "Re-giro"] → Accepted, as today, because whole-word matching fails for Japanese and inflected forms. The planned forbidden-variants change will close most of this gap.
- [The termbase's approved forms in nine languages contain a linguistic mistake] → The owner reviews them before publishing (task 2.3).
- [The screenshot drifts from the real output] → The example's output is pinned by an end-to-end test. Regenerate the image with `npm run report:svg` whenever that test's expectations change.

## Migration Plan

There are no outside users. The owner's old files in the previous format are not migrated. After the change is implemented, create the empty public repo `tech-doccos/string-validator`, push `main`, and confirm the first CI run is green before the portfolio links to it.
