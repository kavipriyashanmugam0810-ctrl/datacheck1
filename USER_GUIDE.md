# DataCheck user guide

## Quick start

1. Open the Dashboard.
2. Drop a CSV or Excel file on **Check a file**, or select **Browse files**. Select **Try sample data** to see an example.
3. DataCheck validates the file straight away and shows the results on the Dashboard.

## The screens

**Dashboard.** Shows the latest validation only. The tiles for records, valid, invalid, missing values and duplicates always describe that one file. **Files processed** is the only cumulative number. The quality card shows the clean percentage, a grade word, how many records are clean, the biggest problem, and a tip when duplicate values are the top issue.

| Clean records | Grade |
| --- | --- |
| 95% or more | Excellent |
| 80% to 94.9% | Good |
| 50% to 79.9% | Fair |
| Below 50% | Poor |

**Upload.** Add several CSV, XLSX or XLS files at once (up to 25 MB each). The table lists each file's type, size, rows by columns and worksheets. **Use** picks the file to check, **Remove** deletes one, **Clear all** empties the list.

**Data preview.** Shows 10, 25, 50 or 100 rows with spreadsheet row numbers (the header is row 1). For Excel files with several worksheets, pick the worksheet here. DataCheck starts on the first worksheet that has data.

**Validate.** Switch each check on or off. Under *Columns that should have unique values*, tick columns such as ID or email and untick columns that are meant to repeat, such as country or plan. Select **Run validation**.

**Results.** Shows valid and invalid records, total issues and a bar for each category. The detail table lists row, column, issue, value and detail, 50 per page. Search by any text, filter by category, or select **Reset**.

**Reports.**

- **Issues CSV:** one line per issue.
- **Excel report:** a Summary sheet and an Issues sheet.
- **Summary CSV:** the headline numbers and a count per category.
- **Session history:** every file validated since you opened the tab. **Clear history** empties it.

## How files are read

- CSV delimiters (comma, semicolon, tab, pipe), quoted values, doubled quotes, Windows line endings and a leading byte-order mark are handled automatically.
- Blank column names become *Column 3* and so on. Repeated names become *Name (2)*.
- Email, phone and date checks apply to columns whose names suggest them, such as *Email*, *Mobile* or *Signup date*.
- A column with no values is reported once as an empty column instead of one missing-value issue per row.

## New validation

Select **New validation** (top bar or Dashboard) to clear the current file and results. Your session history stays until you clear it.

## Tips

- Dates like 05/06/2024 count as valid if either day-first or month-first reads as a real date.
- If a check flags something that is fine, switch it off or untick the column.
- Nothing leaves your device. Closing the tab clears everything except your theme choice.
