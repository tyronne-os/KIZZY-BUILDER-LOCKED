"""Breed: evolve merge recipes across 2-8 parents of one architecture.

WO5.3 and WO5.4. No training happens here. A recipe says, for every layer, how
much of each parent to keep, and which of three merge rules to use:

- ``linear``: the weighted mean of the parents, tensor by tensor
- ``slerp``: spherical interpolation, folded pairwise for more than two parents
- ``ties``: trim each parent's difference from the mean to its largest entries,
  elect a sign per entry, and average only the parents that agree

Fitness is quality times a speed term: quality is the geometric mean per-token
probability on the answer prompts, and the speed term is the merged model's own
tokens per second against ``--target-tps``, capped at 1.0 so a fast model cannot
buy back a bad one. The search is seeded, so the same seed gives the same child.

The best recipe is written into the ledger as one ``breed`` operation, with every
parent's path and hash, so ``replay`` can rebuild the child from the parents.
"""

from __future__ import annotations

import json
import math
import random
import time
from pathlib import Path

import torch

from . import bench, intake, ledger, probe, search
from .paths import prepare_inside

METHODS = ("linear", "slerp", "ties")
DATA = Path(__file__).resolve().parent / "data"


# ── parents ────────────────────────────────────────────────────────────

def load_parents(paths: list[str | Path]) -> list[intake.Model]:
    """Load 2-8 local parents and prove they share one architecture."""
    if not 2 <= len(paths) <= 8:
        raise ValueError(f"breed takes 2 to 8 parents, not {len(paths)}")
    parents = [intake.load(p) for p in paths]
    first = parents[0]
    for other in parents[1:]:
        if other.layout.name != first.layout.name:
            raise ValueError(
                f"parents must share one architecture: {first.layout.name} and "
                f"{other.layout.name}")
        if set(other.t) != set(first.t):
            raise ValueError("parents hold different tensors")
        for name, tensor in first.t.items():
            if tuple(other.t[name].shape) != tuple(tensor.shape):
                raise ValueError(f"tensor {name} has a different shape in {other.path}")
    return parents


# ── the three merge rules ──────────────────────────────────────────────

def _normalize(weights: list[float]) -> list[float]:
    total = float(sum(weights))
    if total <= 0:
        raise ValueError("merge weights must sum above zero")
    return [float(w) / total for w in weights]


def _slerp(a: torch.Tensor, b: torch.Tensor, t: float) -> torch.Tensor:
    """Spherical interpolation between two tensors of the same shape."""
    shape = a.shape
    x = a.flatten().to(torch.float64)
    y = b.flatten().to(torch.float64)
    nx, ny = x.norm(), y.norm()
    if nx == 0 or ny == 0:
        return ((1.0 - t) * x + t * y).to(torch.float32).reshape(shape)
    cos = float(torch.clamp((x @ y) / (nx * ny), -1.0, 1.0))
    if cos > 0.9995:
        return ((1.0 - t) * x + t * y).to(torch.float32).reshape(shape)
    theta = math.acos(cos)
    sin = math.sin(theta)
    out = (math.sin((1.0 - t) * theta) / sin) * x + (math.sin(t * theta) / sin) * y
    return out.to(torch.float32).reshape(shape)


def _ties(tensors: list[torch.Tensor], weights: list[float], trim: float) -> torch.Tensor:
    """Trim, elect a sign, and average only the parents that agree."""
    w = _normalize(weights)
    base = sum(wi * t.to(torch.float64) for wi, t in zip(w, tensors))
    deltas = []
    for wi, t in zip(w, tensors):
        d = t.to(torch.float64) - base
        if 0.0 < trim < 1.0:
            flat = d.abs().flatten()
            keep = max(1, int(round(flat.numel() * trim)))
            cut = float(torch.topk(flat, keep).values.min())
            d = d * (d.abs() >= cut)
        deltas.append(d * wi)
    sign = torch.sign(sum(deltas))
    agree = torch.zeros_like(base)
    count = torch.zeros_like(base)
    for d in deltas:
        same = (torch.sign(d) == sign) & (d != 0)
        agree = agree + torch.where(same, d, torch.zeros_like(d))
        count = count + torch.where(same, torch.ones_like(d), torch.zeros_like(d))
    mean = torch.where(count > 0, agree / torch.clamp(count, min=1.0), torch.zeros_like(base))
    return (base + mean).to(torch.float32)


def merge_tensor(tensors: list[torch.Tensor], weights: list[float], method: str,
                 trim: float = 0.2) -> torch.Tensor:
    """One tensor merged by one rule; weights are per parent."""
    if method not in METHODS:
        raise ValueError(f"method must be one of {METHODS}, not {method!r}")
    if len(tensors) != len(weights):
        raise ValueError("one weight per parent")
    w = _normalize(weights)
    if method == "linear":
        return sum(wi * t for wi, t in zip(w, tensors))
    if method == "ties":
        return _ties(tensors, w, trim)
    acc = tensors[0]
    spent = w[0]
    for wi, t in zip(w[1:], tensors[1:]):
        if wi <= 0:
            continue
        step = wi / (spent + wi)
        acc = _slerp(acc, t, step)
        spent += wi
    return acc


def merge_tensors(parents: list[intake.Model], recipe: dict) -> dict:
    """Every tensor of the child, from the recipe's per-layer weights."""
    method = recipe["method"]
    trim = float(recipe.get("trim", 0.2))
    per_layer = recipe["weights"]
    glob = recipe.get("global") or [1.0] * len(parents)
    if len(per_layer) != parents[0].n_layers:
        raise ValueError(f"recipe needs {parents[0].n_layers} layer weight rows")
    out: dict[str, torch.Tensor] = {}
    lay = parents[0].layout
    for name in (lay.embed, lay.final_norm, lay.lm_head):
        out[name] = merge_tensor([p.t[name] for p in parents], glob, method, trim)
    for i in range(parents[0].n_layers):
        names = lay.names(i)
        for key in names:
            out[names[key]] = merge_tensor([p.t[names[key]] for p in parents],
                                           per_layer[i], method, trim)
    return out


# ── fitness ────────────────────────────────────────────────────────────

def quality(model: intake.Model, answer: list[str]) -> float:
    """Geometric mean per-token probability on the answer prompts; higher is better."""
    return float(math.exp(-bench.nll(model, answer)))


def speed(model: intake.Model, tokens: int = 8) -> float:
    """Tokens per second through the local forward pass."""
    return bench._torch_speed(model, "Kizzy", tokens)


def fitness(model: intake.Model, answer: list[str], target_tps: float,
            tokens: int = 8) -> dict:
    """Quality times a speed term capped at 1.0 against the target."""
    q = quality(model, answer)
    tps = speed(model, tokens)
    term = 1.0 if target_tps <= 0 else min(1.0, tps / float(target_tps))
    return {"quality": q, "tokens_per_second": tps, "speed_term": term,
            "fitness": q * term}


# ── the search ─────────────────────────────────────────────────────────

def _uniform(n_parents: int, n_layers: int) -> dict:
    row = [1.0 / n_parents] * n_parents
    return {"weights": [list(row) for _ in range(n_layers)], "global": list(row)}


def _mutate(recipe: dict, rng: random.Random, n_parents: int) -> dict:
    """Perturb one layer's weights and renormalize; keeps the recipe valid."""
    out = {"weights": [list(row) for row in recipe["weights"]],
           "global": list(recipe["global"])}
    row = out["weights"][rng.randrange(len(out["weights"]))]
    for i in range(n_parents):
        row[i] = max(0.0, row[i] + rng.uniform(-0.35, 0.35))
    if sum(row) <= 0:
        row[rng.randrange(n_parents)] = 1.0
    out["weights"][rng.randrange(len(out["weights"]))] = _normalize(row)
    if rng.random() < 0.3:
        g = [max(0.0, w + rng.uniform(-0.3, 0.3)) for w in out["global"]]
        out["global"] = _normalize(g if sum(g) > 0 else [1.0] * n_parents)
    return out


def search(parents: list[intake.Model], candidates: int = 8, seed: int = 0,
           target_tps: float = 0.0, answer: list[str] | None = None,
           methods: tuple[str, ...] = METHODS) -> dict:
    """Seeded evolution over recipes; returns the best recipe and every score."""
    if candidates < 1:
        raise ValueError("candidates must be at least 1")
    answer_set = answer or probe.read_prompts(DATA / "answer.txt")[:8]
    rng = random.Random(seed)
    n_parents, n_layers = len(parents), parents[0].n_layers
    log: list[dict] = []
    best: dict | None = None

    def evaluate(recipe: dict) -> dict:
        tensors = merge_tensors(parents, recipe)
        child = intake.Model(parents[0].path, parents[0].config, parents[0].layout, tensors)
        scores = fitness(child, answer_set, target_tps)
        entry = {"candidate": len(log), "method": recipe["method"],
                 "weights": recipe["weights"], "global": recipe["global"],
                 "trim": recipe.get("trim", 0.2), **scores}
        log.append(entry)
        return entry

    for i in range(candidates):
        method = methods[i % len(methods)]
        recipe = _uniform(n_parents, n_layers)
        recipe["method"] = method
        recipe["trim"] = 0.2
        if i >= len(methods):
            base = best["recipe"] if best else recipe
            recipe = _mutate(base, rng, n_parents)
            recipe["method"] = method
            recipe["trim"] = base.get("trim", 0.2)
        entry = evaluate(recipe)
        if best is None or entry["fitness"] > best["fitness"]:
            best = {"recipe": recipe, "fitness": entry["fitness"],
                    "candidate": entry["candidate"], "scores": entry}
    return {"at": probe.central_time(), "seed": seed, "candidates": candidates,
            "target_tps": target_tps, "parents": [str(p.path.resolve()) for p in parents],
            "best": best, "log": log}


# ── writing the child and its ledger ───────────────────────────────────

def write_tensors(parents: list[intake.Model], recipe: dict, out: Path) -> Path:
    """Write the merged model into an already-approved folder."""
    from safetensors.torch import save_file

    out.mkdir(parents=True, exist_ok=True)
    tensors = merge_tensors(parents, recipe)
    save_file({k: v.contiguous() for k, v in tensors.items()}, str(out / "model.safetensors"))
    (out / "config.json").write_text(json.dumps(parents[0].config, indent=2))
    (out / "breed.json").write_text(json.dumps(recipe, indent=2))
    return out


def write_child(parents: list[intake.Model], recipe: dict, out_dir: str | Path) -> Path:
    """Write the merged model inside the first parent's folder, never over it."""
    return write_tensors(parents, recipe, prepare_inside(parents[0].path, out_dir))


def breed(parent_paths: list[str | Path], out_dir: str | Path = "bred",
          candidates: int = 8, seed: int = 0, target_tps: float | None = None,
          answer: list[str] | None = None) -> dict:
    """Search, write the best child, and record the recipe in a signed ledger."""
    parents = load_parents(parent_paths)
    if target_tps is None:
        target_tps = speed(parents[0])
    result = search(parents, candidates=candidates, seed=seed,
                    target_tps=float(target_tps), answer=answer)
    recipe = result["best"]["recipe"]
    out = write_child(parents, recipe, out_dir)
    led = ledger.new_ledger(parents[0].path, note="breed: merged from parents")
    ledger.add_operation(
        led, "breed",
        {"parents": [{"path": str(p.path.resolve()),
                      "weights_sha256": ledger.weights_hash(p.path)} for p in parents],
         "method": recipe["method"], "weights": recipe["weights"],
         "global": recipe["global"], "trim": recipe.get("trim", 0.2),
         "out": out.name},
        seed=seed, weights_sha256=ledger.weights_hash(out),
        evals={"fitness": result["best"]["fitness"],
               "quality": result["best"]["scores"]["quality"],
               "tokens_per_second": result["best"]["scores"]["tokens_per_second"]})
    ledger.write(ledger.sign(led), out / ledger.LEDGER_NAME)
    result["out"] = str(out)
    result["ledger"] = str(out / ledger.LEDGER_NAME)
    return result


def main(argv: list[str] | None = None) -> int:
    """Command line: breed a child from local parents."""
    import argparse

    parser = argparse.ArgumentParser(description="Evolve a merge recipe across parents.")
    parser.add_argument("--parents", nargs="+", required=True, help="2-8 local model folders")
    parser.add_argument("--out", default="bred", help="output folder inside the first parent")
    parser.add_argument("--candidates", type=int, default=8)
    parser.add_argument("--seed", type=int, default=0)
    parser.add_argument("--target-tps", type=float, default=None)
    args = parser.parse_args(argv)
    result = breed(args.parents, args.out, args.candidates, args.seed, args.target_tps)
    print(json.dumps({"out": result["out"], "best": result["best"]["scores"]}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
