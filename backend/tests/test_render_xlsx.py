from openpyxl import load_workbook
from io import BytesIO

from app.render.models import RenderXlsxParams
from app.render.xlsx import render_xlsx

BRANDING = {"school_name": "Suzzie Springs Academy"}


def test_xlsx_has_header_and_rows() -> None:
    params = RenderXlsxParams(
        sheetName="Students",
        columns=[
            {"key": "admission", "label": "Admission"},
            {"key": "name", "label": "Name"},
            {"key": "balance", "label": "Balance", "format": "currency"},
        ],
        rows=[
            {"admission": "SSA-STD-2026-001", "name": "Amara", "balance": 12400},
            {"admission": "SSA-STD-2026-002", "name": "Brian", "balance": 0},
        ],
    )
    data = render_xlsx(params, BRANDING)
    wb = load_workbook(BytesIO(data))
    ws = wb.active

    assert ws.title == "Students"
    assert ws.cell(1, 1).value == "Suzzie Springs Academy"
    assert ws.cell(2, 1).value == "Admission"
    assert ws.cell(3, 1).value == "SSA-STD-2026-001"
    assert ws.cell(3, 3).value == 12400