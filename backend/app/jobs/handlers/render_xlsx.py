import logging
import os
import tempfile
from pathlib import Path

from app.db import get_client
from app.db.ops import branding as branding_ops
from app.db.ops import exports as exports_ops
from app.jobs.registry import register
from app.render.models import RenderXlsxParams
from app.render.xlsx import render_xlsx

logger = logging.getLogger("job.render_xlsx")
BUCKET = "suzzie-springs-documents"


class RenderXlsxHandler:
    kind = "render_xlsx"

    async def run(self, ctx) -> dict:
        params = RenderXlsxParams.model_validate(ctx.params)
        branding = branding_ops.fetch_branding()

        xlsx_bytes = render_xlsx(params, branding)

        path = f"_exports/{ctx.user_id}/{ctx.job_id}.xlsx"
        client = get_client()

        with tempfile.NamedTemporaryFile(suffix=".xlsx", delete=False) as tmp:
            tmp.write(xlsx_bytes)
            tmp_path = tmp.name

        try:
            client.storage.from_(BUCKET).upload(
                path=path,
                file=Path(tmp_path).read_bytes(),
                file_options={
                    "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    "upsert": "true",
                },
            )
        finally:
            os.unlink(tmp_path)

        exports_ops.record_export(
            job_id=ctx.job_id,
            user_id=ctx.user_id,
            format="xlsx",
            scope=params.sheetName,
            storage_path=path,
            size_bytes=len(xlsx_bytes),
        )

        return {"storage_path": path, "size_bytes": len(xlsx_bytes)}


register(RenderXlsxHandler())