"""Cost guard.

TJ's cap: $2.80 per hour of rented GPU. The harness never rents anything. It only
refuses to run against a rate above the cap, and it records what each run cost so
the ledger can answer "what did that experiment buy us".

Rules:
  * a rate above the cap is refused unless --allow-over-cap is passed;
  * a run records rate, seconds and dollars;
  * --max-usd stops the run before it spends past a budget.
"""
from __future__ import annotations

import time

CAP_USD_PER_HOUR = 2.80


class RateAboveCap(RuntimeError):
    pass


def check_rate(rate_per_hour: float | None, allow_over_cap: bool = False) -> float | None:
    if rate_per_hour is None:
        return None
    if rate_per_hour < 0:
        raise ValueError("rate cannot be negative")
    if rate_per_hour > CAP_USD_PER_HOUR and not allow_over_cap:
        raise RateAboveCap(
            f"${rate_per_hour:.2f}/hr is above the ${CAP_USD_PER_HOUR:.2f}/hr cap. "
            "TJ sets the cap; pass --allow-over-cap only with a new instruction."
        )
    return rate_per_hour


class CostMeter:
    def __init__(self, rate_per_hour: float | None = None, max_usd: float | None = None,
                 allow_over_cap: bool = False):
        self.rate = check_rate(rate_per_hour, allow_over_cap)
        self.max_usd = max_usd
        self.started = None
        self.stopped = None

    def start(self):
        self.started = time.time()
        return self

    def stop(self):
        self.stopped = time.time()
        return self

    def seconds(self) -> float:
        if self.started is None:
            return 0.0
        return (self.stopped or time.time()) - self.started

    def usd(self) -> float:
        if self.rate is None:
            return 0.0
        return round(self.rate * self.seconds() / 3600.0, 4)

    def would_exceed(self) -> bool:
        return self.max_usd is not None and self.usd() >= self.max_usd

    def summary(self) -> dict:
        return {
            "rate_per_hour": self.rate,
            "cap_per_hour": CAP_USD_PER_HOUR,
            "seconds": round(self.seconds(), 2),
            "usd": self.usd(),
            "max_usd": self.max_usd,
            "over_cap": bool(self.rate and self.rate > CAP_USD_PER_HOUR),
        }
