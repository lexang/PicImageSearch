"""前后端统一的 API 数据模型。"""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


EngineCategory = Literal["general", "copyright", "anime"]
EngineStatus = Literal["ok", "empty", "error", "timeout"]


class EngineInfo(BaseModel):
    """对外展示的引擎元信息。"""

    key: str
    name: str
    category: EngineCategory
    description: str
    default_enabled: bool = False
    requires_credential: bool = False
    available: bool = True
    supports_url: bool = True
    supports_file: bool = True


class SearchResultItem(BaseModel):
    """归一化后的单条搜索结果，屏蔽不同引擎的字段差异。"""

    title: str = ""
    url: str = ""
    thumbnail: str = ""
    image_url: str = ""
    similarity: float | None = None
    source: str = ""
    author: str = ""
    author_url: str = ""
    size: str = ""
    ext_urls: list[str] = Field(default_factory=list)
    extra: dict[str, Any] = Field(default_factory=dict)


class EngineSearchOutcome(BaseModel):
    """单个引擎的完整搜索输出。"""

    engine: str
    name: str
    status: EngineStatus
    elapsed_ms: int
    cached: bool = False
    search_url: str = ""
    total: int = 0
    items: list[SearchResultItem] = Field(default_factory=list)
    error: str | None = None
    meta: dict[str, Any] = Field(default_factory=dict)


class SearchResponse(BaseModel):
    """非流式批量搜索接口响应。"""

    request_id: str
    fingerprint: str
    engines: list[str]
    results: list[EngineSearchOutcome]


class HealthResponse(BaseModel):
    """健康检查响应。"""

    status: Literal["ok"] = "ok"
    version: str
    safe_mode: bool
    cache_entries: int
    available_engines: int
