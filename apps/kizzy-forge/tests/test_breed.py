"""WO5.3: a seeded breed over tiny parents whose best child beats both parents."""

from pathlib import Path

import pytest
import torch
from safetensors.torch import save_file

from forge import breed, intake, ledger, probe, tiny

DATA = Path(__file__).resolve().parents[1] / "forge" / "data"


@pytest.fixture(autouse=True)
def key_in_tmp(tmp_path, monkeypatch):
    monkeypatch.setenv(ledger.KEY_ENV, str(tmp_path / "keys" / "forge-signing.key"))


def _noisy_parents(tmp_path, scale=0.1, count=2):
    """Parents are one base with different noise: merging averages the noise out."""
    torch.manual_seed(0)
    base_dir = tiny.build("llama", tmp_path / "base", vocab=128)
    base = intake.load(base_dir)
    config = (base_dir / "config.json").read_text()
    folders = []
    for i in range(count):
        g = torch.Generator().manual_seed(100 + i)
        weights = {k: (v + scale * torch.randn(v.shape, generator=g)).contiguous()
                   for k, v in base.t.items()}
        folder = tmp_path / f"parent{i}"
        folder.mkdir()
        save_file(weights, str(folder / "model.safetensors"))
        (folder / "config.json").write_text(config)
        folders.append(folder)
    return folders


def test_best_child_beats_both_parents(tmp_path):
    folders = _noisy_parents(tmp_path)
    parents = breed.load_parents(folders)
    answer = probe.read_prompts(DATA / "answer.txt")[:8]
    parent_scores = [breed.fitness(p, answer, 0.0)["fitness"] for p in parents]
    result = breed.search(parents, candidates=8, seed=1, target_tps=0.0, answer=answer)
    best = result["best"]["fitness"]
    assert best > max(parent_scores), (best, parent_scores)
    assert len(result["log"]) == 8
    assert result["best"]["recipe"]["method"] in breed.METHODS


def test_same_seed_gives_the_same_child(tmp_path):
    folders = _noisy_parents(tmp_path)
    parents = breed.load_parents(folders)
    answer = probe.read_prompts(DATA / "answer.txt")[:8]
    one = breed.search(parents, candidates=6, seed=3, target_tps=0.0, answer=answer)
    two = breed.search(parents, candidates=6, seed=3, target_tps=0.0, answer=answer)
    assert one["best"]["recipe"] == two["best"]["recipe"]
    assert one["best"]["fitness"] == two["best"]["fitness"]
    other = breed.search(parents, candidates=6, seed=4, target_tps=0.0, answer=answer)
    assert other["log"] != one["log"]


def test_breed_writes_the_child_and_a_ledger_that_replays(tmp_path):
    folders = _noisy_parents(tmp_path)
    result = breed.breed(folders, out_dir="bred", candidates=4, seed=1, target_tps=0.0)
    out = Path(result["out"])
    assert (out / "model.safetensors").is_file()
    assert (out / "breed.json").is_file()
    led = ledger.read(out)
    assert led["operations"][-1]["name"] == "breed"
    assert len(led["operations"][-1]["parameters"]["parents"]) == 2
    assert ledger.verify_signature(led) is True
    assert ledger.weights_hash(out) == led["operations"][-1]["weights_sha256"]
    replayed = ledger.replay(led)
    assert replayed["ok"] is True, replayed
    assert replayed["final"] == ledger.weights_hash(out)


def test_breed_refuses_a_lone_parent(tmp_path):
    folders = _noisy_parents(tmp_path, count=1)
    with pytest.raises(ValueError, match="2 to 8 parents"):
        breed.load_parents(folders)


def test_breed_refuses_parents_of_two_architectures(tmp_path):
    folders = _noisy_parents(tmp_path)
    other = tiny.build("llama", tmp_path / "other", vocab=128, hidden=16)
    with pytest.raises(ValueError, match="one architecture|different"):
        breed.load_parents([folders[0], other])


def test_merge_rules_agree_on_one_tensor():
    a = torch.ones(4, 4)
    b = torch.full((4, 4), 3.0)
    for method in breed.METHODS:
        merged = breed.merge_tensor([a, b], [0.5, 0.5], method)
        assert merged.shape == a.shape
        assert torch.isfinite(merged).all()
    with pytest.raises(ValueError, match="method must be one of"):
        breed.merge_tensor([a, b], [0.5, 0.5], "magic")
