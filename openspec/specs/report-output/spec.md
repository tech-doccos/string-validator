# report-output Specification

## Purpose

Defines how the validator presents its findings. A person reading the terminal should see quickly which languages have problems and how serious they are. A script or CI step should still be able to read every finding from the plain-text output.

## Requirements

### Requirement: Findings are grouped by file and language
For each checked file, the report SHALL first show a group for findings that concern the whole file or a string as a whole (structure, keys, missing source text), then one group per configured language, with the source language first and the rest in configuration order. Each group SHALL have a header naming the file and, for language groups, the language code, followed by that group's error and warning counts. Inside a group, findings SHALL appear in line order.

#### Scenario: Problems in two languages
- **WHEN** a check of `strings.xml` finds 2 errors in `de` and 1 error and 1 warning in `es`
- **THEN** the `de` group header shows "2 errors" followed by its two findings
- **AND** the `es` group header shows "1 error, 1 warning" followed by its two findings

#### Scenario: Structure problem
- **WHEN** a key is used twice in `strings.xml`
- **THEN** that finding appears in the file group, before any language group

### Requirement: Every language is listed
The report SHALL show a header for every configured language of every checked file, including languages with no findings, which SHALL be marked as having no problems. The file group SHALL be shown only when it has findings.

#### Scenario: Clean languages
- **WHEN** a check finds problems only in `de` and `pl`
- **THEN** the other eight languages each appear with a header marked as having no problems

#### Scenario: File that isn't well-formed
- **WHEN** a file isn't well-formed XML, so no language checks run
- **THEN** the report shows the file group with the XML error and no language headers for that file

### Requirement: Finding lines keep a machine-readable form
Each finding SHALL be printed on one line in the form `SEVERITY location lang [key]  message`, where:
- `SEVERITY` is `ERROR` or `WARNING`.
- `location` is the file path as passed to the command, followed by `:line`.
- `lang` and `[key]` are left out when the finding doesn't concern a language or a key.

No other line in the report SHALL start with `ERROR`, `WARNING` or `NOTE`.

#### Scenario: Script extracts findings
- **WHEN** a script keeps only the report lines that start with `ERROR` or `WARNING`
- **THEN** it gets exactly one line per finding, each with its file, line, and (where relevant) language and key

#### Scenario: Location stays clickable
- **WHEN** the German text of `ui.spin` on line 6 of `examples/star-harbor/strings.xml` has a finding
- **THEN** its line contains `examples/star-harbor/strings.xml:6 de [ui.spin]`

### Requirement: Notes follow the findings
Notes, which are things a person should know that aren't errors, SHALL appear after all groups. Each note SHALL be on its own line starting with `NOTE`, and each distinct note SHALL appear once.

#### Scenario: Term with no approved translation
- **WHEN** several strings use "Respin" and the termbase has no approved `tr` form for it
- **THEN** one `NOTE` line about "Respin" and `tr` appears after the last group

### Requirement: Overall summary is the last line
The last line of the report SHALL give the total number of errors and warnings in the form `N errors, M warnings.`, using the singular for a count of one.

#### Scenario: Mixed totals
- **WHEN** a check finds 6 errors and 1 warning in total
- **THEN** the last line of the report is `6 errors, 1 warning.`

### Requirement: Color only on an interactive terminal
The report SHALL use color only when standard output is an interactive terminal and the `NO_COLOR` environment variable is not set. A non-empty `FORCE_COLOR` (other than `0`) SHALL turn color on even when the output isn't a terminal. When color is off, the output SHALL contain no ANSI escape codes.

#### Scenario: Output piped or run in CI
- **WHEN** the report is piped to a file or another command, and `FORCE_COLOR` is not set
- **THEN** the output contains no ANSI escape codes

#### Scenario: User opts out of color
- **WHEN** the command runs in an interactive terminal with `NO_COLOR=1`
- **THEN** the output contains no ANSI escape codes

#### Scenario: Forced color for a screenshot
- **WHEN** the command runs with `FORCE_COLOR=1` and its output is redirected to a file
- **THEN** the output contains ANSI color codes

### Requirement: Severity is visible at a glance
When color is on, errors, warnings, notes and the overall summary SHALL each be colored so that a reader can tell their severity apart without reading the label. The summary SHALL use the error color when there is at least one error, and a success color when there are none. Color SHALL never be the only signal: the text labels stay the same.

#### Scenario: Report with errors in a terminal
- **WHEN** a check with at least one error runs in an interactive terminal
- **THEN** each `ERROR` label and the overall summary appear in the error color, and each `WARNING` label appears in a different color

#### Scenario: Clean report in a terminal
- **WHEN** a check with no errors and no warnings runs in an interactive terminal
- **THEN** the summary `0 errors, 0 warnings.` appears in the success color
