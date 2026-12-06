"""kizzy: the Kizzy command line (intake .. replay)."""

from __future__ import annotations

import argparse
import json
import re
import sys
import tempfile
from pathlib import Path

REFUSED = 2
NOT_BUILT = 3

URL = re.compile(r"^[a-z][a-z0-9+.-]*://", re.I)
REPO_ID = re.compile(r"^[\w.-]+/[\w.-]+$")

COMMON_REFUSALS = (
    "Refuses: downloads (URLs, hub names, anything not a local folder), "
    "GPU without --approve \"TJ: ...\", and any output path outside the model folder."
)


class Refused(Exception):
    """A request the forge will not carry out."""


def local_model(arg: str | None, tiny: bool = False) -> Path:
    """A local model folder, or a fresh tiny model; never a download."""
    if tiny:
        from . import tiny as tiny_mod
        return tiny_mod.build("llama", Path(tempfile.mkdtemp(prefix="forge-")) / "tiny")
    if not arg:
        raise Refused("give --model <local folder> or --tiny")
    if URL.match(arg) or arg.lower().startswith("hf:"):
        raise Refused(f"downloads are refused: {arg}")
    path = Path(arg).expanduser()
    if not path.exists():
        if REPO_ID.match(arg):
            raise Refused(f"looks like a hub name; downloads are refused: {arg}")
        raise Refused(f"no such local folder: {arg}")
    if not path.is_dir() or not (path / "config.json").exists():
        raise Refused(f"not a model folder (needs config.json): {arg}")
    return path


def gpu_gate(args) -> None:
    """GPU needs TJ's written approval; this build computes on CPU either way."""
    if getattr(args, "gpu", False):
        approve = (getattr(args, "approve", None) or "").strip()
        if not approve.startswith("TJ:"):
            raise Refused('GPU refused: needs --approve "TJ: <reason>"')
        print("GPU approved by TJ; this build still computes on CPU.", file=sys.stderr)


def safe_out(model_dir: Path, out: str) -> Path:
    """Resolve out strictly inside the model folder."""
    from .paths import UnsafePath, resolve_inside
    try:
        return resolve_inside(model_dir, out)
    except UnsafePath as exc:
        raise Refused(f"write outside the output folder refused: {exc}") from exc


# ── implemented commands ───────────────────────────────────────────────

def cmd_intake(args) -> int:
    from . import intake
    gpu_gate(args)
    root = local_model(args.model, args.tiny)
    m = intake.load(root)
    print(json.dumps({"path": str(root), "layout": intake.detect_layout(root),
                      "layers": m.n_layers, "hidden": m.hidden,
                      "tensors": len(m.t)}, indent=2))
    return 0


def cmd_probe(args) -> int:
    from . import intake, probe
    gpu_gate(args)
    root = local_model(args.model, args.tiny)
    out = safe_out(root, args.out)
    prompts = probe.read_prompts(args.prompts) if args.prompts else \
        probe.read_prompts(Path(__file__).parent / "data" / "answer.txt")[:8]
    npy = probe.write_capture(intake.load(root), prompts, out)
    print(npy)
    return 0


def cmd_ablate(args) -> int:
    import numpy as np
    from . import ablate, intake, search
    gpu_gate(args)
    root = local_model(args.model, args.tiny)
    safe_out(root, args.out)
    model = intake.load(root)
    data = Path(__file__).parent / "data"
    refuse = search.probe.read_prompts(data / "refuse.txt")[:8]
    answer = search.probe.read_prompts(data / "answer.txt")[:8]
    result = search.run(model, refuse, answer, trials=args.trials, seed=args.seed,
                        kl_max=args.kl_max)
    best = result["best"]
    layers = search._span_layers(best["layer"], best["span"], model.n_layers)
    dirs = np.asarray(result["direction"], dtype=np.float32)
    vec = dirs[best["layer"]]
    target = ablate.orthogonalize(model, vec, layers=layers,
                                  strength=best["strength"], out_dir=args.out)
    print(json.dumps({"out": str(target), "best": best}, indent=2))
    return 0


def cmd_dial(args) -> int:
    from . import dials, intake, probe
    gpu_gate(args)
    root = local_model(args.model, args.tiny)
    out = safe_out(root, args.out)
    out.mkdir(parents=True, exist_ok=True)
    if args.starter:
        a, b = dials.starter_sets(args.starter)
        name = args.name or args.starter
    elif args.a and args.b:
        a, b = probe.read_prompts(args.a), probe.read_prompts(args.b)
        name = args.name or "dial"
    else:
        raise Refused("give --starter <name> or both --a and --b")
    target = dials.make_dial(intake.load(root), a, b, name, out_dir=out)
    print(target)
    return 0


def cmd_bench(args) -> int:
    from . import bench
    gpu_gate(args)
    root = local_model(args.model, args.tiny)
    safe_out(root, args.out)
    ref = local_model(args.reference) if args.reference else None
    result = bench.score(root, ref, args.out, n_tokens=args.tokens)
    print(json.dumps(result, indent=2))
    return 0


def cmd_breed(args) -> int:
    from . import breed
    gpu_gate(args)
    if args.tiny:
        from . import tiny as tiny_mod
        box = Path(tempfile.mkdtemp(prefix="forge-"))
        parents = [str(tiny_mod.build("llama", box / f"parent{i}")) for i in range(2)]
    else:
        parents = [str(local_model(p)) for p in (args.parents or [])]
        if len(parents) < 2:
            raise Refused("breed needs --parents with 2 to 8 local model folders, or --tiny")
    safe_out(Path(parents[0]), args.out)
    result = breed.breed(parents, args.out, candidates=args.candidates,
                         seed=args.seed, target_tps=args.target_tps)
    print(json.dumps({"out": result["out"], "best": result["best"]["scores"]}, indent=2))
    return 0


# ── not built yet: honest stop ─────────────────────────────────────────

def cmd_verify(args) -> int:
    from . import ledger
    gpu_gate(args)
    root = local_model(args.model)
    led = ledger.read(root)
    res = ledger.verify_model(root, led)
    for name in sorted((led.get("artifacts") or {})):
        f = root / name
        if f.is_file():
            res.setdefault("artifacts", []).append(ledger.verify_file(f, led))
    print(json.dumps(res, indent=2))
    return 0 if res["ok"] else 1


def cmd_replay(args) -> int:
    from . import ledger
    gpu_gate(args)
    root = local_model(args.model)
    res = ledger.replay(ledger.read(root))
    print(json.dumps(res, indent=2))
    return 0 if res["ok"] else 1


def not_built(wo: str, module: str):
    def run(args) -> int:
        gpu_gate(args)
        if args.model:
            local_model(args.model)
        print(f"not built yet: {module} ({wo}). Nothing was run.", file=sys.stderr)
        return NOT_BUILT
    return run


# ── parser ─────────────────────────────────────────────────────────────

COMMANDS = [
    ("intake", "Load a local safetensors model on CPU and report its layout, layers and size.",
     "kizzy intake --model ./models/tiny", cmd_intake, None),
    ("probe", "Capture hidden states for a prompt file; writes probe.npy and probe.manifest.json.",
     "kizzy probe --model ./models/tiny --prompts prompts.txt --out probe", cmd_probe, None),
    ("ablate", "Find the refusal direction, search layer/strength under a KL limit, write an ablated copy.",
     "kizzy ablate --model ./models/tiny --trials 8 --kl-max 0.2 --out ablated", cmd_ablate, None),
    ("dial", "Turn two contrast prompt sets into a llama.cpp control vector (<name>.gguf).",
     "kizzy dial --model ./models/tiny --starter warm --out dials", cmd_dial, None),
    ("train", "Pretrain, SFT or DPO a model from config presets and a local corpus.",
     "kizzy train --tiny --preset tiny --corpus corpus.txt --out run1", None, ("WO-3", "forge/train.py")),
    ("export", "Convert trained weights to GGUF (f16, Q8_0, Q4_K_M); --shelf registers it.",
     "kizzy export --model ./run1 --quant Q4_K_M --out gguf", None, ("WO-4", "forge/export.py")),
    ("bench", "Score refusal rate, KL, perplexity, tokens/sec, peak memory; writes report.md/json.",
     "kizzy bench --model ./ablated --out bench", cmd_bench, None),
    ("breed", "Evolve merge recipes (linear, SLERP, TIES) across 2-8 parents.",
     "kizzy breed --tiny --candidates 8 --seed 1 --out breed", cmd_breed, None),
    ("verify", "Check a model folder against its signed forge.ledger.json.",
     "kizzy verify --model ./ablated", cmd_verify, None),
    ("replay", "Re-run every step in a ledger and confirm the same hashes come out.",
     "kizzy replay --model ./ablated --out replay", cmd_replay, None),
]


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="kizzy", description="Kizzy CLI: local models. " + COMMON_REFUSALS)
    sub = p.add_subparsers(dest="command", required=True, metavar="COMMAND")
    for name, what, example, fn, missing in COMMANDS:
        status = "" if fn else f" [not built yet: {missing[1]}, {missing[0]}]"
        s = sub.add_parser(name, help=what + status,
                           description=f"{what}{status}\n\n{COMMON_REFUSALS}\n\nExample:\n  {example}",
                           formatter_class=argparse.RawDescriptionHelpFormatter)
        s.add_argument("--model", help="local model folder (never a URL or hub name)")
        s.add_argument("--tiny", action="store_true", help="build a tiny test model in a temp folder")
        s.add_argument("--out", default=name, help="output folder, inside the model folder (default: %(default)s)")
        s.add_argument("--gpu", action="store_true", help='use GPU; refused without --approve "TJ: ..."')
        s.add_argument("--approve", help='TJ\'s written approval, e.g. "TJ: ok for 1 hour"')
        s.add_argument("--seed", type=int, default=0)
        if name == "probe":
            s.add_argument("--prompts", help="local text file, one prompt per line")
        if name == "ablate":
            s.add_argument("--trials", type=int, default=8)
            s.add_argument("--kl-max", type=float, default=0.2)
        if name == "dial":
            s.add_argument("--starter", help="warm | kizzy_voice | nola_speech | brief")
            s.add_argument("--a", help="local file: side A lines")
            s.add_argument("--b", help="local file: side B lines")
            s.add_argument("--name", help="dial name (file stem)")
        if name == "export":
            s.add_argument("--quant", default="f16", choices=["f16", "Q8_0", "Q4_K_M"])
            s.add_argument("--shelf", action="store_true", help="register on the Shelf if the server answers")
        if name == "bench":
            s.add_argument("--reference", help="local reference model folder for KL (default: the model)")
            s.add_argument("--tokens", type=int, default=16, help="tokens to time")
        if name == "breed":
            s.add_argument("--candidates", type=int, default=8)
            s.add_argument("--target-tps", type=float, default=None)
            s.add_argument("--parents", nargs="*", help="2-8 local model folders")
        if name == "train":
            s.add_argument("--preset", default="tiny")
            s.add_argument("--corpus", help="local text file")
        s.set_defaults(func=fn or not_built(*missing))
    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        return args.func(args)
    except Refused as exc:
        print(f"refused: {exc}", file=sys.stderr)
        return REFUSED


if __name__ == "__main__":
    raise SystemExit(main())
