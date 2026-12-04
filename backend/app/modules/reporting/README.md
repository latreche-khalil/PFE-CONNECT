# Reporting Utilities

This directory contains reusable utility functions extracted from the main reporting router.

## Files

### csv_utils.py
CSV parsing and formatting utilities:
- **parse_csv_rows()** - Parse CSV with BOM handling and auto-delimiter detection
- **split_list_field()** - Split comma/pipe-separated strings
- **clean_name()** - Remove markers and clean names

### excel_utils.py
Excel/XLSX styling and formatting utilities:
- **style_xlsx_sheet()** - Apply university branding to Excel sheets
- Includes freeze panes, auto-filter, zebra striping, semantic colors

## Usage

\\\python
from app.modules.reporting.csv_utils import parse_csv_rows, clean_name
from app.modules.reporting.excel_utils import style_xlsx_sheet

# Parse CSV
rows = parse_csv_rows(csv_content)

# Clean names
clean = clean_name("Dr. Ahmed [Fictif]")  # "Dr. Ahmed"

# Style Excel sheet
style_xlsx_sheet(
    ws,
    title_text="Report Title",
    subtitle_text="Subtitle",
    headers=["Col1", "Col2"],
    rows=data_rows,
    col_widths=[20, 30]
)
\\\

## Benefits

- ✅ Reusable across multiple endpoints
- ✅ Easier to test in isolation
- ✅ Single source of truth for styling
- ✅ Reduces code duplication
