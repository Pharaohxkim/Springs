from typing import Any, Protocol

import pandas as pd
from pydantic import BaseModel


class ImportRow(BaseModel):
    row_number: int
    raw: dict[str, str]
    parsed: dict | None
    error: str | None


class ImportDefinition(Protocol):
    kind: str
    label: str
    description: str
    columns: list[dict]  # {key, label, required}

    def validate_row(self, raw: dict[str, str]) -> tuple[dict | None, str | None]:
        ...

    def commit_row(self, parsed: dict) -> None:
        ...


_REGISTRY: dict[str, ImportDefinition] = {}


def register(defn: ImportDefinition) -> None:
    _REGISTRY[defn.kind] = defn


def get(kind: str) -> ImportDefinition | None:
    return _REGISTRY.get(kind)


def preview(kind: str, df: pd.DataFrame) -> dict[str, Any]:
    defn = get(kind)
    if defn is None:
        raise ValueError(f"Unknown import kind: {kind}")

    rows: list[dict[str, Any]] = []
    for i, raw in enumerate(df.to_dict(orient="records"), start=2):
        parsed, err = defn.validate_row({k: str(v) for k, v in raw.items()})
        rows.append(
            {
                "row_number": i,
                "raw": raw,
                "parsed": parsed,
                "error": err,
            }
        )

    valid = sum(1 for r in rows if r["error"] is None)
    return {
        "total": len(rows),
        "valid": valid,
        "invalid": len(rows) - valid,
        "rows": rows,
    }


def commit(kind: str, df: pd.DataFrame) -> dict[str, Any]:
    defn = get(kind)
    if defn is None:
        raise ValueError(f"Unknown import kind: {kind}")

    committed = 0
    failed: list[dict[str, Any]] = []
    for i, raw in enumerate(df.to_dict(orient="records"), start=2):
        parsed, err = defn.validate_row({k: str(v) for k, v in raw.items()})
        if err:
            failed.append({"row_number": i, "error": err})
            continue
        try:
            defn.commit_row(parsed)  # type: ignore[arg-type]
            committed += 1
        except Exception as exc:
            failed.append({"row_number": i, "error": str(exc)})

    return {
        "total": len(df),
        "committed": committed,
        "failed": failed,
    }