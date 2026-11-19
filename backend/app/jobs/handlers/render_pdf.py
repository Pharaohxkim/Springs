import logging
import os
import tempfile
from pathlib import Path

from app.db import get_client
from app.db.ops import branding as branding_ops
from app.db.ops import exports as exports_ops
from app.jobs.registry import register
from app.render.models import RenderPdfParams
from app.render.pdf import render_pdf

logger = logging.getLogger("job.render_pdf")
BUCKET = "suzzie-springs-documents"


class RenderPdfHandler:
    kind = "render_pdf"

    async def run(self, ctx) -> dict:
        params = RenderPdfParams.model_validate(ctx.params)
        branding = branding_ops.fetch_branding()

        pdf_bytes = render_pdf(params.document, branding)

        path = f"_exports/{ctx.user_id}/{ctx.job_id}.pdf"
        client = get_client()

        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
            tmp.write(pdf_bytes)
            tmp_path = tmp.name

        try:
            client.storage.from_(BUCKET).upload(
                path=path,
                file=Path(tmp_path).read_bytes(),
                file_options={"content-type": "application/pdf", "upsert": "true"},
            )
        finally:
            os.unlink(tmp_path)

        exports_ops.record_export(
            job_id=ctx.job_id,
            user_id=ctx.user_id,
            format="pdf",
            scope=params.document.title,
            storage_path=path,
            size_bytes=len(pdf_bytes),
        )

        return {"storage_path": path, "size_bytes": len(pdf_bytes)}


register(RenderPdfHandler())