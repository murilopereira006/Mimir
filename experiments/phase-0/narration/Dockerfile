# Phase 0 narration experiment (tests 3 and 4). eSpeak NG (GPL-3.0) comes from the
# official Debian package and runs as a separate program. Do not publish this image:
# the kokoro-onnx dependency also pulls in phonemizer (GPL-3.0).
FROM python:3.13-slim
RUN apt-get update && apt-get install -y --no-install-recommends espeak-ng && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY *.py ./
RUN useradd --uid 1000 --create-home narrator
USER narrator
# /models holds kokoro-v1.0.onnx, voices-v1.0.bin and machado.zip (see the phase 0 README).
CMD ["sh", "-c", "python expose_durations.py /models/kokoro-v1.0.onnx /tmp/k-dur.onnx && python chapter.py --model /tmp/k-dur.onnx --voices /models/voices-v1.0.bin --corpus /models/machado.zip --out /out"]
