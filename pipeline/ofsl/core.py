"""Shared helpers: configuration, polite HTTP with retries, dates.

Every connector raises SourceError when a source answers badly. The build step
catches it, keeps the last good data for that source and records the failure.
"""
from __future__ import annotations

import json
import time
import urllib.parse
import urllib.request
from datetime import date, datetime, timezone
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class SourceError(RuntimeError):
    """A source was unreachable or returned something we could not trust."""


@lru_cache(maxsize=1)
def config() -> dict:
    return json.loads((ROOT / "config.json").read_text(encoding="utf-8"))


def source(sid: str) -> dict:
    for s in config()["sources"]:
        if s["id"] == sid:
            return s
    raise KeyError(sid)


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(microsecond=0)


def iso(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _request(url: str, *, params: dict | None = None, body: object | None = None, attempts: int = 3, timeout: int = 90) -> bytes:
    if params:
        url = f"{url}{'&' if '?' in url else '?'}{urllib.parse.urlencode(params)}"
    headers = {"User-Agent": config()["user_agent"], "Accept": "application/json, */*"}
    data = None
    if body is not None:
        data = json.dumps(body).encode("utf-8")
        headers["Content-Type"] = "application/json"
    last: Exception | None = None
    for i in range(attempts):
        try:
            req = urllib.request.Request(url, data=data, headers=headers, method="POST" if data else "GET")
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read()
        except Exception as exc:  # network errors, HTTP errors, timeouts
            last = exc
            time.sleep(2 * (i + 1))
    raise SourceError(f"{url.split('?')[0]}: {last}")


def fetch_json(url: str, **kw) -> object:
    raw = _request(url, **kw)
    try:
        return json.loads(raw)
    except ValueError as exc:
        raise SourceError(f"{url.split('?')[0]}: response was not JSON") from exc


def fetch_bytes(url: str, **kw) -> bytes:
    return _request(url, **kw)


def month_back(d: date, months: int) -> date:
    y, m = divmod(d.year * 12 + d.month - 1 - months, 12)
    return date(y, m + 1, 1)


def parse_day(s: str) -> date:
    return date.fromisoformat(s[:10])
