"""FastAPI 生产级异步反向图片搜索后端入口。"""

from __future__ import annotations

import asyncio
import json
import os
import sys
import uuid
from collections.abc import AsyncIterator
from pathlib import Path
from typing import Any

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles

# 确保无论在仓库根目录还是 backend/ 目录运行，都能找到本地 PicImageSearch SDK
_REPO_ROOT = Path(__file__).resolve().parents[2]
if (_REPO_ROOT / "PicImageSearch").is_dir() and str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))

from .cache import TTLCache  # noqa: E402
from .config import Settings, load_settings  # noqa: E402
from .engines import (  # noqa: E402
    ENGINE_SPEC_MAP,
    build_url_fingerprint,
    get_default_engine_keys,
    list_engines,
    run_single_engine,
    validate_and_prepare_image,
)
from .ratelimit import (  # noqa: E402
    SlidingWindowRateLimiter,
    extract_client_ip,
    validate_public_image_url,
    verify_turnstile_token,
)
from .schemas import EngineSearchOutcome, HealthResponse, SearchResponse  # noqa: E402


def _resolve_frontend_dist() -> Path:
    """定位前端构建产物目录（用于单容器一体化部署，如 Hugging Face Spaces）。"""
    env_dir = os.getenv("FRONTEND_DIST_DIR")
    if env_dir:
        return Path(env_dir)
    return _REPO_ROOT / "frontend" / "dist"


def _format_sse(event: str, payload: dict[str, Any]) -> str:
    """格式化标准 Server-Sent Events 数据帧。"""
    data = json.dumps(payload, ensure_ascii=False)
    return f"event: {event}\ndata: {data}\n\n"


def _parse_requested_engines(raw_engines: str | None, settings: Settings) -> list[str]:
    """解析并校验客户端请求的引擎列表。"""
    available_map = {info.key: info for info in list_engines(settings)}
    if not raw_engines or not raw_engines.strip():
        chosen = get_default_engine_keys(settings)
    else:
        chosen = []
        for token in raw_engines.split(","):
            key = token.strip().lower()
            if not key or key in chosen:
                continue
            if key not in ENGINE_SPEC_MAP:
                raise HTTPException(status_code=400, detail=f"不支持的搜索引擎：{key}")
            if not available_map[key].available:
                raise HTTPException(
                    status_code=400,
                    detail=f"搜索引擎 {available_map[key].name} 当前未在服务端启用。",
                )
            chosen.append(key)

    if not chosen:
        raise HTTPException(status_code=400, detail="请至少选择一个有效的搜索引擎。")
    if len(chosen) > settings.max_engines_per_request:
        raise HTTPException(
            status_code=400,
            detail=f"单次最多同时选择 {settings.max_engines_per_request} 个搜索引擎。",
        )
    return chosen


def create_app(settings: Settings | None = None) -> FastAPI:
    """创建并配置 FastAPI 应用实例。"""
    cfg = settings or load_settings()
    cache: TTLCache[EngineSearchOutcome] = TTLCache(
        max_entries=cfg.cache_max_entries,
        ttl_seconds=cfg.cache_ttl_seconds,
    )
    limiter = SlidingWindowRateLimiter(
        per_minute=cfg.rate_limit_per_minute,
        per_day=cfg.rate_limit_per_day,
    )

    application = FastAPI(
        title=cfg.app_name,
        version=cfg.app_version,
        docs_url="/api/docs",
        redoc_url=None,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["*"],
    )

    # 挂载状态对象，便于测试与运维观测
    application.state.settings = cfg
    application.state.cache = cache
    application.state.limiter = limiter

    async def _prepare_search_input(
        request: Request,
        file: UploadFile | None,
        url: str | None,
        engines: str | None,
        cf_turnstile_token: str | None,
    ) -> tuple[list[str], str, bytes | None, str | None]:
        """统一执行安全检查、限流、Turnstile 与输入预处理。"""
        client_ip = extract_client_ip(request, cfg.trust_proxy_headers)

        if cfg.turnstile_secret_key:
            ok, err_msg = await verify_turnstile_token(
                cfg.turnstile_secret_key,
                cf_turnstile_token,
                client_ip,
            )
            if not ok:
                raise HTTPException(status_code=403, detail=err_msg)

        if cfg.rate_limit_enabled:
            rl = limiter.check_and_record(client_ip)
            if not rl.allowed:
                raise HTTPException(
                    status_code=429,
                    detail=rl.reason,
                    headers={"Retry-After": str(rl.retry_after_seconds)},
                )

        selected_engines = _parse_requested_engines(engines, cfg)

        has_file = file is not None and bool(file.filename)
        cleaned_url = (url or "").strip()

        if not has_file and not cleaned_url:
            raise HTTPException(status_code=400, detail="请上传图片或输入有效的图片链接。")

        if has_file and file is not None:
            raw_bytes = await file.read(cfg.max_upload_bytes + 1)
            if len(raw_bytes) > cfg.max_upload_bytes:
                max_mb = cfg.max_upload_bytes / (1024 * 1024)
                raise HTTPException(
                    status_code=413,
                    detail=f"图片体积超过上限（最大支持 {max_mb:.1f} MB）。",
                )
            try:
                prepared_bytes, fingerprint = validate_and_prepare_image(raw_bytes, cfg)
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc)) from exc
            return selected_engines, fingerprint, prepared_bytes, None

        ok_url, url_err = validate_public_image_url(cleaned_url)
        if not ok_url:
            raise HTTPException(status_code=400, detail=url_err)

        return selected_engines, build_url_fingerprint(cleaned_url), None, cleaned_url

    @application.get("/", include_in_schema=False)
    async def root() -> Any:
        index_html = _resolve_frontend_dist() / "index.html"
        if index_html.is_file():
            return FileResponse(index_html)
        return JSONResponse(
            {
                "service": cfg.app_name,
                "version": cfg.app_version,
                "health": "/api/health",
                "engines": "/api/engines",
            }
        )

    @application.get("/api/health", response_model=HealthResponse)
    async def health() -> HealthResponse:
        available_count = sum(1 for info in list_engines(cfg) if info.available)
        return HealthResponse(
            status="ok",
            version=cfg.app_version,
            safe_mode=cfg.safe_mode,
            cache_entries=len(cache),
            available_engines=available_count,
        )

    @application.get("/api/engines")
    async def get_engines() -> dict[str, Any]:
        infos = list_engines(cfg)
        return {
            "engines": [info.model_dump() for info in infos],
            "limits": {
                "max_upload_bytes": cfg.max_upload_bytes,
                "max_engines_per_request": cfg.max_engines_per_request,
                "engine_timeout_seconds": cfg.engine_timeout_seconds,
                "safe_mode": cfg.safe_mode,
                "turnstile_required": bool(cfg.turnstile_secret_key),
            },
        }

    @application.post("/api/search", response_model=SearchResponse)
    async def search_batch(
        request: Request,
        file: UploadFile | None = File(default=None),
        url: str | None = Form(default=None),
        engines: str | None = Form(default=None),
        cf_turnstile_token: str | None = Form(default=None),
    ) -> SearchResponse:
        selected, fingerprint, image_bytes, image_url = await _prepare_search_input(
            request, file, url, engines, cf_turnstile_token
        )
        request_id = uuid.uuid4().hex[:12]

        tasks = [
            run_single_engine(
                engine_key,
                settings=cfg,
                cache=cache,
                fingerprint=fingerprint,
                image_bytes=image_bytes,
                image_url=image_url,
            )
            for engine_key in selected
        ]
        outcomes = await asyncio.gather(*tasks)
        return SearchResponse(
            request_id=request_id,
            fingerprint=fingerprint,
            engines=selected,
            results=list(outcomes),
        )

    @application.post("/api/search/stream")
    async def search_stream(
        request: Request,
        file: UploadFile | None = File(default=None),
        url: str | None = Form(default=None),
        engines: str | None = Form(default=None),
        cf_turnstile_token: str | None = Form(default=None),
    ) -> StreamingResponse:
        selected, fingerprint, image_bytes, image_url = await _prepare_search_input(
            request, file, url, engines, cf_turnstile_token
        )
        request_id = uuid.uuid4().hex[:12]

        async def event_generator() -> AsyncIterator[str]:
            yield _format_sse(
                "meta",
                {
                    "request_id": request_id,
                    "fingerprint": fingerprint,
                    "engines": selected,
                    "total_engines": len(selected),
                },
            )

            tasks = [
                asyncio.create_task(
                    run_single_engine(
                        engine_key,
                        settings=cfg,
                        cache=cache,
                        fingerprint=fingerprint,
                        image_bytes=image_bytes,
                        image_url=image_url,
                    )
                )
                for engine_key in selected
            ]

            completed = 0
            try:
                for finished in asyncio.as_completed(tasks):
                    outcome = await finished
                    completed += 1
                    yield _format_sse("engine_result", outcome.model_dump())
                    # 客户端已断开连接时尽早取消剩余任务，节省上游配额
                    if await request.is_disconnected():
                        break
            finally:
                for task in tasks:
                    if not task.done():
                        task.cancel()

            yield _format_sse(
                "done",
                {
                    "request_id": request_id,
                    "completed": completed,
                    "total_engines": len(selected),
                },
            )

        return StreamingResponse(
            event_generator(),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no",
            },
        )

    # 若存在已构建的前端静态产物，自动挂载为一体化站点（兼容 Hugging Face Spaces 7860 端口）
    dist_dir = _resolve_frontend_dist().resolve()
    assets_dir = dist_dir / "assets"
    if dist_dir.is_dir() and (dist_dir / "index.html").is_file():
        if assets_dir.is_dir():
            application.mount("/assets", StaticFiles(directory=assets_dir), name="frontend-assets")

        @application.get("/{full_path:path}", include_in_schema=False)
        async def serve_frontend_routes(full_path: str) -> FileResponse:
            if full_path.startswith("api/"):
                raise HTTPException(status_code=404, detail="API endpoint not found")

            cleaned = full_path.strip("/")
            # 优先匹配精确静态文件（robots.txt / sitemap.xml / ads.txt 等）
            candidate = (dist_dir / cleaned).resolve()
            if candidate.is_relative_to(dist_dir) and candidate.is_file():
                return FileResponse(candidate)

            # 其次匹配独立预生成 SEO 落地页（dist/<route>/index.html）
            route_index = (dist_dir / cleaned / "index.html").resolve()
            if route_index.is_relative_to(dist_dir) and route_index.is_file():
                return FileResponse(route_index)

            return FileResponse(dist_dir / "index.html")

    return application


app = create_app()
