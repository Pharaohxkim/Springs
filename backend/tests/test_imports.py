import pandas as pd

from app.imports import registry  # triggers registration
from app.imports.registry import preview, commit


def test_students_preview_marks_valid_and_invalid() -> None:
    df = pd.DataFrame(
        [
            {"First name": "Amara", "Last name": "Njoroge", "Date of birth (YYYY-MM-DD)": "2013-04-12", "Gender (male/female)": "female"},
            {"First name": "", "Last name": "Omondi", "Date of birth (YYYY-MM-DD)": "2012-09-05", "Gender (male/female)": "male"},
        ]
    )
    result = preview("students", df)
    assert result["total"] == 2
    assert result["valid"] == 1
    assert result["invalid"] == 1
    assert "First name" in result["rows"][1]["error"]


def test_opening_balances_rejects_zero() -> None:
    df = pd.DataFrame(
        [{"Springs ID": "SSA-STD-2026-001", "Amount (KES)": "0", "Reason": "carry-forward"}]
    )
    result = preview("opening_balances", df)
    assert result["invalid"] == 1
    assert "non-zero" in result["rows"][0]["error"]