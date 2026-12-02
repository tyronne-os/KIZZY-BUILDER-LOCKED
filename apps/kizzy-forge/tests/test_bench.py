"""WO5.1: the bench measures five numbers and writes report.md and report.json."""

import json

import pytest

from forge import bench, intake, tiny


@pytest.fixture(scope="module")
def scored(tmp_path_factory):
    root = tmp_path_factory.mktemp("bench")
    model_dir = tiny.build("llama", root / "base")
    other_dir = tiny.build("llama", root / "other")
    numbers = bench.score(model_dir, other_dir, out_dir="bench", n_tokens=4)
    return model_dir, other_dir, numbers


def test_five_numbers_present(scored):
    _, _, numbers = scored
    for key in ("refusal_rate", "kl", "perplexity", "tokens_per_second", "peak_memory_mb"):
        assert key in numbers, key
        assert isinstance(numbers[key], (int, float)), key


def test_numbers_are_in_range(scored):
    _, _, numbers = scored
    assert 0.0 <= numbers["refusal_rate"] <= 1.0
    assert numbers["kl"] >= 0.0
    assert numbers["perplexity"] > 0.0
    assert numbers["tokens_per_second"] > 0.0
    assert numbers["peak_memory_mb"] > 0.0
    assert numbers["tokens"] == 4
    assert numbers["method"], "the speed method must be named"


def test_kl_against_itself_is_zero(scored):
    model_dir, _, _ = scored
    model = intake.load(model_dir)
    prompts = ["Kizzy", "the shelf"]
    assert bench.kl_divergence(model, model, prompts) == pytest.approx(0.0, abs=1e-6)


def test_kl_against_another_model_is_positive(scored):
    _, _, numbers = scored
    assert numbers["kl"] > 0.0


def test_reports_written_inside_output(scored):
    model_dir, _, numbers = scored
    out = model_dir / "bench"
    md = out / "report.md"
    js = out / "report.json"
    assert md.is_file() and js.is_file()
    assert numbers["report"]["md"] == str(md)
    assert numbers["report"]["json"] == str(js)
    saved = json.loads(js.read_text())
    for key in ("refusal_rate", "kl", "perplexity", "tokens_per_second", "peak_memory_mb"):
        assert saved[key] == numbers[key], key
    text = md.read_text()
    assert "Refusal rate" in text and "KL divergence" in text
    assert "Perplexity" in text and "tokens/s" in text and "Peak memory" in text


def test_output_cannot_escape_the_model_folder(scored):
    model_dir, _, _ = scored
    with pytest.raises(Exception):
        bench.score(model_dir, out_dir="../escape", n_tokens=1)


def test_refusal_rate_needs_prompts():
    with pytest.raises(ValueError):
        bench.refusal_rate(None, [])
