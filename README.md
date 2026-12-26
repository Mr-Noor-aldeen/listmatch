# Compare two lists

> Part of a set of small tools for spreadsheet files: https://mr-noor-aldeen.github.io/csv-tools/

Two lists of the same thing that should match and do not: the emails you sent and the emails they have, the product codes in the export and the product codes in the catalogue. Comparing them by eye is how a missing row goes unnoticed for a month.

https://mr-noor-aldeen.github.io/listmatch/

## What it does

- Two lists, each either a column of the loaded file or values pasted in (lines, commas or semicolons).
- Three answers: in both, only in the first, only in the second.
- Case and stray spaces are ignored unless you turn that off; several spaces can be collapsed into one.
- Repeats are counted rather than listed twice, and the count of repeats is reported per list.
- The order follows the first list, so the result reads like the file you started with.
- Blank lines are ignored on both sides, and a number and the same number written as text are the same value.
- The download is one CSV with the three sections, so the answer can go into a sheet or an email.

## What it does not do

It does not do a fuzzy match. `ana@example.com` and `ana@exmaple.com` are two different values, and no amount of comparing will tell you which one is the typo. It compares the text, with the normalisation you chose and no more.

## Runs offline

One page, two scripts, no dependencies, no network calls. Open `index.html` from disk and it works.

## Checks

```
node test.js
```

Twenty-three checks: the three answers, the counts, case folding on and off, surrounding spaces, collapsed inner spaces, repeats counted once with a duplicate count, blank lines ignored, two empty lists, order following the first list, numbers against text, reading a column out of a parsed file, splitting a pasted list, the three-section CSV, CSV quoting, and semicolon files, plus Arabic names that differ only in their vowel marks, a tatweel or the spelling of alef, ya or ta marbuta, which count as one entry when that box is ticked.
