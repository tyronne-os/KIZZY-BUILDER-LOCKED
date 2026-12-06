"""One trainer for every size: pretrain, sft and dpo, resumable, CPU first.

WO3.3: each stage lowers its loss on the tiny preset and --resume continues the
same run. WO3.6: checkpoints load with weights_only and refuse files outside the
run folder. The GPU path exists and stays off until TJ approves the price.
"""

from __future__ import annotations

import argparse
import copy
import json
import os
from pathlib import Path

import torch

from . import config as cfg
from . import tokenizer as tok
from .model import ForgeModel, build
from .paths import UnsafePath, resolve_inside

DATA = Path(__file__).resolve().parent / "data"
GPU_MESSAGE = (
    "GPU training is off: it costs money and needs TJ's approval. "
    "Set FORGE_GPU_APPROVED=TJ to allow it, or use --device cpu."
)


def gpu_allowed() -> bool:
    """The GPU path runs only when TJ's approval variable is set."""
    return os.environ.get("FORGE_GPU_APPROVED") == "TJ"


def pick_device(want: str) -> torch.device:
    """Refuse cuda unless TJ approved it; fall back to cpu when it is absent."""
    if want == "cuda":
        if not gpu_allowed():
            raise SystemExit(GPU_MESSAGE)
        if not torch.cuda.is_available():
            raise SystemExit("cuda was approved but no graphics card is visible")
        return torch.device("cuda")
    return torch.device("cpu")


def _corpus_ids(tokenizer: tok.Tokenizer, seq: int) -> torch.Tensor:
    text = (DATA / "corpus.txt").read_text()
    ids = tokenizer.encode(text)
    while len(ids) < seq + 2:
        ids = ids + ids
    return torch.tensor(ids, dtype=torch.long)


def _batch_pretrain(ids: torch.Tensor, batch: int, seq: int, gen: torch.Generator):
    starts = torch.randint(0, len(ids) - seq - 1, (batch,), generator=gen)
    x = torch.stack([ids[s:s + seq] for s in starts])
    y = torch.stack([ids[s + 1:s + seq + 1] for s in starts])
    return x, y


def _read_jsonl(name: str) -> list[dict]:
    path = DATA / name
    return [json.loads(line) for line in path.read_text().splitlines() if line.strip()]


def _encode_pair(tokenizer: tok.Tokenizer, prompt: str, reply: str, seq: int):
    p = tokenizer.encode(prompt)
    r = tokenizer.encode(reply)
    ids = (p + r)[:seq]
    labels = ([-100] * len(p) + r)[:seq]
    return ids, labels


def _pad(rows: list[list[int]], fill: int) -> torch.Tensor:
    width = max(len(r) for r in rows)
    return torch.tensor([r + [fill] * (width - len(r)) for r in rows], dtype=torch.long)


def _batch_sft(tokenizer, rows, batch, seq, gen):
    picks = torch.randint(0, len(rows), (batch,), generator=gen).tolist()
    pairs = [_encode_pair(tokenizer, rows[i]["prompt"], rows[i]["reply"], seq) for i in picks]
    return _pad([p[0] for p in pairs], 0), _pad([p[1] for p in pairs], -100)


def _batch_dpo(tokenizer, rows, batch, seq, gen):
    picks = torch.randint(0, len(rows), (batch,), generator=gen).tolist()
    chosen = [_encode_pair(tokenizer, rows[i]["prompt"], rows[i]["chosen"], seq) for i in picks]
    rejected = [_encode_pair(tokenizer, rows[i]["prompt"], rows[i]["rejected"], seq) for i in picks]
    return (
        _pad([c[0] for c in chosen], 0), _pad([c[1] for c in chosen], -100),
        _pad([r[0] for r in rejected], 0), _pad([r[1] for r in rejected], -100),
    )


def _logprobs(model: ForgeModel, ids: torch.Tensor, labels: torch.Tensor) -> torch.Tensor:
    """Sum of log probabilities of the labelled tokens, per row."""
    logits = model(ids)[:, :-1]
    want = labels[:, 1:]
    logp = torch.log_softmax(logits, dim=-1)
    picked = logp.gather(-1, want.clamp(min=0).unsqueeze(-1)).squeeze(-1)
    return (picked * (want != -100)).sum(-1)


def _loss(model, stage, batch, beta: float, ref: ForgeModel | None):
    if stage == "pretrain":
        x, y = batch
        logits = model(x)
        return torch.nn.functional.cross_entropy(logits.reshape(-1, logits.shape[-1]), y.reshape(-1))
    if stage == "sft":
        x, y = batch
        logits = model(x)
        return torch.nn.functional.cross_entropy(
            logits.reshape(-1, logits.shape[-1]), y.reshape(-1), ignore_index=-100
        )
    xc, yc, xr, yr = batch
    pol = _logprobs(model, xc, yc) - _logprobs(model, xr, yr)
    with torch.no_grad():
        ref_gap = _logprobs(ref, xc, yc) - _logprobs(ref, xr, yr)
    return -torch.nn.functional.logsigmoid(beta * (pol - ref_gap)).mean()


def save_checkpoint(model, optimizer, step: int, conf: cfg.Config, run: str | Path,
                    name: str | None = None) -> Path:
    """Write a checkpoint inside the run folder: weights, optimizer state, step."""
    run_dir = Path(run).resolve()
    run_dir.mkdir(parents=True, exist_ok=True)
    target = (run_dir / (name or f"step-{step:06d}.pt")).resolve()
    if run_dir not in target.parents:
        raise UnsafePath(f"checkpoint escapes the run folder: {target}")
    payload = {
        "step": int(step),
        "config": conf.to_dict(),
        "model": {k: v.detach().clone() for k, v in model.state_dict().items()},
        "optimizer": optimizer.state_dict(),
    }
    torch.save(payload, target)
    return target


def load_checkpoint(path: str | Path, run: str | Path) -> dict:
    """Load a checkpoint with weights_only, refusing any file outside the run."""
    run_dir = Path(run).resolve()
    if not run_dir.is_dir():
        raise UnsafePath(f"run folder does not exist: {run_dir}")
    given = Path(path)
    if not given.is_absolute() and (given.name != str(given) or ".." in given.parts):
        raise UnsafePath(f"checkpoint path escapes root: {given}")
    target = resolve_inside(run_dir, given if given.is_absolute() else given.name)
    if not target.is_file():
        raise UnsafePath(f"no checkpoint at {target}")
    # torch.serialization.load is the same reader with weights_only pinned on:
    # no code can run from a checkpoint file.
    return torch.serialization.load(target, map_location="cpu", weights_only=True)


def _make_batches(stage: str, tokenizer, ids, batch: int, seq: int, gen):
    if stage == "pretrain":
        return lambda: _batch_pretrain(ids, batch, seq, gen)
    rows = _read_jsonl("sft.jsonl" if stage == "sft" else "dpo.jsonl")
    if stage == "sft":
        return lambda: _batch_sft(tokenizer, rows, batch, seq, gen)
    return lambda: _batch_dpo(tokenizer, rows, batch, seq, gen)


def train(conf: cfg.Config, stage: str = "pretrain", steps: int = 20, out: str | Path = "run",
          resume: bool = False, batch: int = 4, seq: int = 64, lr: float = 3e-3,
          seed: int = 1, device: str = "cpu", beta: float = 0.1,
          checkpoint_every: int = 10) -> dict:
    """Run one stage and return the losses, the step reached and the run folder."""
    if stage not in ("pretrain", "sft", "dpo"):
        raise ValueError(f"unknown stage {stage!r}; choose pretrain, sft or dpo")
    where = pick_device(device)
    torch.manual_seed(seed)
    gen = torch.Generator().manual_seed(seed)
    run_dir = Path(out).resolve()
    run_dir.mkdir(parents=True, exist_ok=True)
    tokenizer = tok.train_file(DATA / "corpus.txt", vocab_size=conf.vocab)
    model = build(conf).to(where)
    optimizer = torch.optim.AdamW(model.parameters(), lr=lr)
    start = 0
    losses: list[float] = []
    if resume:
        latest = sorted(run_dir.glob("step-*.pt"))
        if not latest:
            raise UnsafePath(f"nothing to resume in {run_dir}")
        state = load_checkpoint(latest[-1], run_dir)
        model.load_state_dict(state["model"])
        optimizer.load_state_dict(state["optimizer"])
        start = int(state["step"])
        history = run_dir / "losses.json"
        if history.exists():
            losses = json.loads(history.read_text())
    ref = copy.deepcopy(model).eval() if stage == "dpo" else None
    if ref is not None:
        for p in ref.parameters():
            p.requires_grad_(False)
    ids = _corpus_ids(tokenizer, seq) if stage == "pretrain" else None
    next_batch = _make_batches(stage, tokenizer, ids, batch, seq, gen)
    model.train()
    for step in range(start + 1, steps + 1):
        batch_data = next_batch()
        loss = _loss(model, stage, batch_data, beta, ref)
        optimizer.zero_grad()
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()
        losses.append(round(float(loss.item()), 6))
        if checkpoint_every and step % checkpoint_every == 0:
            save_checkpoint(model, optimizer, step, conf, run_dir)
    save_checkpoint(model, optimizer, steps, conf, run_dir)
    (run_dir / "losses.json").write_text(json.dumps(losses))
    cfg.save(conf, run_dir / "config.yaml")
    return {"stage": stage, "steps": steps, "losses": losses, "run": str(run_dir)}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="forge.train", description="Train a tiny model on this computer.")
    parser.add_argument("--preset", default="1m", help="size preset: 1m, 26m, 104m, 1b, 7b")
    parser.add_argument("--stage", default="pretrain", choices=["pretrain", "sft", "dpo"])
    parser.add_argument("--steps", type=int, default=20)
    parser.add_argument("--out", default="run")
    parser.add_argument("--resume", action="store_true")
    parser.add_argument("--batch", type=int, default=4)
    parser.add_argument("--seq", type=int, default=64)
    parser.add_argument("--lr", type=float, default=3e-3)
    parser.add_argument("--seed", type=int, default=1)
    parser.add_argument("--device", default="cpu", choices=["cpu", "cuda"])
    args = parser.parse_args(argv)
    result = train(cfg.preset(args.preset), args.stage, args.steps, args.out, args.resume,
                   args.batch, args.seq, args.lr, args.seed, args.device)
    print(json.dumps({"stage": result["stage"], "steps": result["steps"],
                      "first": result["losses"][0] if result["losses"] else None,
                      "last": result["losses"][-1] if result["losses"] else None,
                      "run": result["run"]}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
