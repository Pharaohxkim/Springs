from app.db import get_client
from app.imports.registry import register

VALID_GENDERS = {"male", "female", "other", "unspecified"}
VALID_RELATIONSHIPS = {"father", "mother", "guardian", "sponsor", "sibling", "other"}


def _norm_gender(raw: str) -> str:
    s = (raw or "").strip().lower()
    if s in ("m", "male", "boy"):
        return "male"
    if s in ("f", "female", "girl"):
        return "female"
    if s in ("o", "other"):
        return "other"
    if s == "" or s in ("unspecified", "unknown", "n/a"):
        return "unspecified"
    return s


def _truthy(raw: str) -> bool:
    return (raw or "").strip().lower() in ("1", "true", "yes", "y", "t")


def _pick(raw: dict, *keys: str) -> str:
    for k in keys:
        if k in raw and raw[k] is not None:
            v = str(raw[k]).strip()
            if v and v.lower() != "nan":
                return v
    return ""


class StudentsImport:
    kind = "students"
    label = "Students"
    description = (
        "Bulk import student admissions. Each row is validated before commit. "
        "Guardian columns are optional — fill both guardian_full_name and "
        "guardian_primary_phone or leave both empty."
    )
    columns = [
        # Required
        {"key": "first_name", "label": "First name", "required": True},
        {"key": "last_name", "label": "Last name", "required": True},
        {"key": "date_of_birth", "label": "Date of birth (YYYY-MM-DD)", "required": True},
        {"key": "gender", "label": "Gender (male/female/other/unspecified)", "required": True},
        # Optional student fields
        {"key": "other_names", "label": "Other names", "required": False},
        {"key": "admission_number", "label": "Admission number", "required": False},
        {"key": "nationality", "label": "Nationality", "required": False},
        {"key": "religion", "label": "Religion", "required": False},
        {"key": "phone", "label": "Student phone", "required": False},
        {"key": "email", "label": "Student email", "required": False},
        {"key": "address_line", "label": "Address line", "required": False},
        {"key": "address_city", "label": "City", "required": False},
        {"key": "address_county", "label": "County", "required": False},
        {"key": "postal_code", "label": "Postal code", "required": False},
        {"key": "grade_name", "label": "Grade name (e.g. Grade 7)", "required": False},
        {"key": "stream_name", "label": "Stream name (e.g. Grade 7 · A)", "required": False},
        {"key": "enrolled_on", "label": "Enrolled on (YYYY-MM-DD)", "required": False},
        {"key": "previous_school", "label": "Previous school", "required": False},
        {"key": "medical_notes", "label": "Medical notes", "required": False},
        {"key": "medical_alert", "label": "Medical alert (yes/no)", "required": False},
        # Guardian (both or neither)
        {"key": "guardian_full_name", "label": "Guardian full name", "required": False},
        {"key": "guardian_primary_phone", "label": "Guardian primary phone", "required": False},
        {"key": "guardian_email", "label": "Guardian email", "required": False},
        {"key": "guardian_relationship", "label": "Guardian relationship (father/mother/guardian/sponsor/sibling/other)", "required": False},
    ]

    def validate_row(self, raw: dict[str, str]) -> tuple[dict | None, str | None]:
        first = _pick(raw, "First name", "first_name")
        last = _pick(raw, "Last name", "last_name")
        dob = _pick(raw, "Date of birth (YYYY-MM-DD)", "date_of_birth", "dob")
        gender = _pick(raw, "Gender (male/female/other/unspecified)", "gender", "Gender (male/female)")

        if not first:
            return None, "First name is required"
        if not last:
            return None, "Last name is required"
        if not dob:
            return None, "Date of birth is required"
        # Basic ISO date check
        try:
            import datetime as _dt
            _dt.date.fromisoformat(dob)
        except ValueError:
            return None, f"Date of birth must be YYYY-MM-DD (got {dob!r})"

        g = _norm_gender(gender)
        if g not in VALID_GENDERS:
            return None, f"Gender must be one of {sorted(VALID_GENDERS)} (got {gender!r})"

        guardian_name = _pick(raw, "Guardian full name", "guardian_full_name")
        guardian_phone = _pick(raw, "Guardian primary phone", "guardian_primary_phone")
        if (guardian_name and not guardian_phone) or (guardian_phone and not guardian_name):
            return None, "Guardian name and guardian phone must both be filled or both be empty"

        guardian_rel = _pick(
            raw,
            "Guardian relationship (father/mother/guardian/sponsor/sibling/other)",
            "guardian_relationship",
        ).lower()
        if guardian_rel and guardian_rel not in VALID_RELATIONSHIPS:
            return None, f"Guardian relationship must be one of {sorted(VALID_RELATIONSHIPS)}"

        enrolled_on = _pick(raw, "Enrolled on (YYYY-MM-DD)", "enrolled_on")
        if enrolled_on:
            try:
                import datetime as _dt
                _dt.date.fromisoformat(enrolled_on)
            except ValueError:
                return None, f"Enrolled on must be YYYY-MM-DD (got {enrolled_on!r})"

        parsed = {
            "first_name": first,
            "last_name": last,
            "other_names": _pick(raw, "Other names", "other_names") or None,
            "date_of_birth": dob,
            "gender": g,
            "admission_number": _pick(raw, "Admission number", "admission_number") or None,
            "nationality": _pick(raw, "Nationality", "nationality") or None,
            "religion": _pick(raw, "Religion", "religion") or None,
            "phone": _pick(raw, "Student phone", "phone") or None,
            "email": _pick(raw, "Student email", "email") or None,
            "address_line": _pick(raw, "Address line", "address_line") or None,
            "address_city": _pick(raw, "City", "address_city") or None,
            "address_county": _pick(raw, "County", "address_county") or None,
            "postal_code": _pick(raw, "Postal code", "postal_code") or None,
            "grade_name": _pick(raw, "Grade name (e.g. Grade 7)", "grade_name") or None,
            "stream_name": _pick(raw, "Stream name (e.g. Grade 7 · A)", "stream_name") or None,
            "enrolled_on": enrolled_on or None,
            "previous_school": _pick(raw, "Previous school", "previous_school") or None,
            "medical_notes": _pick(raw, "Medical notes", "medical_notes") or None,
            "medical_alert": _truthy(_pick(raw, "Medical alert (yes/no)", "medical_alert")),
            "guardian_full_name": guardian_name or None,
            "guardian_primary_phone": guardian_phone or None,
            "guardian_email": _pick(raw, "Guardian email", "guardian_email") or None,
            "guardian_relationship": guardian_rel or None,
        }
        return parsed, None

    def commit_row(self, parsed: dict) -> None:
        client = get_client()
        client.rpc("people_import_student_row", {"p_payload": parsed}).execute()


register(StudentsImport())