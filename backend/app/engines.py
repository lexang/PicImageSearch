"""PicImageSearch 异步引擎注册表、结果归一化、NSFW 合规过滤与超时隔离。"""

from __future__ import annotations

import asyncio
import hashlib
import io
import time
from dataclasses import dataclass
from typing import Any

from PIL import Image, UnidentifiedImageError

from PicImageSearch import (
    AnimeTrace,
    Ascii2D,
    BaiDu,
    Bing,
    Copyseeker,
    GoogleLens,
    Iqdb,
    SauceNAO,
    Tineye,
    TraceMoe,
    Yandex,
)
from PicImageSearch.model import (
    AnimeTraceItem,
    BaiDuResponse,
    BingResponse,
    CopyseekerResponse,
    TraceMoeItem,
)

from .cache import TTLCache
from .config import Settings
from .schemas import EngineCategory, EngineInfo, EngineSearchOutcome, SearchResultItem


@dataclass(frozen=True)
class EngineSpec:
    """内部引擎注册定义。"""

    key: str
    name: str
    category: EngineCategory
    description: str
    default_enabled: bool = False
    requires_credential: bool = False


# 面向“通用以图搜图 + 广告变现合规”的引擎清单（刻意排除 EHentai 与已弃用的 Google/Lenso）
ENGINE_SPECS: tuple[EngineSpec, ...] = (
    EngineSpec(
        key="bing",
        name="Bing 视觉搜索",
        category="general",
        description="微软通用以图搜图，覆盖商品、人物、风景与网页来源。",
        default_enabled=True,
    ),
    EngineSpec(
        key="baidu",
        name="百度识图",
        category="general",
        description="中文互联网全网通用识图，擅长同图溯源与商品/资料查找。",
        default_enabled=True,
    ),
    EngineSpec(
        key="copyseeker",
        name="Copyseeker",
        category="copyright",
        description="跨站图片来源与相似网页追踪，支持最佳关键词猜测。",
        default_enabled=True,
    ),
    EngineSpec(
        key="yandex",
        name="Yandex 识图",
        category="general",
        description="海外高召回通用以图搜图，擅长相似图、壁纸与人像构图检索。",
        default_enabled=True,
    ),
    EngineSpec(
        key="tineye",
        name="TinEye",
        category="copyright",
        description="专注图片版权追踪与最早出现网页的反向检索。",
        default_enabled=False,
    ),
    EngineSpec(
        key="saucenao",
        name="SauceNAO",
        category="anime",
        description="插画、画师与作品高精度溯源（公开安全模式自动过滤敏感内容）。",
        default_enabled=False,
    ),
    EngineSpec(
        key="tracemoe",
        name="TraceMoe",
        category="anime",
        description="动画/番剧截图精准定位到具体集数与秒级时间点。",
        default_enabled=False,
    ),
    EngineSpec(
        key="animetrace",
        name="AnimeTrace",
        category="anime",
        description="二次元角色与出处识别，并标注图中角色位置。",
        default_enabled=False,
    ),
    EngineSpec(
        key="ascii2d",
        name="Ascii2D",
        category="anime",
        description="基于色彩与特征的插画检索，适合二次裁剪过的配图。",
        default_enabled=False,
    ),
    EngineSpec(
        key="iqdb",
        name="IQDB",
        category="anime",
        description="多图库二次元相似图聚合查询。",
        default_enabled=False,
    ),
    EngineSpec(
        key="google_lens",
        name="Google Lens",
        category="general",
        description="Google 通用视觉搜索（需服务端配置有效 NID Cookie 后可用）。",
        default_enabled=False,
        requires_credential=True,
    ),
)

ENGINE_SPEC_MAP: dict[str, EngineSpec] = {spec.key: spec for spec in ENGINE_SPECS}


def list_engines(settings: Settings) -> list[EngineInfo]:
    """返回对外可见的引擎列表及可用状态。"""
    result: list[EngineInfo] = []
    for spec in ENGINE_SPECS:
        available = True
        if spec.key == "google_lens" and not settings.google_nid_cookie:
            available = False
        result.append(
            EngineInfo(
                key=spec.key,
                name=spec.name,
                category=spec.category,
                description=spec.description,
                default_enabled=spec.default_enabled and available,
                requires_credential=spec.requires_credential,
                available=available,
            )
        )
    return result


def get_default_engine_keys(settings: Settings) -> list[str]:
    """获取默认启用的引擎 key 列表。"""
    return [info.key for info in list_engines(settings) if info.default_enabled and info.available]


def validate_and_prepare_image(raw_bytes: bytes, settings: Settings) -> tuple[bytes, str]:
    """校验上传图片合法性，并在尺寸过大时做服务端兜底压缩，返回 (图片字节, sha256指纹)。"""
    if not raw_bytes:
        raise ValueError("上传的图片为空。")
    if len(raw_bytes) > settings.max_upload_bytes:
        max_mb = settings.max_upload_bytes / (1024 * 1024)
        raise ValueError(f"图片体积超过上限（最大支持 {max_mb:.1f} MB）。")

    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img.verify()
        with Image.open(io.BytesIO(raw_bytes)) as img:
            width, height = img.size
            max_edge = settings.max_image_edge
            needs_resize = max(width, height) > max_edge
            # 若体积较大或尺寸过大，统一转成高质量 JPEG 降低上游上传超时风险
            if needs_resize or len(raw_bytes) > 1_200_000:
                rgb_img = img.convert("RGB")
                if needs_resize:
                    rgb_img.thumbnail((max_edge, max_edge), Image.Resampling.LANCZOS)
                buf = io.BytesIO()
                rgb_img.save(buf, format="JPEG", quality=85, optimize=True)
                processed = buf.getvalue()
            else:
                processed = raw_bytes
    except (UnidentifiedImageError, OSError) as exc:
        raise ValueError("无法识别的图片格式，请上传 JPG、PNG、WebP 或 GIF 图片。") from exc

    fingerprint = hashlib.sha256(processed).hexdigest()
    return processed, fingerprint


def build_url_fingerprint(image_url: str) -> str:
    """为图片 URL 生成稳定缓存指纹。"""
    return "url:" + hashlib.sha256(image_url.strip().encode("utf-8")).hexdigest()


def _pick_first(*values: Any) -> str:
    for val in values:
        if val is not None and str(val).strip():
            return str(val).strip()
    return ""


def _safe_float(val: Any) -> float | None:
    if val is None or val == "":
        return None
    try:
        num = float(val)
        return round(num, 2) if num > 0 else None
    except (TypeError, ValueError):
        return None


def _normalize_size(val: Any) -> str:
    if isinstance(val, (list, tuple)) and len(val) >= 2:
        return f"{val[0]}×{val[1]}"
    if isinstance(val, str):
        return val.strip()
    return ""


def _is_nsfw_item(item: Any) -> bool:
    """基础 NSFW 规则过滤（安全模式用于保护广告合规）。"""
    if isinstance(item, TraceMoeItem) and getattr(item, "isAdult", False):
        return True
    # 检查常见标题/来源中的显式成人标记（保守规则，避免误杀正常结果）
    text_fields = [
        str(getattr(item, "source", "") or ""),
        str(getattr(item, "url", "") or ""),
    ]
    lowered = " ".join(text_fields).lower()
    blocked_domains = ("e-hentai.org", "exhentai.org", "nhentai.net", "hitomi.la", "rule34.")
    return any(dom in lowered for dom in blocked_domains)


def _normalize_item(item: Any, extra_flags: dict[str, Any] | None = None) -> SearchResultItem:
    """将各引擎异构 Item 映射为前端统一卡片结构。"""
    extra: dict[str, Any] = dict(extra_flags or {})

    if isinstance(item, TraceMoeItem):
        title = _pick_first(
            item.title_chinese,
            item.title_english,
            item.title_romaji,
            item.title_native,
            item.filename,
        )
        anilist_url = f"https://anilist.co/anime/{item.anilist_id}" if item.anilist_id else ""
        if item.episode:
            extra["episode"] = item.episode
        if item.From is not None and item.To is not None:
            extra["timestamp"] = f"{item.From:.1f}s - {item.To:.1f}s"
        if item.video:
            extra["video"] = item.video
        return SearchResultItem(
            title=title or "动漫截图匹配",
            url=anilist_url,
            thumbnail=item.image or item.cover_image or "",
            image_url=item.cover_image or item.image or "",
            similarity=_safe_float(item.similarity),
            source="AniList / TraceMoe",
            extra=extra,
        )

    if isinstance(item, AnimeTraceItem):
        chars = [{"name": c.name, "work": c.work} for c in item.characters[:10]]
        primary_title = (
            f"{chars[0]['name']} · {chars[0]['work']}" if chars else "角色识别结果"
        )
        extra["box"] = list(item.box) if item.box else []
        extra["characters"] = chars
        return SearchResultItem(
            title=primary_title,
            url="",
            thumbnail="",
            source="AnimeTrace",
            extra=extra,
        )

    raw_ext = getattr(item, "ext_urls", None)
    ext_urls = [u for u in raw_ext if isinstance(u, str) and u.strip()] if isinstance(raw_ext, list) else []

    title = _pick_first(
        getattr(item, "title", ""),
        getattr(item, "name", ""),
        getattr(item, "content", ""),
        getattr(item, "domain", ""),
        getattr(item, "source", ""),
    )
    thumbnail = _pick_first(
        getattr(item, "thumbnail", ""),
        getattr(item, "image_url", ""),
    )
    image_url = _pick_first(getattr(item, "image_url", ""), thumbnail)
    source = _pick_first(
        getattr(item, "source", ""),
        getattr(item, "domain", ""),
        getattr(item, "index_name", ""),
    )

    crawl_date = getattr(item, "crawl_date", "")
    if crawl_date:
        extra["crawl_date"] = str(crawl_date)

    return SearchResultItem(
        title=title or "相似图片结果",
        url=str(getattr(item, "url", "") or ""),
        thumbnail=thumbnail,
        image_url=image_url,
        similarity=_safe_float(getattr(item, "similarity", None)),
        source=source,
        author=str(getattr(item, "author", "") or ""),
        author_url=str(getattr(item, "author_url", "") or ""),
        size=_normalize_size(getattr(item, "size", "")),
        ext_urls=ext_urls[:4],
        extra=extra,
    )


def _extract_response_items_and_meta(
    resp: Any,
    settings: Settings,
) -> tuple[list[SearchResultItem], dict[str, Any]]:
    """从引擎 Response 对象中抽取归一化结果与额外元信息（如最佳猜测词）。"""
    meta: dict[str, Any] = {}
    normalized: list[SearchResultItem] = []

    # 百度：同图精准匹配优先放前面
    if isinstance(resp, BaiDuResponse) and getattr(resp, "exact_matches", None):
        for exact in resp.exact_matches:
            if settings.safe_mode and _is_nsfw_item(exact):
                continue
            normalized.append(_normalize_item(exact, {"exact_match": True}))

    if isinstance(resp, BingResponse) and getattr(resp, "best_guess", None):
        meta["best_guess"] = str(resp.best_guess)

    if isinstance(resp, CopyseekerResponse):
        if getattr(resp, "best_guess_label", None):
            meta["best_guess"] = str(resp.best_guess_label)
        if getattr(resp, "entities", None):
            meta["entities"] = str(resp.entities)

    raw_items = getattr(resp, "raw", None) or []
    seen_keys: set[tuple[str, str]] = {(i.url, i.thumbnail) for i in normalized if i.url or i.thumbnail}

    for item in raw_items:
        if settings.safe_mode and _is_nsfw_item(item):
            continue
        card = _normalize_item(item)
        # 过滤完全空壳结果
        if not (card.url or card.thumbnail or card.extra.get("characters")):
            continue
        dedup_key = (card.url, card.thumbnail)
        if (card.url or card.thumbnail) and dedup_key in seen_keys:
            continue
        seen_keys.add(dedup_key)
        normalized.append(card)
        if len(normalized) >= settings.max_results_per_engine:
            break

    return normalized, meta


def _build_engine_instance(engine_key: str, settings: Settings) -> Any:
    """根据引擎 key 与服务端配置实例化异步引擎。"""
    req_kwargs: dict[str, Any] = {
        "timeout": settings.engine_timeout_seconds,
    }
    if settings.http_proxy:
        req_kwargs["proxies"] = settings.http_proxy

    if engine_key == "bing":
        return Bing(**req_kwargs)
    if engine_key == "baidu":
        return BaiDu(**req_kwargs)
    if engine_key == "copyseeker":
        return Copyseeker(**req_kwargs)
    if engine_key == "yandex":
        return Yandex(**req_kwargs)
    if engine_key == "tineye":
        return Tineye(**req_kwargs)
    if engine_key == "saucenao":
        # 安全模式下设置 hide=3（隐藏露骨与可疑内容）
        return SauceNAO(
            api_key=settings.saucenao_api_key,
            hide=3 if settings.safe_mode else 0,
            numres=10,
            **req_kwargs,
        )
    if engine_key == "tracemoe":
        return TraceMoe(mute=True, size="m", **req_kwargs)
    if engine_key == "animetrace":
        return AnimeTrace(**req_kwargs)
    if engine_key == "ascii2d":
        return Ascii2D(base_url="https://ascii2d.net", **req_kwargs)
    if engine_key == "iqdb":
        return Iqdb(**req_kwargs)
    if engine_key == "google_lens":
        if not settings.google_nid_cookie:
            raise RuntimeError("服务端未配置 Google NID Cookie，暂不可用。")
        return GoogleLens(cookies=settings.google_nid_cookie, **req_kwargs)

    raise ValueError(f"不支持的搜索引擎: {engine_key}")


def _humanize_error(engine_key: str, exc: Exception) -> str:
    """将晦涩的底层异常转为面向普通用户的中文提示。"""
    msg = str(exc)
    lowered = msg.lower()
    if "429" in msg or "too many requests" in lowered or "rate limit" in lowered:
        return "该引擎当前请求频率受限，请稍后再试或切换其他引擎。"
    if "403" in msg or "forbidden" in lowered or "cloudflare" in lowered or "captcha" in lowered:
        return "该引擎触发上游站点安全校验，暂时无法获取结果。"
    if "data-state" in lowered and engine_key == "yandex":
        return "Yandex 当前触发安全验证或页面结构变更，暂时未返回结果。"
    if "bcid not found" in lowered and engine_key == "bing":
        return "Bing 未能生成图像标识，可能受当前网络地区跳转或上游页面变动影响。"
    if "connect" in lowered or "proxy" in lowered or "ssl" in lowered:
        return "连接上游搜索引擎失败，请稍后重试。"
    return f"查询失败：{msg[:140]}" if msg else "查询失败，请稍后重试。"


async def run_single_engine(
    engine_key: str,
    *,
    settings: Settings,
    cache: TTLCache[EngineSearchOutcome],
    fingerprint: str,
    image_bytes: bytes | None = None,
    image_url: str | None = None,
) -> EngineSearchOutcome:
    """异步执行单个引擎搜索（含缓存读取、超时隔离、统一异常处理）。"""
    spec = ENGINE_SPEC_MAP[engine_key]
    cache_key = f"{engine_key}:{fingerprint}:safe={int(settings.safe_mode)}"

    cached_outcome = cache.get(cache_key)
    if cached_outcome is not None:
        return cached_outcome.model_copy(update={"cached": True, "elapsed_ms": 1})

    started = time.perf_counter()
    try:
        engine = _build_engine_instance(engine_key, settings)
        search_kwargs: dict[str, Any] = {}
        if image_bytes is not None:
            search_kwargs["file"] = image_bytes
        elif image_url is not None:
            search_kwargs["url"] = image_url
        else:
            raise ValueError("必须提供图片文件或图片链接。")

        if engine_key == "tracemoe" and settings.tracemoe_api_key:
            search_kwargs["key"] = settings.tracemoe_api_key

        resp = await asyncio.wait_for(
            engine.search(**search_kwargs),
            timeout=settings.engine_timeout_seconds,
        )
        items, meta = _extract_response_items_and_meta(resp, settings)
        elapsed_ms = int((time.perf_counter() - started) * 1000)

        outcome = EngineSearchOutcome(
            engine=engine_key,
            name=spec.name,
            status="ok" if items else "empty",
            elapsed_ms=elapsed_ms,
            cached=False,
            search_url=str(getattr(resp, "url", "") or ""),
            total=len(items),
            items=items,
            meta=meta,
        )
        # 成功结果写入缓存；空结果短缓存（5分钟）避免同一张无结果图反复打上游
        cache.set(
            cache_key,
            outcome,
            ttl_seconds=settings.cache_ttl_seconds if items else min(300, settings.cache_ttl_seconds),
        )
        return outcome
    except asyncio.TimeoutError:
        elapsed_ms = int((time.perf_counter() - started) * 1000)
        return EngineSearchOutcome(
            engine=engine_key,
            name=spec.name,
            status="timeout",
            elapsed_ms=elapsed_ms,
            error=f"查询超时（超过 {int(settings.engine_timeout_seconds)} 秒），已自动跳过。",
        )
    except Exception as exc:
        elapsed_ms = int((time.perf_counter() - started) * 1000)
        return EngineSearchOutcome(
            engine=engine_key,
            name=spec.name,
            status="error",
            elapsed_ms=elapsed_ms,
            error=_humanize_error(engine_key, exc),
        )
