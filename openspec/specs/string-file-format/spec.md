# string-file-format Specification

## Purpose

Defines the multilingual XML string file the validator accepts (one file per game, every string in every language) and the checks that apply to the file as a whole, before any language is compared with the source.

## Requirements

### Requirement: Validator accepts a file or a folder of XML files
The validator SHALL take one target: a `.xml` file, or a folder, in which case it checks every `.xml` file directly inside it, in name order. Any other target SHALL end the run with exit code 2 and a usage message.

#### Scenario: Single game file
- **WHEN** the target is `examples/star-harbor/strings.xml`
- **THEN** that file is checked and the report covers it

#### Scenario: Folder of games
- **WHEN** the target is a folder holding `comet.xml`, `harbor.xml` and `notes.txt`
- **THEN** `comet.xml` and `harbor.xml` are checked in that order and `notes.txt` is ignored

#### Scenario: Unsupported target
- **WHEN** the target is a `.json` file, a missing path or a folder with no `.xml` files
- **THEN** the run prints a usage message and exits with code 2

### Requirement: File is well-formed XML
The validator SHALL report an error, with its line number, when the file is not well-formed XML. A file that isn't well-formed SHALL get no further checks.

#### Scenario: Missing closing tag
- **WHEN** a `<text>` element on line 12 is never closed
- **THEN** the report has one error for that file saying it isn't well-formed XML, with the line the parser reports

### Requirement: Root declares the source language
The root element SHALL be `<strings>` with a `source` attribute naming one of the configured languages. Otherwise the validator SHALL report an error and skip the language checks for that file.

#### Scenario: Source attribute missing
- **WHEN** the root is `<strings game="star-harbor">` with no `source`
- **THEN** the report has an error saying the source language is not declared

#### Scenario: Source not configured
- **WHEN** the root says `source="nl"` and `nl` isn't a configured language
- **THEN** the report has an error naming `nl` and the configured languages

### Requirement: Every string has a valid, unique key
Each `<string>` SHALL have a `key` that matches the configured key pattern (by default, lowercase words joined by dots, such as `ui.spin`). No key SHALL appear twice in a file. A broken or repeated key is an error.

#### Scenario: Key with the wrong shape
- **WHEN** a string has `key="UI_SPIN"`
- **THEN** the report has an error saying the key doesn't match the allowed pattern

#### Scenario: Key used twice
- **WHEN** `ui.bet` appears on lines 8 and 40
- **THEN** the report has one error naming the key and both lines

#### Scenario: Key missing
- **WHEN** a `<string>` has no `key` attribute
- **THEN** the report has an error for that line saying the string has no key

### Requirement: maxLength is a positive whole number
When a `<string>` has a `maxLength` attribute, its value SHALL be a whole number greater than zero. Any other value is an error, and that string's length check is skipped.

#### Scenario: Invalid value
- **WHEN** a string has `maxLength="ten"` or `maxLength="0"`
- **THEN** the report has an error saying maxLength must be a whole number greater than zero

### Requirement: Each language appears once per string
Each `<text>` SHALL have a `lang` attribute. A language SHALL appear at most once inside one `<string>`. A missing or repeated `lang` is an error. A `lang` that isn't in the configured language list is a warning, and that text gets no other checks.

#### Scenario: Language repeated
- **WHEN** a string has two `<text lang="de">` elements
- **THEN** the report has an error naming the key, `de` and both lines

#### Scenario: Language not configured
- **WHEN** a string has `<text lang="nl">` and `nl` isn't configured
- **THEN** the report has a warning saying `nl` isn't a configured language

### Requirement: Findings carry line numbers
Every finding about an element SHALL give the line where that element starts in the file. This requires one `<text>` per line, which is a documented rule of the format.

#### Scenario: Finding on a translation
- **WHEN** the German text of `ui.spin` starts on line 6
- **THEN** every finding about that text gives line 6
