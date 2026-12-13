# Test fixtures

All text in these files was written for this project.

| File | What it is | Expected result |
|---|---|---|
| `clean.xml` | Six strings in all 10 configured languages, with placeholders, termbase terms, a do-not-translate term, `maxLength` and an `&amp;` entity | 0 errors, 0 warnings |
| `planted.xml` | One planted problem per string (see the table below). Check it with `four-languages.config.json` | 15 errors, 2 warnings, 1 note |
| `broken.xml` | A `<text>` that is never closed | 1 error on line 6, no language checks |
| `no-source.xml` | `<strings>` without a `source` attribute | 1 error on line 2, no language checks |
| `games/` | Two small games for folder mode (`comet.xml` is clean, `harbor.xml` misses one Turkish text) and a `notes.txt` that must be ignored | 1 error |
| `four-languages.config.json` | The default rules, with en, de, es and tr only | — |

## Planted problems in `planted.xml`

| Line | Key | Problem | Expected finding |
|---|---|---|---|
| 4 | `UI_SPIN` | Key in the wrong shape | Error (key pattern) |
| 10 | `ui.bet` | Key used again on line 16 | Error (duplicate key) |
| 22 | — | `<string>` without a key | Error (key missing) |
| 28 | `ui.menu` | `maxLength="ten"` | Error (maxLength value) |
| 39 | `ui.info` | `<text>` without `lang` | Error (lang missing) |
| 43 | `ui.sound` | `de` appears twice (lines 43 and 46) | Error (language repeated) |
| 53 | `ui.settings` | `lang="nl"` isn't configured | Warning (unknown language) |
| 55 | `ui.turbo` | No English text | Error (source text missing) |
| 60 | `ui.history` | No Turkish text | Error (translation missing) |
| 68 | `rules.rng` | Spanish text is empty | Error (empty translation) |
| 73 | `bonus.multiplier` | German uses `{multi}` instead of `{multiplier}` | Error (placeholder name) and error (placeholders don't match) |
| 81 | `bonus.free_spins.won` | Turkish drops `{count}` | Error (placeholders don't match) |
| 85 | `ui.buy_bonus` | German text is 18 characters, the limit is 12 | Error (too long) |
| 92 | `ui.autoplay_stop` | Spanish text ends with a space | Warning (spacing) |
| 98 | `ui.spin_hint` | "Tirada" instead of the approved "Giro" | Error (termbase) |
| 101 | `bonus.respin` | The termbase has no Turkish form for "Respin" | Note in the summary |
| 109 | `jackpot.grand` | "GRAND" translated as "GROSS" | Error (do not translate) |
