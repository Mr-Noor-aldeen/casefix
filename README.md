# Change case in a CSV

> Part of a set of small tools for spreadsheet files: https://mr-noor-aldeen.github.io/csv-tools/

Changing case looks like the simplest operation in a spreadsheet until a list of names goes through it and comes back as `O'brien` and `Mcdonald`.

https://mr-noor-aldeen.github.io/casefix/

## What it does

- **UPPER CASE** and **lower case**: the plain conversions, useful for codes and email columns.
- **Title Case**: first letter of each word capitalised, the rest lowered.
  - `O'Brien` and `D'Angelo` keep both parts.
  - `Anne-Marie` and `Jean-Luc` keep both parts of a hyphenated name.
  - `McDonald` and `MacLeod` get the prefix handled (see the limitation below).
  - Small words (`the`, `of`, `and`, `for`, `in`, `at` and the rest) stay lower after the first word, unless you tick the box.
- **Sentence case**: first letter of each sentence, everything else lower.
- Multi-line cells are handled line by line.
- Every change is listed with the row, column, before and after.
- The header row is never rewritten, and the file you loaded is never modified in place.

## The limitation, said plainly

The `Mac` rule capitalises the letter after the prefix, so `macloed` becomes `MacLoed`, not `MacLeod`. There is no way to know from the text alone. The preview shows every change, so names like that are visible before you download. The same goes for particles: `van der Berg` comes out as `Van der Berg`, because the tool cannot tell a surname particle from an ordinary word.

## Runs offline

One page, two scripts, no dependencies, no network calls. Open `index.html` from disk and it works.

## Checks

```
node test.js
```

Twenty-six checks: upper and lower, title case with small words kept and capitalised, apostrophes, hyphens, the Mc and Mac prefixes, extra spaces preserved, multi-line cells, sentence case, empty and null cells, one column versus every column, the header left alone, an already-correct cell not counted, empty cells skipped, the before-and-after record, the changed-row count, the input left untouched, CSV quoting, and semicolon files.
