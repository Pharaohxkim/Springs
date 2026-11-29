import os
import tempfile
from datetime import datetime, timezone

import pandas as pd

from app.db import get_client
from app.imports import registry as import_registry
from app.jobs.registry import register

BUCKET = "suzzie-springs-imports"
PROGRESS_EVERY = 20


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _mark_running(client, batch_id: str) -> None:
    client.table("import_batches").update({"status": "running"}).eq("id", batch_id).execute()


def _progress(client, batch_id: str, committed: int, failed: int) -> None:
    client.table("import_batches").update({
        "rows_committed": committed,
        "rows_failed": failed,
    }).eq("id", batch_id).execute()


def _finish(
    client,
    batch_id: str,
    status: str,
    total: int,
    committed: int,
    failed: list[dict],
) -> None:
    client.table("import_batches").update({
        "status": status,
        "rows_total": total,
        "rows_committed": committed,
        "rows_failed": len(failed),
        "errors": failed if failed else None,
        "completed_at": _now_iso(),
    }).eq("id", batch_id).execute()


class CommitImportHandler:
    kind = "commit_import"

    async def run(self, ctx) -> dict:
        params = ctx.params or {}
        batch_id = params.get("batch_id")
        if not batch_id:
            raise ValueError("commit_import: missing batch_id")

        client = get_client()

        batch_res = (
            client.table("import_batches")
            .select("*")
            .eq("id", batch_id)
            .single()
            .execute()
        )
        if not batch_res.data:
            raise ValueError(f"commit_import: batch not found: {batch_id}")
        batch = batch_res.data

        if batch["status"] not in ("pending", "running"):
            # Idempotent — a job retried on an already-processed batch is a no-op
            return {"skipped": True, "status": batch["status"]}

        _mark_running(client, batch_id)

        file_path = batch.get("file_path")
        if not file_path:
            failed = [{"row_number": 0, "error": "missing file_path on batch"}]
            _finish(client, batch_id, "failed", batch.get("rows_total", 0), 0, failed)
            raise ValueError("commit_import: missing file_path")

        fd, tmp_path = tempfile.mkstemp(suffix=".csv")
        try:
            os.close(fd)
            data = client.storage.from_(BUCKET).download(file_path)
            with open(tmp_path, "wb") as f:
                f.write(data)
            df = pd.read_csv(tmp_path)
        except Exception as exc:
            failed = [{"row_number": 0, "error": f"download/parse failed: {exc}"}]
            _finish(client, batch_id, "failed", batch.get("rows_total", 0), 0, failed)
            raise
        finally:
            try:
                os.unlink(tmp_path)
            except OSError:
                pass

        defn = import_registry.get(batch["import_kind"])
        if defn is None:
            failed = [{"row_number": 0, "error": f"unknown kind: {batch['import_kind']}"}]
            _finish(client, batch_id, "failed", len(df), 0, failed)
            raise ValueError(f"commit_import: unknown kind {batch['import_kind']}")

        total = len(df)
        committed = 0
        failed: list[dict] = []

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

            if (i % PROGRESS_EVERY) == 0:
                _progress(client, batch_id, committed, len(failed))

        status = "committed" if committed > 0 else "failed"
        _finish(client, batch_id, status, total, committed, failed)

        # Best-effort notification
        try:
            client.rpc("emit_notification", {
                "p_target_user_id": batch["user_id"],
                "p_kind": "success" if not failed else "warning",
                "p_title": f"Import complete — {committed} imported",
                "p_body": (
                    f"{len(failed)} row(s) failed. See the batch for details."
                    if failed else "All rows imported successfully."
                ),
                "p_payload": {"batch_id": batch_id},
                "p_action_url": "/people/students",
            }).execute()
        except Exception:
            pass

        return {"total": total, "committed": committed, "failed": len(failed)}


register(CommitImportHandler())