"""Excel/XLSX styling and formatting utilities."""
from typing import Any, List, Optional, Set

from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter


def sanitize_spreadsheet_cell(value: Any) -> Any:
    """Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) on untrusted text cells."""
    if not isinstance(value, str) or not value:
        return value
    stripped = value.lstrip(" \t\r\n")
    if stripped and stripped[0] in ("=", "+", "-", "@") or value[0] in ("\t", "\r"):
        return f"'{value}"
    return value


def style_xlsx_sheet(
    ws,
    title_text: str,
    subtitle_text: str,
    headers: List[str],
    rows: List[List],
    col_widths: List[int],
    center_cols: Optional[Set[int]] = None,
    totals_row: Optional[List] = None,
) -> None:
    """Apply clean official university styling to an openpyxl worksheet.
    
    Args:
        ws: openpyxl worksheet object
        title_text: Main title for row 1
        subtitle_text: Subtitle/summary for row 2
        headers: Column headers for row 3
        rows: Data rows starting at row 4
        col_widths: Width for each column
        center_cols: Set of column indices to center-align (1-indexed)
        totals_row: Optional totals row to append at bottom
    """
    n_cols = len(headers)
    last_col = get_column_letter(n_cols)
    center_cols = center_cols or set()

    # Color palette
    navy_fill = PatternFill("solid", fgColor="374A67")
    sub_fill = PatternFill("solid", fgColor="EFF6FF")
    head_fill = PatternFill("solid", fgColor="3B4C66")
    zebra_fill = PatternFill("solid", fgColor="F4F7FA")
    white_fill = PatternFill("solid", fgColor="FFFFFF")
    total_fill = PatternFill("solid", fgColor="E2E8F0")
    green_fill = PatternFill("solid", fgColor="DCFCE7")
    amber_fill = PatternFill("solid", fgColor="FEF3C7")
    blue_fill = PatternFill("solid", fgColor="DBEAFE")
    purple_fill = PatternFill("solid", fgColor="EDE9FE")

    thin_side = Side(style="thin", color="CBD5E1")
    border = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)

    # Row 1: Title banner
    ws.merge_cells(f"A1:{last_col}1")
    c1 = ws["A1"]
    c1.value = title_text
    c1.font = Font(name="Calibri", size=13, bold=True, color="FFFFFF")
    c1.fill = navy_fill
    c1.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[1].height = 30

    # Row 2: Subtitle summary
    ws.merge_cells(f"A2:{last_col}2")
    c2 = ws["A2"]
    c2.value = subtitle_text
    c2.font = Font(name="Calibri", size=10, italic=True, color="1E3A5F")
    c2.fill = sub_fill
    c2.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[2].height = 22

    # Row 3: Column headers
    ws.row_dimensions[3].height = 26
    for idx, h in enumerate(headers, 1):
        cell = ws.cell(row=3, column=idx, value=h)
        cell.font = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
        cell.fill = head_fill
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = border

    # Data rows starting at row 4
    for r_offset, row_vals in enumerate(rows):
        excel_row = 4 + r_offset
        row_fill = zebra_fill if r_offset % 2 == 1 else white_fill
        ws.row_dimensions[excel_row].height = 24
        
        for c_idx, val in enumerate(row_vals, 1):
            cell = ws.cell(row=excel_row, column=c_idx, value=sanitize_spreadsheet_cell(val))
            cell.font = Font(name="Calibri", size=10, color="1E293B")
            cell.fill = row_fill
            cell.border = border
            cell.alignment = Alignment(
                horizontal="center" if c_idx in center_cols else "left",
                vertical="center",
                wrap_text=True,
            )
            
            # Semantic highlighting
            if val == "Licence 3":
                cell.fill = blue_fill
                cell.font = Font(name="Calibri", size=10, bold=True, color="1D4ED8")
            elif val == "Master 2":
                cell.fill = purple_fill
                cell.font = Font(name="Calibri", size=10, bold=True, color="5B21B6")
            elif val == "Oui":
                cell.fill = green_fill
                cell.font = Font(name="Calibri", size=10, bold=True, color="166534")
            elif val == "En attente":
                cell.fill = amber_fill
                cell.font = Font(name="Calibri", size=10, color="92400E")

    # Totals row
    if totals_row:
        tot_r = 4 + len(rows)
        ws.row_dimensions[tot_r].height = 25
        for c_idx, val in enumerate(totals_row, 1):
            cell = ws.cell(row=tot_r, column=c_idx, value=val)
            cell.font = Font(name="Calibri", size=10, bold=True, color="0F172A")
            cell.fill = total_fill
            cell.border = border
            cell.alignment = Alignment(
                horizontal="center" if c_idx in center_cols else "left",
                vertical="center",
            )

    # Set column widths
    for idx, w in enumerate(col_widths, 1):
        ws.column_dimensions[get_column_letter(idx)].width = w

    # Freeze header and add AutoFilter
    ws.freeze_panes = "A4"
    last_data_row = max(3, 3 + len(rows))
    ws.auto_filter.ref = f"A3:{last_col}{last_data_row}"
    ws.views.sheetView[0].showGridLines = True
