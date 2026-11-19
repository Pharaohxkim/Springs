from typing import Any

from app.db import get_client


def fetch_branding() -> dict[str, Any]:
    """Return the singleton branding row plus signed URLs for crest/watermark."""
    client = get_client()
    row = (
        client.table("foundation_branding")
        .select(
            "school_name, address, phone, email, motto, "
            "crest_path, watermark_path, "
            "signature_primary_path, signature_secondary_path"
        )
        .eq("singleton", 1)
        .single()
        .execute()
        .data
    )
    if not row:
        return {
            "school_name": "Suzzie Springs Academy",
            "address": None,
            "phone": None,
            "email": None,
            "motto": None,
            "crest_url": None,
            "watermark_url": None,
            "signature_primary_url": None,
            "signature_secondary_url": None,
        }

    def signed(path: str | None) -> str | None:
        if not path:
            return None
        try:
            res = client.storage.from_("suzzie-springs-documents").create_signed_url(path, 3600)
            return res.get("signedURL") or res.get("signedUrl") or res.get("signed_url")
        except Exception:
            return None

    return {
        "school_name": row["school_name"],
        "address": row["address"],
        "phone": row["phone"],
        "email": row["email"],
        "motto": row["motto"],
        "crest_url": signed(row["crest_path"]),
        "watermark_url": signed(row["watermark_path"]),
        "signature_primary_url": signed(row["signature_primary_path"]),
        "signature_secondary_url": signed(row["signature_secondary_path"]),
    }