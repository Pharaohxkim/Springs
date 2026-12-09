import logging
import os
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from jinja2 import Environment, FileSystemLoader
from weasyprint import HTML

from app.db import get_client
from app.db.ops import branding as branding_ops
from app.jobs.registry import register

logger = logging.getLogger("job.render_report_card")
BUCKET = "suzzie-springs-documents"
TEMPLATE_DIR = Path(__file__).resolve().parent.parent.parent / "templates"


def _render_pdf(document: dict, branding: dict) -> bytes:
    env = Environment(loader=FileSystemLoader(str(TEMPLATE_DIR)))
    template = env.get_template("report_card.html")
    html_str = template.render(document=document, data=document["data"], branding=branding)
    return HTML(string=html_str, base_url=str(TEMPLATE_DIR)).write_pdf()


class RenderReportCardHandler:
    kind = "render_report_card"

    async def run(self, ctx) -> dict:
        params = ctx.params or {}
        exam_id = params.get("exam_id")
        student_id = params.get("student_id")
        version_id = params.get("version_id")
        instance_id = params.get("report_card_instance_id")

        if not all([exam_id, student_id, version_id, instance_id]):
            raise ValueError("render_report_card: missing required params")

        client = get_client()

        inst_res = (
            client.table("report_card_instances")
            .select("*")
            .eq("id", instance_id)
            .single()
            .execute()
        )
        if not inst_res.data:
            raise ValueError(f"report_card_instances row not found: {instance_id}")
        inst = inst_res.data

        if inst.get("pdf_generated_at"):
            logger.info("report_card.already_rendered", extra={"instance_id": instance_id})
            return {"skipped": True, "reason": "already_rendered"}

        snap_res = (
            client.table("exam_snapshots")
            .select("payload")
            .eq("version_id", version_id)
            .eq("stream_id", inst["stream_id"])
            .single()
            .execute()
        )
        if not snap_res.data:
            raise ValueError(f"snapshot not found for version {version_id}")
        payload = snap_res.data["payload"]

        student_data = None
        for s in payload.get("students", []):
            if s.get("student_id") == student_id:
                student_data = s
                break
        if student_data is None:
            raise ValueError(f"student {student_id} not in snapshot")

        branding = branding_ops.fetch_branding() or {
            "school_name": "Suzzie Springs Academy",
            "address": "",
            "phone": "",
            "email": "",
            "motto": "",
        }

        document = {
            "title": f"Report Card — {student_data.get('full_name', 'Student')}",
            "data": {
                "exam_meta": payload.get("exam_meta", {}),
                "stream_meta": payload.get("stream_meta", {}),
                "grade_meta": payload.get("grade_meta", {}),
                "student": student_data,
                "verification_code": inst["verification_code"],
                "verification_url": inst["verification_url"],
            },
        }

        try:
            pdf_bytes = _render_pdf(document, branding)
        except Exception:
            logger.exception("report_card.render_failed", extra={"instance_id": instance_id})
            raise

        path = f"report-cards/{exam_id}/{student_id}-v{version_id}.pdf"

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

        client.table("report_card_instances").update({
            "pdf_storage_path": path,
            "pdf_generated_at": datetime.now(timezone.utc).isoformat(),
            "pdf_size_bytes": len(pdf_bytes),
        }).eq("id", instance_id).execute()

        logger.info(
            "report_card.rendered",
            extra={"instance_id": instance_id, "path": path, "size_bytes": len(pdf_bytes)},
        )

        return {"storage_path": path, "size_bytes": len(pdf_bytes)}


register(RenderReportCardHandler())