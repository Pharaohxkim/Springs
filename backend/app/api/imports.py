import os
import tempfile
import uuid
from datetime import datetime, timezone
from typing import Optional

import pandas as pd
from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, UploadFile

from app.db import get_client
from app.imports import registry as import_registry

router = APIRouter()

BUCKET = "suzzie-springs-imports"
MAX_FILE_BYTES = 10 * 1024 * 1024


def _require_user(authorization: Optional[str] = Header(None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing Authorization header")
    jwt = authorization[len("Bearer "):]
    client = get_client()
    try:
        res = client.auth.get_user(jwt)
        if not res or not res.user:
            raise HTTPException(status_code=401, detail="Invalid JWT")
        return {"id": str(res.user.id), "email": res.user.email}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=401, detail=f"Invalid JWT: {exc}")


def _check_permission(client, user_id: str, code: str) -> bool:
    try:
        res = client.rpc("has_permission", {"uid": user_id, "perm": code}).execute()
        return bool(res.data)
    except Exception:
        return False


async def _read_csv(file: UploadFile) -> pd.DataFrame:
    contents = await file.read()
    if len(contents) > MAX_FILE_BYTES:
        raise HTTPException(status_code=413, detail=f"File too large (max {MAX_FILE_BYTES // 1024 // 1024} MB)")
    if not contents:
        raise HTTPException(status_code=400, detail="File is empty")

    fd, tmp_path = tempfile.mkstemp(suffix=".csv")
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(contents)
        df = pd.read_csv(tmp_path)
        return df
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not parse CSV: {exc}")
    finally:
        try:
            os.unlink(tmp_path)
        except OSError:
            pass


@router.post("/preview")
async def preview(
    kind: str = Form(...),
    file: UploadFile = File(...),
    user: dict = Depends(_require_user),
):
    client = get_client()
    if not _check_permission(client, user["id"], "foundation.import.execute"):
        raise HTTPException(status_code=403, detail="Missing foundation.import.execute")

    if import_registry.get(kind) is None:
        raise HTTPException(status_code=400, detail=f"Unknown import kind: {kind}")

    df = await _read_csv(file)

    try:
        result = import_registry.preview(kind, df)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Preview failed: {exc}")

    return result


@router.post("/commit")
async def commit(
    kind: str = Form(...),
    file: UploadFile = File(...),
    user: dict = Depends(_require_user),
):
    client = get_client()
    if not _check_permission(client, user["id"], "foundation.import.execute"):
        raise HTTPException(status_code=403, detail="Missing foundation.import.execute")

    if import_registry.get(kind) is None:
        raise HTTPException(status_code=400, detail=f"Unknown import kind: {kind}")

    contents = await file.read()
    if len(contents) > MAX_FILE_BYTES:
        raise HTTPException(status_code=413, detail="File too large")
    if not contents:
        raise HTTPException(status_code=400, detail="File is empty")

    batch_id = str(uuid.uuid4())
    file_path = f"{user['id']}/{batch_id}.csv"

    try:
        client.storage.from_(BUCKET).upload(
            path=file_path,
            file=contents,
            file_options={"content-type": "text/csv", "upsert": "false"},
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not store file: {exc}")

    try:
        batch_res = client.table("import_batches").insert({
            "user_id": user["id"],
            "import_kind": kind,
            "filename": file.filename or "import.csv",
            "status": "pending",
            "file_path": file_path,
            "file_bytes": len(contents),
        }).execute()
        batch = batch_res.data[0]
    except Exception as exc:
        try:
            client.storage.from_(BUCKET).remove([file_path])
        except Exception:
            pass
        raise HTTPException(status_code=500, detail=f"Could not create batch: {exc}")

    # Enqueue the job. NOTE: if the foundation's enqueue RPC has a different
    # signature, adjust only this call.
    try:
        client.rpc("enqueue_job", {
            "p_kind": "commit_import",
            "p_params": {"batch_id": batch["id"]},
            "p_user_id": user["id"],
        }).execute()
    except Exception as exc:
        client.table("import_batches").update({
            "status": "failed",
            "errors": [{"row_number": 0, "error": f"enqueue failed: {exc}"}],
            "completed_at": datetime.now(timezone.utc).isoformat(),
        }).eq("id", batch["id"]).execute()
        raise HTTPException(status_code=500, detail=f"Could not enqueue job: {exc}")

    return {"batch_id": batch["id"]}


@router.get("/batches/{batch_id}")
def get_batch(batch_id: str, user: dict = Depends(_require_user)):
    client = get_client()
    try:
        res = (
            client.table("import_batches")
            .select("*")
            .eq("id", batch_id)
            .single()
            .execute()
        )
    except Exception as exc:
        raise HTTPException(status_code=404, detail=f"Batch not found: {exc}")
    if not res.data:
        raise HTTPException(status_code=404, detail="Batch not found")

    if res.data["user_id"] != user["id"]:
        if not _check_permission(client, user["id"], "foundation.import.execute"):
            raise HTTPException(status_code=403, detail="Forbidden")

    return res.data


@router.get("/batches")
def list_batches(limit: int = 20, user: dict = Depends(_require_user)):
    client = get_client()
    try:
        res = (
            client.table("import_batches")
            .select("*")
            .eq("user_id", user["id"])
            .order("created_at", desc=True)
            .limit(min(max(limit, 1), 100))
            .execute()
        )
        return {"items": res.data}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not list batches: {exc}")