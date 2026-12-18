# 兼容 Hugging Face Spaces (默认端口 7860)、Render、Koyeb 与自建 VPS 的生产镜像
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=7860

WORKDIR /app

# lxml / Pillow 运行时最小依赖
RUN apt-get update && apt-get install -y --no-install-recommends \
    libxml2 \
    libxslt1.1 \
    libjpeg62-turbo \
    zlib1g \
    && rm -rf /var/lib/apt/lists/*

# 安装后端依赖与本地 PicImageSearch SDK
COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install --no-cache-dir -r /app/backend/requirements.txt

COPY PicImageSearch /app/PicImageSearch
COPY backend/app /app/backend/app

# 创建非 root 用户（Hugging Face Spaces 推荐 UID 1000）
RUN useradd -m -u 1000 appuser && chown -R appuser:appuser /app
USER appuser

EXPOSE 7860

CMD ["sh", "-c", "uvicorn backend.app.main:app --host 0.0.0.0 --port ${PORT:-7860} --workers 1"]
