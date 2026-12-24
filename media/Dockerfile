FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY media/service.py media/forest.py public/forest*.mp4 media/forest-bed.m4a .
RUN mkdir templates && chown 65534 templates
USER 65534
EXPOSE 8080
CMD ["python","service.py"]
