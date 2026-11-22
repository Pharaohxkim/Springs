from app.db import get_client
from app.imports.registry import register


class StudentsImport:
    kind = "students"
    label = "Students"
    description = "Bulk import student admissions. Each row is validated before commit."
    columns = [
        {"key": "first_name", "label": "First name", "required": True},
        {"key": "last_name", "label": "Last name", "required": True},
        {"key": "other_names", "label": "Other names", "required": False},
        {"key": "date_of_birth", "label": "Date of birth (YYYY-MM-DD)", "required": True},
        {"key": "gender", "label": "Gender (male/female)", "required": True},
        {"key": "admission_number", "label": "Admission number", "required": False},
    ]

    def validate_row(self, raw: dict[str, str]) -> tuple[dict | None, str | None]:
        first = (raw.get("First name") or raw.get("first_name") or "").strip()
        last = (raw.get("Last name") or raw.get("last_name") or "").strip()
        other = (raw.get("Other names") or raw.get("other_names") or "").strip()
        dob = (raw.get("Date of birth (YYYY-MM-DD)") or raw.get("date_of_birth") or "").strip()
        gender = (raw.get("Gender (male/female)") or raw.get("gender") or "").strip().lower()
        admission = (raw.get("Admission number") or raw.get("admission_number") or "").strip()

        if not first:
            return None, "First name is required"
        if not last:
            return None, "Last name is required"
        if not dob:
            return None, "Date of birth is required"
        if gender not in ("male", "female"):
            return None, "Gender must be male or female"

        return {
            "first_name": first,
            "last_name": last,
            "other_names": other,
            "date_of_birth": dob,
            "gender": gender,
            "admission_number": admission or None,
        }, None

    def commit_row(self, parsed: dict) -> None:
        client = get_client()
        client.rpc("people_create_student", {"p_payload": parsed}).execute()


register(StudentsImport())