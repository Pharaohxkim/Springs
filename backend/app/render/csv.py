import csv
from io import StringIO, BytesIO

import pandas as pd


def render_csv_from_rows(
    columns: list[dict], rows: list[dict]
) -> bytes:
    """Simple CSV from pre-shaped rows (matches the client's CSV export)."""
    buf = StringIO()
    writer = csv.writer(buf, quoting=csv.QUOTE_MINIMAL)
    writer.writerow([c["label"] for c in columns])
    for row in rows:
        writer.writerow([row.get(c["key"], "") for c in columns])
    # UTF-8 BOM
    return b"\xef\xbb\xbf" + buf.getvalue().encode("utf-8")


def parse_csv_bytes(data: bytes) -> pd.DataFrame:
    """Parse CSV bytes into a DataFrame with string columns (leading zeros preserved)."""
    return pd.read_csv(
        BytesIO(data),
        dtype=str,
        keep_default_na=False,
        na_values=[],
    )