FROM python:3.12-slim

WORKDIR /app

# Install system dependencies for OpenCV
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

# Install lightweight Python dependencies (no PyTorch/YOLO/CLIP/Sentence-Transformers)
COPY requirements-lightweight.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY app ./app

ENV PORT=8000
ENV HOST=0.0.0.0
ENV AI_LIGHTWEIGHT_MODE=true

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
