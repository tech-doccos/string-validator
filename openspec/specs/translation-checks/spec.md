# translation-checks Specification

## Purpose

Defines the checks the validator applies to each language's text inside a string: completeness, placeholders, length, spacing and terminology. The point is to catch translation mistakes that are easy to make by hand or with tools and hard to spot by eye.

## Requirements

### Requirement: Every string has its source text
Each `<string>` SHALL contain a `<text>` in the declared source language. If it doesn't, the validator SHALL report an error and skip the comparison checks for that string's translations.

#### Scenario: Source text missing
- **WHEN** `bonus.free_spins.won` has German and Spanish texts but no English text, and the source is `en`
- **THEN** the report has one error saying the string has no `en` text

### Requirement: Every configured language is present
For each string, every configured language other than the source SHALL have a `<text>`. A missing language is an error, reported once per string and language.

#### Scenario: Turkish missing
- **WHEN** `ui.autoplay` has texts for nine languages but not `tr`
- **THEN** the report has an error for `ui.autoplay` saying the `tr` translation is missing

### Requirement: Translations are not empty
A translation SHALL NOT be empty or whitespace only when its source text is not empty. An empty translation is an error, and the other checks on that text are skipped.

#### Scenario: Empty Japanese text
- **WHEN** the `ja` text of `rules.disclaimer` is empty
- **THEN** the report has one error saying the translation is empty, and no placeholder or term errors for that text

### Requirement: Placeholder names are allowed
Every placeholder (a name in curly braces, such as `{count}`) in any text, including the source, SHALL use a configured placeholder name. Any other name is an error.

#### Scenario: Misspelled placeholder
- **WHEN** a text contains `{cuont}` and `cuont` isn't configured
- **THEN** the report has an error naming `{cuont}` and the allowed names

### Requirement: Placeholders match the source
Each translation SHALL contain exactly the same placeholders as the source text, each the same number of times. A missing, extra or renamed placeholder is an error.

#### Scenario: Placeholder dropped
- **WHEN** the source is "You won {count} Free Spins!" and the Polish text has no `{count}`
- **THEN** the report has an error saying `{count}` is missing

#### Scenario: Placeholder renamed
- **WHEN** the source has `{amount}` and the French text has `{montant}`
- **THEN** the report has an error saying `{amount}` is missing and `{montant}` is not in the source

### Requirement: Text fits its maxLength
When a string has a valid `maxLength`, every text in it, in any language, SHALL be no longer than that number of characters. Length counts characters as a reader sees them, so one Japanese character or one accented letter counts as one. A longer text is an error that gives both the length and the limit.

#### Scenario: German button too long
- **WHEN** `ui.buy_bonus` has `maxLength="12"` and its German text is "Bonus kaufen jetzt" (18 characters)
- **THEN** the report has an error saying the text is 18 characters and the limit is 12

#### Scenario: Japanese within limit
- **WHEN** `ui.spin` has `maxLength="10"` and its Japanese text is "スピン"
- **THEN** no length finding is reported, because the text is 3 characters

### Requirement: No leading or trailing spaces
A text in any language that starts or ends with whitespace SHALL get a warning, because it can affect alignment and line wrapping.

#### Scenario: Trailing space
- **WHEN** the Italian text of `ui.bet` is "Puntata " with a trailing space
- **THEN** the report has a warning for that text

### Requirement: Termbase terms use the approved translation
When a source text contains a termbase term as a whole word (in any letter case), each translation SHALL contain one of that term's approved forms for its language (in any letter case). If it doesn't, the validator reports an error that names the approved forms. When the termbase has no approved form for a language, the validator SHALL add one note instead of an error.

#### Scenario: Unapproved Spanish term
- **WHEN** the source text contains "Spin", the approved Spanish form is "Giro", and the Spanish text uses "Tirada"
- **THEN** the report has an error saying "Spin" must be translated as "Giro"

#### Scenario: No approved form yet
- **WHEN** the source contains "Respin" and the termbase has no `tr` form for it
- **THEN** the report has one note saying "Respin" has no approved `tr` translation, however many strings use it

### Requirement: Do-not-translate terms stay unchanged
When a source text contains a do-not-translate term as a whole word (matched exactly, including letter case), each translation SHALL contain that term exactly as written, also as a whole word. Otherwise the validator reports an error.

#### Scenario: Term kept next to Japanese text
- **WHEN** the source contains "GRAND" and the Japanese text is "GRANDジャックポット"
- **THEN** no finding is reported, because "GRAND" stands as its own word next to non-Latin characters

#### Scenario: Term absorbed into a longer word
- **WHEN** the source contains "GRAND" and the French text has "GRANDIOSE" but not "GRAND" on its own
- **THEN** the report has an error saying "GRAND" must stay unchanged

#### Scenario: Jackpot name missing
- **WHEN** the source contains "GRAND" and the German text says "GROSS"
- **THEN** the report has an error saying "GRAND" must stay unchanged
