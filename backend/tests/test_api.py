"""FastAPI 生产后端核心能力自动化测试。"""

from __future__ import annotations

import io
import json
from types import SimpleNamespace
from typing import Any

from fastapi.testclient import TestClient
from PIL import Image

from backend.app.config import Settings
from backend.app.engines import _extract_response_items_and_meta
from backend.app.main import create_app
from PicImageSearch.model import TraceMoeItem


def _make_sample_jpeg() -> bytes:
    img = Image.new("RGB", (64, 64), color=(50, 120, 220))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


def _parse_sse_events(body: str) -> list[tuple[str, dict[str, Any]]]:
    events: list[tuple[str, dict[str, Any]]] = []
    current_event = "message"
    for block in body.strip().split("\n\n"):
        if not block.strip():
            continue
        data_lines: list[str] = []
        for line in block.splitlines():
            if line.startswith("event:"):
                current_event = line.split(":", 1)[1].strip()
            elif line.startswith("data:"):
                data_lines.append(line.split(":", 1)[1].strip())
        if data_lines:
            events.append((current_event, json.loads("\n".join(data_lines))))
    return events


def test_health_and_engines_safe_catalog() -> None:
    app = create_app(Settings(google_nid_cookie=None, safe_mode=True))
    client = TestClient(app)

    health_resp = client.get("/api/health")
    assert health_resp.status_code == 200
    health_data = health_resp.json()
    assert health_data["status"] == "ok"
    assert health_data["safe_mode"] is True

    engines_resp = client.get("/api/engines")
    assert engines_resp.status_code == 200
    payload = engines_resp.json()
    engine_map = {e["key"]: e for e in payload["engines"]}

    # 成人引擎与已弃用引擎不得出现在公开通用目录中
    assert "ehentai" not in engine_map
    assert "google" not in engine_map
    assert "lenso" not in engine_map

    # 默认通用引擎启用
    assert engine_map["bing"]["default_enabled"] is True
    assert engine_map["baidu"]["default_enabled"] is True
    assert engine_map["copyseeker"]["default_enabled"] is True
    # Google Lens 在未配置 NID Cookie 时标记不可用
    assert engine_map["google_lens"]["available"] is False


def test_ssrf_and_invalid_upload_rejected() -> None:
    app = create_app(Settings(rate_limit_enabled=False, max_upload_bytes=1024))
    client = TestClient(app)

    for bad_url in ("http://127.0.0.1/test.jpg", "http://localhost:8080/a.png", "file:///etc/passwd"):
        resp = client.post("/api/search", data={"url": bad_url, "engines": "bing"})
        assert resp.status_code == 400

    # 伪造图片内容应被 Pillow 校验拦截
    resp = client.post(
        "/api/search",
        files={"file": ("fake.jpg", b"not-an-image", "image/jpeg")},
        data={"engines": "bing"},
    )
    assert resp.status_code == 400

    # 超过体积限制应返回 413
    resp = client.post(
        "/api/search",
        files={"file": ("big.jpg", b"x" * 2048, "image/jpeg")},
        data={"engines": "bing"},
    )
    assert resp.status_code == 413


def test_sse_stream_isolation_and_cache(monkeypatch) -> None:
    call_counts = {"bing": 0, "baidu": 0}

    class FakeBing:
        async def search(self, **kwargs: Any) -> Any:
            call_counts["bing"] += 1
            return SimpleNamespace(
                url="https://www.bing.com/images/search?test=1",
                raw=[
                    SimpleNamespace(
                        title="示例测试图",
                        url="https://example.com/page",
                        thumbnail="https://example.com/thumb.jpg",
                        image_url="https://example.com/full.jpg",
                        similarity=95.5,
                    )
                ],
            )

    class FailingBaidu:
        async def search(self, **kwargs: Any) -> Any:
            call_counts["baidu"] += 1
            raise RuntimeError("429 Too Many Requests")

    def fake_builder(engine_key: str, settings: Settings) -> Any:
        if engine_key == "bing":
            return FakeBing()
        if engine_key == "baidu":
            return FailingBaidu()
        raise ValueError(engine_key)

    monkeypatch.setattr("backend.app.engines._build_engine_instance", fake_builder)

    app = create_app(Settings(rate_limit_enabled=False))
    client = TestClient(app)
    img_bytes = _make_sample_jpeg()

    # 第一次请求：bing 成功，baidu 报错，但不阻断流式输出
    resp1 = client.post(
        "/api/search/stream",
        files={"file": ("sample.jpg", img_bytes, "image/jpeg")},
        data={"engines": "bing,baidu"},
    )
    assert resp1.status_code == 200
    events1 = _parse_sse_events(resp1.text)
    event_names = [name for name, _ in events1]
    assert event_names[0] == "meta"
    assert event_names[-1] == "done"
    assert event_names.count("engine_result") == 2

    results_by_engine = {data["engine"]: data for name, data in events1 if name == "engine_result"}
    assert results_by_engine["bing"]["status"] == "ok"
    assert results_by_engine["bing"]["cached"] is False
    assert results_by_engine["bing"]["items"][0]["title"] == "示例测试图"
    assert results_by_engine["baidu"]["status"] == "error"
    assert "频率受限" in results_by_engine["baidu"]["error"]

    # 第二次同图请求：bing 命中缓存不再调用上游
    resp2 = client.post(
        "/api/search/stream",
        files={"file": ("sample.jpg", img_bytes, "image/jpeg")},
        data={"engines": "bing"},
    )
    assert resp2.status_code == 200
    events2 = _parse_sse_events(resp2.text)
    bing_res2 = next(data for name, data in events2 if name == "engine_result")
    assert bing_res2["cached"] is True
    assert call_counts["bing"] == 1


def test_safe_mode_filters_adult_tracemoe_item() -> None:
    adult_item = TraceMoeItem(
        {
            "anilist": {
                "id": 100,
                "isAdult": True,
                "title": {"chinese": "成人内容", "english": "Adult"},
            },
            "filename": "a.mp4",
            "episode": 1,
            "from": 10.0,
            "to": 12.0,
            "similarity": 0.98,
            "video": "https://example.com/v.mp4",
            "image": "https://example.com/i.jpg",
        }
    )
    safe_item = TraceMoeItem(
        {
            "anilist": {
                "id": 200,
                "isAdult": False,
                "title": {"chinese": "正常动画", "english": "Normal"},
            },
            "filename": "b.mp4",
            "episode": 2,
            "from": 20.0,
            "to": 25.0,
            "similarity": 0.96,
            "video": "https://example.com/v2.mp4",
            "image": "https://example.com/i2.jpg",
        }
    )
    fake_resp = SimpleNamespace(raw=[adult_item, safe_item])

    safe_items, _ = _extract_response_items_and_meta(fake_resp, Settings(safe_mode=True))
    assert len(safe_items) == 1
    assert safe_items[0].title == "正常动画"

    all_items, _ = _extract_response_items_and_meta(fake_resp, Settings(safe_mode=False))
    assert len(all_items) == 2


def test_rate_limit_enforced() -> None:
    app = create_app(Settings(rate_limit_enabled=True, rate_limit_per_minute=2, rate_limit_per_day=10))
    client = TestClient(app)

    # 故意传不合法引擎在限流之后，但此处测试前两次会消耗配额
    r1 = client.post("/api/search", data={"url": "https://example.com/1.jpg", "engines": "nonexistent"})
    r2 = client.post("/api/search", data={"url": "https://example.com/2.jpg", "engines": "nonexistent"})
    r3 = client.post("/api/search", data={"url": "https://example.com/3.jpg", "engines": "nonexistent"})
    assert r1.status_code == 400
    assert r2.status_code == 400
    assert r3.status_code == 429
    assert "Retry-After" in r3.headers
