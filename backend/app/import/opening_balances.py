from app.db import get_client
from app.imports.registry import register


class OpeningBalancesImport:
    kind = "opening_balances"
    label = "Opening balances"
    description = "Set the opening balance for a batch of learners. Each row is validated before commit."
    columns = [
        {"key": "springs_id", "label": "Springs ID", "required": True},
        {"key": "amount", "label": "Amount (KES)", "required": True},
        {"key": "reason", "label": "Reason", "required": True},
    ]

    def validate_row(self, raw: dict[str, str]) -> tuple[dict | None, str | None]:
        springs_id = (raw.get("Springs ID") or raw.get("springs_id") or "").strip()
        amount_str = (raw.get("Amount (KES)") or raw.get("amount") or "").strip()
        reason = (raw.get("Reason") or raw.get("reason") or "").strip()

        if not springs_id:
            return None, "Springs ID is required"
        try:
            amount = float(amount_str.replace(",", "").replace(" ", ""))
        except ValueError:
            return None, f"Amount is not a number: {amount_str}"
        if amount == 0:
            return None, "Amount must be non-zero"
        if len(reason) < 3:
            return None, "Reason must be at least 3 characters"

        return {"springs_id": springs_id, "amount": amount, "reason": reason}, None

    def commit_row(self, parsed: dict) -> None:
        client = get_client()
        client.rpc("apply_finance_opening_balance", {"p_payload": parsed}).execute()


register(OpeningBalancesImport())