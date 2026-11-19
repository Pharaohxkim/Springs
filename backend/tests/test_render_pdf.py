from app.render.models import DocumentModel
from app.render.pdf import render_pdf

BRANDING = {
    "school_name": "Suzzie Springs Academy",
    "address": "P.O. Box 1234, Nairobi",
    "phone": "+254 700 000 000",
    "email": "admin@suzzie.springs",
    "motto": "Knowledge · Discipline · Service",
    "crest_url": None,
    "watermark_url": None,
    "signature_primary_url": None,
    "signature_secondary_url": None,
}


def test_renders_minimal_document() -> None:
    doc = DocumentModel(
        title="Tax Invoice",
        reference="SSA-INV-2026-0001",
        blocks=[
            {"type": "paragraph", "text": "Thank you."},
            {
                "type": "table",
                "columns": [
                    {"key": "date", "label": "Date"},
                    {"key": "amount", "label": "Amount", "align": "right", "mono": True},
                ],
                "rows": [["2026-09-01", "25,000"]],
                "footerRow": ["", "25,000"],
                "totalRow": True,
            },
            {"type": "signature", "label": "Bursar", "name": "J. Mwangi"},
        ],
    )
    pdf = render_pdf(doc, BRANDING)
    assert pdf.startswith(b"%PDF")
    assert len(pdf) > 1000  # non-trivial render


def test_renders_all_block_types() -> None:
    doc = DocumentModel(
        title="Test",
        blocks=[
            {"type": "heading", "level": 2, "text": "Heading"},
            {"type": "kv", "items": [{"label": "Name", "value": "Amara"}, {"label": "Balance", "value": "KES 11,000", "mono": True}]},
            {"type": "divider"},
            {"type": "spacer", "height": 20},
            {"type": "page-break"},
            {"type": "paragraph", "text": "After break", "emphasis": "muted"},
        ],
    )
    pdf = render_pdf(doc, BRANDING)
    assert pdf.startswith(b"%PDF")