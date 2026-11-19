FROM python:3.12-slim

# WeasyPrint system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    libcairo2 libpango-1.0-0 libpangocairo-1.0-0 libgdk-pixbuf-2.0-0 \
    libffi-dev libjpeg62-turbo libopenjp2-7 libxml2 libxslt1.1 \
    fonts-dejavu fonts-liberation \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY pyproject.toml ./
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir .

COPY app ./app

# Fetch fonts at build time (variable-weight from the google/fonts repo).
RUN mkdir -p /app/app/templates/fonts \
    && curl -fsSL -o /app/app/templates/fonts/Fraunces.ttf \
       "https://github.com/google/fonts/raw/main/ofl/fraunces/Fraunces%5BSOFT%2CWONK%2Copsz%2Cwght%5D.ttf" \
    && curl -fsSL -o /app/app/templates/fonts/PublicSans.ttf \
       "https://github.com/google/fonts/raw/main/ofl/publicsans/PublicSans%5Bwght%5D.ttf" \
    && curl -fsSL -o /app/app/templates/fonts/JetBrainsMono.ttf \
       "https://github.com/google/fonts/raw/main/ofl/jetbrainsmono/JetBrainsMono%5Bwght%5D.ttf"

EXPOSE 8080

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080"]