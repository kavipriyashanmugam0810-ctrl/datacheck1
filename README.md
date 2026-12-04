# DataCheck – data validation system

DataCheck finds missing values, duplicate records and badly formatted data in CSV and Excel files. It is a static website: everything runs in your browser, nothing is uploaded, and there is no backend, no build step and no API key.

## What it checks

| Check | What it finds |
| --- | --- |
| Missing values | Empty or whitespace-only cells |
| Duplicate rows | Rows that repeat every value of an earlier row |
| Duplicate values | Repeated values in the columns you tick (for example ID or email) |
| Invalid emails | Bad addresses in columns with *email* in the name |
| Invalid phones | Numbers without 7 to 15 digits, or with letters, in phone-like columns |
| Invalid dates | Anything that is not a real date in YYYY-MM-DD, DD/MM/YYYY or MM/DD/YYYY (2024-02-30 is rejected) |
| Empty columns | Columns with no values at all |
| Inconsistent formats | Values shaped differently from the rest of a column (needs 5 or more values and a 70% dominant pattern) |

Every check can be switched on or off on the Validate screen.

## Screens

Dashboard, Upload, Data preview, Validate, Results, Reports. A day and dark theme toggle follows your system setting by default and remembers your choice.

## Run it

- **Locally:** unzip and double-click `index.html`. It works from `file://`.
- **Online:** follow `GITHUB_DEPLOYMENT_GUIDE.md` to publish on GitHub Pages.

CSV files work with no internet connection. Excel files (XLSX, XLS) need the SheetJS library, which loads from the cdnjs CDN, so the first load needs a connection.

## Files

All files sit in one flat folder. `index.html` references plain file names only.

| File | Purpose |
| --- | --- |
| `index.html` | Page structure |
| `style.css`, `dashboard.css`, `responsive.css` | Base styles, dashboard styles, responsive and reduced-motion rules |
| `theme.js` | Shared state, helpers, theme, toasts, spinner |
| `validation.js` | CSV parser, header cleanup, every validation rule |
| `upload.js` | File intake, Excel reading, sample data, file table, preview |
| `reports.js` | Issues CSV, Excel report, summary CSV, session history |
| `dashboard.js` | Tiles, donut chart, category bars, activity |
| `app.js` | Navigation, Validate and Results screens, event wiring |
| `favicon.svg`, `LICENSE` | Icon and MIT licence |

All code shares one global object, `window.DC`. Scripts are plain `<script>` tags, loaded in this order: SheetJS, `validation.js`, `upload.js`, `reports.js`, `dashboard.js`, `app.js` (`theme.js` loads first, in the head).

## Privacy and limits

- Files are read in memory and never leave your device. History lasts until you close the tab.
- Maximum file size is 25 MB per file.
- Column checks for email, phone and date are chosen by column name. Rename a column if DataCheck misses it.
- CSV reports start with a byte-order mark so Excel opens accents correctly, and any cell beginning with `=`, `+`, `-` or `@` gets a leading `'` so spreadsheets never run it as a formula.

## Licence

MIT. See `LICENSE`.
