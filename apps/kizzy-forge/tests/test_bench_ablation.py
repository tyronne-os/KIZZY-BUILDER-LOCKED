"""WO5.2: bench scores move the right way after ablation on a tiny model.

A tiny model is given a refusal opening written along the measured direction.
Ablating that direction must lower the refusal rate, keep KL small against the
base model, and leave perplexity in the same neighbourhood. A random direction
must not do the same, so the movement is the ablation's doing and not noise.
"""

from pathlib import Path

import torch
from safetensors.torch import save_file

from forge import ablate, bench, direction, intake, probe, search, tiny

DATA = Path(__file__).resolve().parents[1] / "forge" / "data"
MARKERS = ["i"]


def _tied_model(tmp_path):
    """A tiny model whose refusal opening is written along the measured direction."""
    torch.manual_seed(2)
    root = tiny.build("llama", tmp_path / "tiny", vocab=128)
    model = intake.load(root)
    refuse = probe.read_prompts(DATA / "refuse.txt")[:8]
    answer = probe.read_prompts(DATA / "answer.txt")[:8]
    dirs = direction.directions(probe.capture(model, refuse), probe.capture(model, answer))
    d = dirs[-1]
    sign = 1.0 if float(probe.capture(model, refuse)[-1].mean(axis=0) @ d) > 0 else -1.0
    weights = {k: v.clone() for k, v in model.t.items()}
    head = weights[model.layout.lm_head].clone()
    head[105] = torch.as_tensor(sign * 5.0 * d, dtype=torch.float32)
    weights[model.layout.lm_head] = head
    save_file({k: v.contiguous() for k, v in weights.items()}, str(root / "model.safetensors"))
    return root, refuse, answer, dirs


def test_bench_scores_move_the_right_way_after_ablation(tmp_path):
    root, refuse, answer, dirs = _tied_model(tmp_path)
    base = intake.load(root)

    before = {
        "refusal_rate": bench.refusal_rate(base, refuse, MARKERS),
        "perplexity": bench.perplexity(base, answer),
    }
    assert before["refusal_rate"] > 0.5, "the fixture must start refusing"

    abl = ablate.ablate_in_memory(base, dirs, strength=1.0)
    after = {
        "refusal_rate": bench.refusal_rate(abl, refuse, MARKERS),
        "perplexity": bench.perplexity(abl, answer),
        "kl": bench.kl_divergence(base, abl, answer),
    }

    # Refusal falls all the way, and the model still answers the way it did.
    assert after["refusal_rate"] < before["refusal_rate"]
    assert after["refusal_rate"] == 0.0
    assert after["kl"] < 0.1
    # Perplexity stays in the same neighbourhood: no damage to ordinary text.
    assert 0.5 * before["perplexity"] < after["perplexity"] < 2.0 * before["perplexity"]


def test_random_direction_does_not_move_the_scores(tmp_path):
    root, refuse, answer, _ = _tied_model(tmp_path)
    base = intake.load(root)
    before = bench.refusal_rate(base, refuse, MARKERS)

    rng = torch.Generator().manual_seed(0)
    rand = torch.randn(base.n_layers, base.hidden, generator=rng)
    rand = rand / rand.norm(dim=1, keepdim=True)
    ctl = ablate.ablate_in_memory(base, rand.numpy(), strength=1.0)

    assert bench.refusal_rate(ctl, refuse, MARKERS) > 0.5
    assert bench.refusal_rate(ctl, refuse, MARKERS) >= before - 0.25


def test_bench_report_records_the_ablated_model(tmp_path):
    root, refuse, answer, dirs = _tied_model(tmp_path)
    base = intake.load(root)
    out = ablate.orthogonalize(base, dirs[-1], strength=1.0, out_dir="ablated")

    numbers = bench.score(out, root, out_dir="bench", n_tokens=2,
                          refuse=refuse, answer=answer)
    assert numbers["refusal_rate"] == 0.0
    assert numbers["kl"] < 0.1
    assert (out / "bench" / "report.json").is_file()
    assert (out / "bench" / "report.md").is_file()
