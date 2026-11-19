from pathlib import Path

from jinja2 import Environment, FileSystemLoader, select_autoescape
from weasyprint import CSS, HTML

from app.render.models import DocumentModel

TEMPLATES_DIR = Path(__file__).resolve().parent.parent / "templates"
_env = Environment(
    loader=FileSystemLoader(str(TEMPLATES_DIR)),
    autoescape=select_autoescape(["html"]),
)


def render_pdf(document: DocumentModel, branding: dict) -> bytes:
    """
    Renders the document to PDF bytes.
    The template mirrors the client-side DocumentRenderer visually.
    """
    template = _env.get_template("document.html")
    html = template.render(document=document.model_dump(), branding=branding)

    css_path = TEMPLATES_DIR / "pdf.css"
    css = CSS(filename=str(css_path))

    return HTML(string=html, base_url=str(TEMPLATES_DIR)).write_pdf(stylesheets=[css])