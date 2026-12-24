FROM python:3.12-slim
WORKDIR /app/media
COPY public/nunito/Nunito.ttf /app/public/nunito/
COPY public/forest-gift-*.mp4 /app/public/
COPY media/forest.py media/service.py media/test_forest.py ./
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/* && python forest.py
USER 65534
EXPOSE 8080
CMD ["python","service.py"]
