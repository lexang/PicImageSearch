"""后端运行配置模块（支持通过环境变量覆盖）。"""

from __future__ import annotations

import os
from dataclasses import dataclass, field


def _get_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _get_int(name: str, default: int) -> int:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    try:
        return int(raw.strip())
    except ValueError:
        return default


def _get_float(name: str, default: float) -> float:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    try:
        return float(raw.strip())
    except ValueError:
        return default


def _get_list(name: str, default: list[str]) -> list[str]:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    return [item.strip() for item in raw.split(",") if item.strip()]


@dataclass(frozen=True)
class Settings:
    """应用全局配置。"""

    # 服务基本信息
    app_name: str = "PicImageSearch Web API"
    app_version: str = "1.0.0"

    # CORS 允许的前端域名列表（生产环境建议配置为实际域名，如 https://your-site.pages.dev）
    cors_origins: list[str] = field(
        default_factory=lambda: _get_list("CORS_ORIGINS", ["*"])
    )

    # 上传与图片限制
    max_upload_bytes: int = field(
        default_factory=lambda: _get_int("MAX_UPLOAD_BYTES", 5 * 1024 * 1024)
    )
    max_image_edge: int = field(
        default_factory=lambda: _get_int("MAX_IMAGE_EDGE", 1600)
    )

    # 引擎请求超时与并发限制
    engine_timeout_seconds: float = field(
        default_factory=lambda: _get_float("ENGINE_TIMEOUT_SECONDS", 22.0)
    )
    max_engines_per_request: int = field(
        default_factory=lambda: _get_int("MAX_ENGINES_PER_REQUEST", 6)
    )
    max_results_per_engine: int = field(
        default_factory=lambda: _get_int("MAX_RESULTS_PER_ENGINE", 24)
    )

    # 合规安全模式（用于挂广告站点：隐藏成人引擎、过滤 NSFW 结果）
    safe_mode: bool = field(default_factory=lambda: _get_bool("SAFE_MODE", True))

    # 缓存配置
    cache_ttl_seconds: int = field(
        default_factory=lambda: _get_int("CACHE_TTL_SECONDS", 6 * 3600)
    )
    cache_max_entries: int = field(
        default_factory=lambda: _get_int("CACHE_MAX_ENTRIES", 500)
    )

    # 限流配置（基于访客 IP）
    rate_limit_enabled: bool = field(
        default_factory=lambda: _get_bool("RATE_LIMIT_ENABLED", True)
    )
    rate_limit_per_minute: int = field(
        default_factory=lambda: _get_int("RATE_LIMIT_PER_MINUTE", 10)
    )
    rate_limit_per_day: int = field(
        default_factory=lambda: _get_int("RATE_LIMIT_PER_DAY", 120)
    )
    trust_proxy_headers: bool = field(
        default_factory=lambda: _get_bool("TRUST_PROXY_HEADERS", True)
    )

    # 可选代理与上游引擎凭据（仅保存在服务端环境变量，不暴露给前端）
    http_proxy: str | None = field(
        default_factory=lambda: os.getenv("HTTP_PROXY_URL") or None
    )
    saucenao_api_key: str | None = field(
        default_factory=lambda: os.getenv("SAUCENAO_API_KEY") or None
    )
    tracemoe_api_key: str | None = field(
        default_factory=lambda: os.getenv("TRACEMOE_API_KEY") or None
    )
    google_nid_cookie: str | None = field(
        default_factory=lambda: os.getenv("GOOGLE_NID_COOKIE") or None
    )

    # Cloudflare Turnstile 人机验证（配置密钥后自动生效）
    turnstile_secret_key: str | None = field(
        default_factory=lambda: os.getenv("TURNSTILE_SECRET_KEY") or None
    )


def load_settings() -> Settings:
    """重新从环境变量加载配置实例。"""
    return Settings()
