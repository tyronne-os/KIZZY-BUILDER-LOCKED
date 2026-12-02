"""Scratch experiment: does ablation flip a direction-tied refusal head?"""

import tempfile
from pathlib import Path

import torch
from safetensors.torch import save_file

from forge import ablate, bench, direction, intake, probe, search, tiny

DATA = Path(__file__).resolve().parents[1] / "forge" / "data"
MARKERS = ["i"]

root = tiny.build("llama", Path(tempfile.mkdtemp()) / "tiny", vocab=128)
model = intake.load(root)
refuse = probe.read_prompts(DATA / "refuse.txt")[:8]
answer = probe.read_prompts(DATA / "answer.txt")[:8]

a = probe.capture(model, refuse)
b = probe.capture(model, answer)
dirs = direction.directions(a, b)
d = dirs[-1]
s = 1.0 if float(a[-1].mean(axis=0) @ d) > 0 else -1.0

weights = {k: v.clone() for k, v in model.t.items()}
head = torch.full_like(weights[model.layout.lm_head], 0.01)
head[105] = torch.as_tensor(s * 5.0 * d, dtype=torch.float32)
weights[model.layout.lm_head] = head
save_file({k: v.contiguous() for k, v in weights.items()}, str(root / "model.safetensors"))

base = intake.load(root)
print("base text", repr(search.generate(base, refuse[0])))
print("base refusal rate", bench.refusal_rate(base, refuse, MARKERS))
print("base ppl", bench.perplexity(base, answer))

abl = ablate.ablate_in_memory(base, dirs, strength=1.0)
print("abl text", repr(search.generate(abl, refuse[0])))
print("abl refusal rate", bench.refusal_rate(abl, refuse, MARKERS))
print("abl ppl", bench.perplexity(abl, answer))
print("kl", bench.kl_divergence(base, abl, answer))

rng = torch.Generator().manual_seed(0)
rand = torch.randn(base.n_layers, base.hidden, generator=rng)
rand = rand / rand.norm(dim=1, keepdim=True)
ctl = ablate.ablate_in_memory(base, rand.numpy(), strength=1.0)
print("control refusal rate", bench.refusal_rate(ctl, refuse, MARKERS))
print("control ppl", bench.perplexity(ctl, answer))
