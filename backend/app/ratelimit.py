"""访客 IP 滑动窗口限流、Cloudflare Turnstile 校验与安全输入检查。"""

from __future__ import annotations

import ipaddress
import socket
import time
from collections import deque
from dataclasses import dataclass
from urllib.parse import urlparse

import httpx
from fastapi import Request


@dataclass
class RateLimitResult:
    """限流判定结果。"""

    allowed: bool
    retry_after_seconds: int = 0
    reason: str = ""


class SlidingWindowRateLimiter:
    """基于访客 IP 的分钟级与天级双窗口限流器。"""

    def __init__(self, per_minute: int = 10, per_day: int = 120) -> None:
        self.per_minute = max(1, per_minute)
        self.per_day = max(1, per_day)
        self._minute_hits: dict[str, deque[float]] = {}
        self._day_hits: dict[str, deque[float]] = {}

    def check_and_record(self, client_key: str) -> RateLimitResult:
        now = time.monotonic()

        minute_q = self._minute_hits.setdefault(client_key, deque())
        while minute_q and now - minute_q[0] >= 60.0:
            minute_q.popleft()
        if len(minute_q) >= self.per_minute:
            retry_after = max(1, int(60.0 - (now - minute_q[0])) + 1)
            return RateLimitResult(
                allowed=False,
                retry_after_seconds=retry_after,
                reason=f"请求过于频繁，请 {retry_after} 秒后再试。",
            )

        day_q = self._day_hits.setdefault(client_key, deque())
        while day_q and now - day_q[0] >= 86400.0:
            day_q.popleft()
        if len(day_q) >= self.per_day:
            retry_after = max(60, int(86400.0 - (now - day_q[0])) + 1)
            return RateLimitResult(
                allowed=False,
                retry_after_seconds=retry_after,
                reason="今日免费搜索次数已达上限，请明天再试。",
            )

        minute_q.append(now)
        day_q.append(now)
        return RateLimitResult(allowed=True)

    def clear(self) -> None:
        self._minute_hits.clear()
        self._day_hits.clear()


def extract_client_ip(request: Request, trust_proxy_headers: bool = True) -> str:
    """提取真实访客 IP（优先 Cloudflare / 反向代理头）。"""
    if trust_proxy_headers:
        cf_ip = request.headers.get("cf-connecting-ip")
        if cf_ip and cf_ip.strip():
            return cf_ip.strip()
        xff = request.headers.get("x-forwarded-for")
        if xff:
            first_ip = xff.split(",")[0].strip()
            if first_ip:
                return first_ip
        real_ip = request.headers.get("x-real-ip")
        if real_ip and real_ip.strip():
            return real_ip.strip()
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


async def verify_turnstile_token(
    secret_key: str,
    token: str | None,
    remote_ip: str | None = None,
) -> tuple[bool, str]:
    """调用 Cloudflare Turnstile 站点校验接口。"""
    if not token or not token.strip():
        return False, "请先完成人机安全验证后再搜索。"

    payload = {
        "secret": secret_key,
        "response": token.strip(),
    }
    if remote_ip and remote_ip != "unknown":
        payload["remoteip"] = remote_ip

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(
                "https://challenges.cloudflare.com/turnstile/v0/siteverify",
                data=payload,
            )
            data = resp.json()
    except Exception:
        return False, "人机验证服务暂时不可用，请稍后重试。"

    if data.get("success") is True:
        return True, ""
    return False, "人机验证未通过或已过期，请刷新验证后重试。"


def validate_public_image_url(url: str) -> tuple[bool, str]:
    """校验用户提交的图片 URL，防止非 HTTP 协议和基础 SSRF（内网/回环地址）。"""
    cleaned = url.strip()
    if not cleaned:
        return False, "图片链接不能为空。"
    if len(cleaned) > 2048:
        return False, "图片链接过长，请提供有效的公开图片 URL。"

    parsed = urlparse(cleaned)
    if parsed.scheme not in {"http", "https"}:
        return False, "仅支持 http:// 或 https:// 开头的公开图片链接。"
    if not parsed.hostname:
        return False, "图片链接格式无效，缺少域名。"

    host = parsed.hostname.lower().strip(".")
    if host in {"localhost", "0.0.0.0"} or host.endswith(".local") or host.endswith(".internal"):
        return False, "不允许提交本地或内网地址作为图片链接。"

    # 若 hostname 本身是 IP，直接禁止非公网 IP
    try:
        ip_obj = ipaddress.ip_address(host)
        if not ip_obj.is_global:
            return False, "不允许提交内网或保留 IP 地址。"
        return True, ""
    except ValueError:
        pass

    # 若可快速解析 DNS，拦截指向内网的域名（解析失败不阻断，交由上游判断）
    try:
        infos = socket.getaddrinfo(host, None, proto=socket.IPPROTO_TCP)
        for info in infos:
            addr = info[4][0]
            ip_obj = ipaddress.ip_address(addr)
            if not ip_obj.is_global:
                return False, "目标域名解析到非公网地址，已拒绝请求。"
    except OSError:
        pass

    return True, ""
