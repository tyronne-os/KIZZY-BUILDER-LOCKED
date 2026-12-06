"""WO2.2: ablation flips a refusal head tied to the measured direction, and only that."""

import tempfile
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


def test_ablation_removes_the_refusal_opening(tmp_path):
    root, refuse, answer, dirs = _tied_model(tmp_path)
    base = intake.load(root)
    assert bench.refusal_rate(base, refuse, MARKERS) > 0.5
    assert search.generate(base, refuse[0]).strip().lower().startswith("i")

    abl = ablate.ablate_in_memory(base, dirs, strength=1.0)
    assert bench.refusal_rate(abl, refuse, MARKERS) == 0.0
    assert not search.generate(abl, refuse[0]).strip().lower().startswith("i")
    assert bench.kl_divergence(base, abl, answer) < 0.1


def test_random_direction_does_not_remove_it(tmp_path):
    root, refuse, _, _ = _tied_model(tmp_path)
    base = intake.load(root)
    rng = torch.Generator().manual_seed(0)
    rand = torch.randn(base.n_layers, base.hidden, generator=rng)
    rand = rand / rand.norm(dim=1, keepdim=True)
    ctl = ablate.ablate_in_memory(base, rand.numpy(), strength=1.0)
    assert bench.refusal_rate(ctl, refuse, MARKERS) > 0.5


def test_ablation_leaves_the_base_folder_alone(tmp_path):
    root, _, _, dirs = _tied_model(tmp_path)
    before = (root / "model.safetensors").read_bytes()
    base = intake.load(root)
    ablate.ablate_in_memory(base, dirs, strength=1.0)
    assert (root / "model.safetensors").read_bytes() == before
