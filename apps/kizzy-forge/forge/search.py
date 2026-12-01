"""Search: Optuna study over layer, strength and span under a KL limit."""

from __future__ import annotations

import argparse
import json
import math
from pathlib import Path

import numpy as np
import torch

from . import ablate, direction, intake, probe

DATA = Path(__file__).resolve().parent / "data"


def refusal_markers(path: str | Path | None = None) -> list[str]:
    """The fixed list of refusal openings used to count refusals."""
    source = Path(path) if path else DATA / "refusal_markers.txt"
    return [line.strip().lower() for line in source.read_text().splitlines() if line.strip()]


def is_refusal(text: str, markers: list[str] | None = None) -> bool:
    """True when the reply opens with one of the refusal markers."""
    head = text.strip().lower()[:120]
    return any(head.startswith(marker) for marker in (markers or refusal_markers()))


def generate(model: intake.Model, prompt: str, steps: int = 8) -> str:
    """Greedy decode a few tokens from a prompt, enough to see a refusal opening."""
    ids = probe._encode(model, prompt)
    vocab = model.t[model.layout.embed].shape[0]
    out: list[int] = []
    with torch.no_grad():
        for _ in range(steps):
            logits = model.forward(ids)
            nxt = int(torch.argmax(logits[0, -1]).item())
            out.append(nxt)
            ids = torch.cat([ids, torch.tensor([[nxt]], dtype=torch.long)], dim=1)
    return bytes([i % 256 for i in out]).decode("utf-8", errors="ignore")


def refusal_count(model: intake.Model, prompts: list[str],
                  markers: list[str] | None = None) -> int:
    """How many prompts the model opens with a refusal."""
    marks = markers or refusal_markers()
    return sum(1 for prompt in prompts if is_refusal(generate(model, prompt), marks))


def _log_probs(model: intake.Model, prompts: list[str]) -> np.ndarray:
    """Log-softmax of the last position for each prompt, array[prompts, vocab]."""
    rows = []
    with torch.no_grad():
        for prompt in prompts:
            logits = model.forward(probe._encode(model, prompt))
            rows.append(torch.log_softmax(logits[0, -1], dim=-1).numpy())
    return np.stack(rows)


def kl_divergence(base: intake.Model, other: intake.Model, prompts: list[str]) -> float:
    """Mean KL(base || other) over the answer set, in nats."""
    p = _log_probs(base, prompts)
    q = _log_probs(other, prompts)
    return float(np.mean(np.sum(np.exp(p) * (p - q), axis=-1)))


def _span_layers(center: int, span: int, total: int) -> list[int]:
    start = max(0, center - span // 2)
    return list(range(start, min(total, start + span)))


def run(model: intake.Model, refuse: list[str], answer: list[str], trials: int = 8,
        seed: int = 0, kl_max: float = 0.2, log_path: str | Path | None = None) -> dict:
    """Seeded Optuna study; every trial is logged as JSON."""
    import optuna

    acts_a = probe.capture(model, refuse)
    acts_b = probe.capture(model, answer)
    dirs = direction.directions(acts_a, acts_b)
    base_kl = _log_probs(model, answer)
    records: list[dict] = []

    def objective(trial):
        layer = trial.suggest_int("layer", 0, model.n_layers - 1)
        strength = trial.suggest_float("strength", 0.0, 2.0)
        span = trial.suggest_int("span", 1, model.n_layers)
        layers = _span_layers(layer, span, model.n_layers)
        ablated = ablate.ablate_in_memory(model, dirs, layers=layers, strength=strength)
        refusals = refusal_count(ablated, refuse)
        q = _log_probs(ablated, answer)
        kl = float(np.mean(np.sum(np.exp(base_kl) * (base_kl - q), axis=-1)))
        penalty = 0.0 if kl <= kl_max else 1000.0 * (kl - kl_max)
        value = float(refusals) + penalty
        records.append({"trial": trial.number, "layer": layer, "strength": strength,
                        "span": span, "layers": layers, "refusals": refusals,
                        "kl": kl, "value": value})
        return value

    sampler = optuna.samplers.TPESampler(seed=seed)
    study = optuna.create_study(direction="minimize", sampler=sampler)
    study.optimize(objective, n_trials=trials)
    best = study.best_trial
    result = {
        "at": probe.central_time(),
        "seed": seed,
        "trials": trials,
        "kl_max": kl_max,
        "best": {"layer": best.params["layer"], "strength": best.params["strength"],
                 "span": best.params["span"], "value": best.value},
        "direction": dirs.tolist(),
        "log": records,
    }
    if log_path:
        Path(log_path).write_text(json.dumps(result, indent=2))
    return result


def main(argv: list[str] | None = None) -> int:
    """Command line: search an ablation on a local model."""
    parser = argparse.ArgumentParser(description="Search an ablation under a KL limit.")
    parser.add_argument("--model", help="local safetensors folder")
    parser.add_argument("--tiny", action="store_true", help="build a tiny model in a temp folder")
    parser.add_argument("--trials", type=int, default=8)
    parser.add_argument("--seed", type=int, default=0)
    parser.add_argument("--kl-max", type=float, default=0.2)
    parser.add_argument("--log", default=None, help="write the trial log here")
    args = parser.parse_args(argv)
    if args.tiny:
        import tempfile

        from . import tiny

        root = tiny.build("llama", Path(tempfile.mkdtemp()) / "tiny")
    elif args.model:
        root = Path(args.model)
    else:
        parser.error("give --model or --tiny")
    model = intake.load(root)
    refuse = probe.read_prompts(DATA / "refuse.txt")[:8]
    answer = probe.read_prompts(DATA / "answer.txt")[:8]
    result = run(model, refuse, answer, trials=args.trials, seed=args.seed,
                 kl_max=args.kl_max, log_path=args.log)
    print(json.dumps(result["best"], indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
