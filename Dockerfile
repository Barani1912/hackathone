FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=3000

WORKDIR /app

# Install backend dependencies
COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# Copy FastAPI backend & static web app
COPY backend/ ./

# Bundle offline pre-synthesized Tamil audio, demo consultation audio & Nalampesu brand icons
COPY frontend/assets/audio/char_zarina ./app/static/assets/audio/char_zarina
COPY frontend/assets/audio/predefined ./app/static/assets/audio/predefined
COPY frontend/assets/audio/demo_conv ./app/static/assets/audio/demo_conv
COPY frontend/assets/splash-icon.png ./app/static/assets/splash-icon.png
COPY frontend/assets/icon.png ./app/static/assets/icon.png
COPY frontend/assets/favicon.png ./app/static/assets/favicon.png

# Guarantee clean runtime temp folder
RUN mkdir -p /app/temp

EXPOSE 3000

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-3000}"]
