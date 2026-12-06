"""Connectivity probe — measures the route a key unlocks, never the key.

The key is read from an environment variable and held in one local. It is never
written to a record, never printed, and if an upstream body echoes it back it is
scrubbed before the record is built.

What is measured is what the ring compares on the connectivity axis:
`api_latency_ms` (median of the attempts) and `api_success_pct`.
"""
from __future__ import annotations

import json
import os
import statistics
import time
import urllib.error
import urllib.request

DEFAULT_ENV = "NVIDIA_API_KEY"
DEFAULT_PROMPT = "reply with the single word: ready"
KEY_PLACEHOLDER = "<redacted>"


def key_for(env_name: str = DEFAULT_ENV) -> str:
    value = os.environ.get(env_name)
    if not value or not value.strip():
        raise RuntimeError(
            f"{env_name} is not set. Export it in this shell and run again:\n"
            f"  read -r -s {env_name} && export {env_name}   # paste the key at the prompt, it stays out of history"
        )
    return value.strip()


def redact(text: str, key: str) -> str:
    if not key:
        return text
    return text.replace(key, KEY_PLACEHOLDER)


def _payload(model: str, prompt: str, max_tokens: int) -> dict:
    return {
        "model": model,
        "messages": [{"role": "user", "content": prompt}],
        "max_tokens": max_tokens,
        "temperature": 0,
    }


def _post(url: str, key: str, payload: dict, timeout: float) -> tuple[bool, int, float, str]:
    body = json.dumps(payload).encode()
    req = urllib.request.Request(
        url, data=body, method="POST",
        headers={"Content-Type": "application/json", "Accept": "application/json",
                 "Authorization": f"Bearer {key}"},
    )
    started = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            raw = r.read()
            status = r.status
        ok = 200 <= status < 300
        try:
            data = json.loads(raw.decode() or "{}")
        except json.JSONDecodeError:
            data, ok = {"raw": raw[:200].decode(errors="replace")}, False
        return ok, status, (time.perf_counter() - started) * 1000.0, redact(json.dumps(data)[:400], key)
    except urllib.error.HTTPError as e:
        detail = e.read()[:300].decode(errors="replace") if e.fp else ""
        return False, e.code, (time.perf_counter() - started) * 1000.0, redact(detail, key)
    except urllib.error.URLError as e:
        return False, 0, (time.perf_counter() - started) * 1000.0, redact(f"unreachable: {e.reason}", key)
    except TimeoutError:
        return False, 0, (time.perf_counter() - started) * 1000.0, f"timeout after {timeout:g}s"


def probe(url: str, model: str, env_name: str = DEFAULT_ENV, prompt: str = DEFAULT_PROMPT,
          attempts: int = 3, timeout: float = 30.0, max_tokens: int = 8) -> dict:
    """POST one tiny completion a few times and report the route honestly."""
    if attempts < 1:
        raise ValueError("attempts must be at least 1")
    key = key_for(env_name)
    payload = _payload(model, prompt, max_tokens)

    runs = []
    for _ in range(attempts):
        ok, status, ms, detail = _post(url, key, payload, timeout)
        runs.append({"ok": ok, "status": status, "ms": round(ms, 1), "detail": detail})

    good = [r for r in runs if r["ok"]]
    latencies = [r["ms"] for r in good] or [r["ms"] for r in runs]
    metrics = {
        "api_latency_ms": round(statistics.median(latencies), 1),
        "api_success_pct": round(100.0 * len(good) / len(runs), 2),
    }

    record = {
        "at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "url": url, "model": model, "key_env": env_name,
        "attempts": runs, "metrics": metrics,
        "measured": bool(good),
    }
    # last line of defence: a key in a record is a leak, whatever upstream echoed
    blob = json.dumps(record)
    if key in blob:
        record = json.loads(blob.replace(key, KEY_PLACEHOLDER))
    return record
