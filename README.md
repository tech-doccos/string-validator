# String Validator

[![CI](https://github.com/tech-doccos/string-validator/actions/workflows/ci.yml/badge.svg)](https://github.com/tech-doccos/string-validator/actions/workflows/ci.yml)

Checks a game's UI strings in every language before they go into the game client: missing and empty translations, broken placeholders, text too long for its button, and terms that don't match the approved termbase.

## Why

On a slot studio's localisation project, the reference material for each language was a set of old agency sheets. In one language, the Spin button was translated in one game, left in English in another and transliterated in a third. All three were "approved", so every new translation copied whichever one it found first. A reviewer can miss this kind of drift across 10 languages and hundreds of strings. A script won't. This tool writes the rules down as data (one approved form per term, placeholders that must survive, length limits) and checks every string against them.

## What a report looks like

![A colored report: findings grouped by language, with errors in red and warnings in yellow](docs/report.svg)

```
$ node cli.js examples/star-harbor/strings.xml
examples/star-harbor/strings.xml  en  (no problems)

examples/star-harbor/strings.xml  de  (1 error)
ERROR   examples/star-harbor/strings.xml:64 de [ui.buy_bonus]  The text is 17 characters long, but the limit is 12.

examples/star-harbor/strings.xml  es  (1 error)
ERROR   examples/star-harbor/strings.xml:113 es [bonus.free_spins.intro]  "Free Spins" must be translated as "Giros gratis", but the approved term was not found.

examples/star-harbor/strings.xml  fr  (1 error)
ERROR   examples/star-harbor/strings.xml:162 fr [jackpot.grand.won]  "GRAND" must stay unchanged in every language, but it was not found.

examples/star-harbor/strings.xml  it  (1 warning)
WARNING examples/star-harbor/strings.xml:20 it [ui.bet]  The text starts or ends with a space. This can affect alignment and line wrapping.

examples/star-harbor/strings.xml  pt  (no problems)

examples/star-harbor/strings.xml  pl  (1 error)
ERROR   examples/star-harbor/strings.xml:129 pl [bonus.free_spins.remaining]  Placeholders don't match the source: "{count}" is missing.

examples/star-harbor/strings.xml  uk  (no problems)

examples/star-harbor/strings.xml  tr  (1 error)
ERROR   examples/star-harbor/strings.xml:39 tr [ui.autoplay]  The tr translation is missing.

examples/star-harbor/strings.xml  ja  (1 error)
ERROR   examples/star-harbor/strings.xml:216 ja [rules.disclaimer]  The translation is empty.

NOTE    "Respin" has no approved tr translation in the termbase.

6 errors, 1 warning.
```

Findings are grouped by language, and every language is listed, so you can see at a glance which ones are clean. In a terminal, the report is in color. Color turns off automatically when the output goes to a file, a pipe or CI, and when `NO_COLOR` is set. `FORCE_COLOR=1` turns it on.

Each finding is one line that starts with `ERROR` or `WARNING`, followed by `file:line`, the language and the string key. Editors can open the location directly, and scripts can filter on the first word.

## Setup

Requires Node.js 20 or later. From this folder:

```bash
npm install
```

## Check a file

```bash
node cli.js examples/star-harbor/strings.xml
```

To check several games at once, pass a folder. Every `.xml` file directly inside it is checked, in name order:

```bash
node cli.js path/to/games
```

## The file format

One XML file per game. Each `<string>` holds the same text in every language, side by side:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<strings game="star-harbor" source="en">
  <string key="ui.spin" maxLength="10">
    <text lang="en">Spin</text>
    <text lang="de">Drehen</text>
    <text lang="ja">スピン</text>
  </string>
  <string key="bonus.free_spins.intro">
    <text lang="en">{count} Free Spins awarded!</text>
    <text lang="de">{count} Freispiele gewonnen!</text>
  </string>
</strings>
```

| Element or attribute | Meaning |
|---|---|
| `<strings source="en">` | The root. `source` is the language every translation is compared with. `game` is optional and only informational. |
| `<string key="ui.spin">` | One piece of UI text. Keys are lowercase words joined by dots. |
| `maxLength="10"` | Optional. The most characters any language may use, for example on a button. |
| `<text lang="de">` | The text in one language. Put each `<text>` on its own line, so line numbers in the report are exact. |
| `{count}` | A placeholder the game fills in. Every translation must keep the source's placeholders. |

## What it checks

**Structure** (reported for the file as a whole)

| Check | Severity |
|---|---|
| The file is well-formed XML | Error |
| The root is `<strings>` with a configured `source` language | Error |
| Every string has a key in the allowed pattern, used only once | Error |
| `maxLength`, when present, is a whole number above zero | Error |
| Every text has a `lang`, and no language appears twice in one string | Error |
| Every `lang` is a configured language | Warning |

**Each language**

| Check | Severity |
|---|---|
| Every string has its source text | Error |
| Every configured language has a translation | Error |
| No translation is empty | Error |
| Placeholder names are on the allowed list | Error |
| A translation has exactly the same placeholders as the source | Error |
| No text is longer than its string's `maxLength` | Error |
| A termbase term in the source uses its approved translation | Error |
| A do-not-translate term (such as GRAND) appears unchanged | Error |
| No text starts or ends with a space | Warning |

`maxLength` counts characters as a reader sees them: "é", "ス" and an emoji each count as one. It's a character limit, not a width limit, so a Japanese text can fit the count and still look wider than an English one.

When a source string uses a termbase term that has no approved translation for a language yet, the report adds a note at the end instead of an error.

The checks don't judge style, tone or design. Those need a person.

## Exit codes

| Code | Meaning |
|---|---|
| 0 | No errors (there may be warnings) |
| 1 | At least one error |
| 2 | The command was used wrongly, or the target wasn't found or isn't an `.xml` file or a folder of them |

A build or CI step can stop on code 1.

## Changing the rules

The rules are data, not code. Edit them without touching the script:

- `validator.config.json`: `languages` (the required languages, in report order), `keyPattern` (a regular expression) and `allowedPlaceholders`.
- `termbase.json`: approved term translations and do-not-translate terms. A term's translation can be one form or a list of accepted forms, for languages where the word changes:

  ```json
  "Bet": { "de": "Einsatz", "uk": ["Ставка", "Ставку", "Ставки"] }
  ```

  Matching ignores letter case, and a form only has to appear somewhere in the translated text, because Japanese has no spaces between words and many languages change word endings. Do-not-translate terms must appear exactly as written, as a whole word.

To use different files for one run:

```bash
node cli.js examples/star-harbor/strings.xml --config validator.config.json --termbase termbase.json
```

## Tests

```bash
npm test
```

`test/fixtures/` holds a clean file, a file with one planted problem per check, and a few edge cases. Its README lists every planted problem and the finding it should produce. CI runs the tests on Node.js 20 and 22 for every push and pull request.

The report image above is generated from the real output. After a change to the example's output, regenerate it with `npm run report:svg`.

## How this was built

The behavior is specified first and the code follows. `openspec/` holds the specifications (`openspec/specs/`) and the history of each change: its proposal, design and tasks.

## Licence

MIT. See [LICENSE](LICENSE).
