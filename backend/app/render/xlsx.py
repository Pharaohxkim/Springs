from io import BytesIO

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from app.render.models import RenderXlsxParams

PAPER = "FFFAF7F0"
PETROL = "FF1F3A38"
BRASS = "FFA87537"
INK = "FF1A1714"
INK_MUTED = "FF5C554B"
LINE = "FFD8CFBE"


def render_xlsx(params: RenderXlsxParams, branding: dict) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = params.sheetName[:31]  # Excel limit

    # Header band
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=max(len(params.columns), 1))
    header_cell = ws.cell(row=1, column=1, value=branding.get("school_name", "Suzzie Springs Academy"))
    header_cell.font = Font(name="Calibri", size=14, bold=True, color=PETROL)
    header_cell.fill = PatternFill("solid", fgColor=PAPER)
    header_cell.alignment = Alignment(vertical="center")
    ws.row_dimensions[1].height = 26

    # Column headers
    for idx, col in enumerate(params.columns, start=1):
        cell = ws.cell(row=2, column=idx, value=col.label)
        cell.font = Font(name="Calibri", size=10, bold=True, color=PETROL)
        cell.fill = PatternFill("solid", fgColor=PAPER)
        cell.alignment = Alignment(horizontal="left" if col.align != "right" else "right", vertical="center")
        bottom = Border(bottom=Side(style="thin", color=BRASS))
        cell.border = bottom

    # Rows
    for r_idx, row in enumerate(params.rows, start=3):
        for c_idx, col in enumerate(params.columns, start=1):
            value = row.get(col.key)
            cell = ws.cell(row=r_idx, column=c_idx, value=value)
            cell.font = Font(name="Calibri", size=10, color=INK)
            align = "right" if col.format in ("number", "currency") else "left"
            cell.alignment = Alignment(horizontal=align, vertical="center")
            if col.format == "currency" and isinstance(value, (int, float)):
                cell.number_format = '#,##0.00'
            elif col.format == "number" and isinstance(value, (int, float)):
                cell.number_format = '#,##0'
            # Zebra striping
            if (r_idx - 3) % 2 == 1:
                cell.fill = PatternFill("solid", fgColor="FFF5EFE3")

    # Column widths
    for idx, col in enumerate(params.columns, start=1):
        width = col.width if col.width else 15
        ws.column_dimensions[get_column_letter(idx)].width = max(width / 7, 10)

    # Freeze header
    ws.freeze_panes = "A3"

    buf = BytesIO()
    wb.save(buf)
    return buf.getvalue()