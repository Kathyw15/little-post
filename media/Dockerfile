FROM python:3.12-slim
WORKDIR /app/media
COPY public/nunito/Nunito.ttf /app/public/nunito/
COPY public/forest-gift-*.mp4 /app/public/
COPY public/adventures/03.png /app/public/adventures/
COPY media/pages.py ./
RUN pip install --no-cache-dir Pillow==11.3.0
COPY media/forest.py media/service.py media/test_forest.py ./
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/* && python forest.py
USER 65534
EXPOSE 8080
CMD ["python","service.py"]
COPY public/steps.ttf /app/public/
