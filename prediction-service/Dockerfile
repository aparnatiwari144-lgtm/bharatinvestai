# Standard, lightweight Python 3.11 container setup for Directional Stock Prediction Pipeline
FROM python:3.11-slim

# Set environment variables
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app

# Install system dependencies (libgomp1 required for LightGBM OpenMP acceleration)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libgomp1 \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Set working directory
WORKDIR /app

# Copy requirements and install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Copy source code, CLI entrypoints, FastAPI app, and test suite
COPY src/ ./src/
COPY tests/ ./tests/
COPY run_pipeline.py .
COPY run_training.py .
COPY app.py .

# Create project artifacts directories
RUN mkdir -p data/processed models reports

# Expose port for FastAPI endpoint
EXPOSE 8000

# Flexible entrypoint: supports run_pipeline.py, run_training.py, and app.py
ENTRYPOINT ["python"]
CMD ["app.py"]
