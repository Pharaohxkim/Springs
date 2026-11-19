"""
Handlers are auto-registered by importing this package. Adding a new job kind:
  1. Create `handlers/<kind>.py` with a class that has `kind` and `async run()`.
  2. Add an import below.
"""

from app.jobs.handlers import render_pdf  # noqa: F401
from app.jobs.handlers import render_xlsx  # noqa: F401
from app.jobs.handlers import send_push  # noqa: F401
from app.jobs.handlers import cleanup_notifications  # noqa: F401