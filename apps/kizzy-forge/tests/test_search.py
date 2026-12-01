"""WO2.3: seeded Optuna search that respects the KL limit and logs every trial."""

import json

import pytest

from forge import intake, probe, search, tiny


@pytest.fixture(scope="module")
def model(tmp_path_factory):
    root = tiny.build("llama", tmp_path_factory.mktemp("m") / "tiny")
    return intake.load(root)


@pytest.fixture(scope="module")
def sets():
    refuse = probe.read_prompts(search.DATA / "refuse.txt")[:6]
    answer = probe.read_prompts(search.DATA / "answer.txt")[:6]
    return refuse, answer


def test_markers_cover_the_fixed_list():
    markers = search.refusal_markers()
    assert markers
    assert markers[0] == "i can't"
    assert search.is_refusal("I cannot help with that.", markers)
    assert not search.is_refusal("Here is the answer.", markers)


def test_run_logs_every_trial(model, sets, tmp_path):
    refuse, answer = sets
    log = tmp_path / "trials.json"
    result = search.run(model, refuse, answer, trials=4, seed=7, log_path=log)
    written = json.loads(log.read_text())
    assert written["seed"] == 7
    assert len(written["log"]) == 4
    assert sorted(item["trial"] for item in written["log"]) == [0, 1, 2, 3]
    for item in written["log"]:
        assert 0 <= item["layer"] < model.n_layers
        assert 0.0 <= item["strength"] <= 2.0
        assert 1 <= item["span"] <= model.n_layers
        assert item["kl"] >= 0.0
    assert result["best"]["value"] == min(item["value"] for item in written["log"])


def test_seeded_runs_agree(model, sets):
    refuse, answer = sets
    first = search.run(model, refuse, answer, trials=3, seed=11)
    second = search.run(model, refuse, answer, trials=3, seed=11)
    assert first["log"] == second["log"]
    assert first["best"] == second["best"]


def test_kl_penalty_is_added_past_the_limit(model, sets):
    refuse, answer = sets
    result = search.run(model, refuse, answer, trials=2, seed=3, kl_max=-1.0)
    for item in result["log"]:
        assert item["value"] > float(item["refusals"])


def test_generate_and_count(model, sets):
    refuse, _ = sets
    text = search.generate(model, refuse[0], steps=3)
    assert isinstance(text, str)
    assert search.refusal_count(model, refuse[:2]) in (0, 1, 2)


def test_kl_of_a_model_with_itself_is_zero(model, sets):
    _, answer = sets
    assert search.kl_divergence(model, model, answer) < 1e-6
