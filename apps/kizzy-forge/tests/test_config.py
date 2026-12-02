"""WO3.1: config presets whose computed parameter counts match the built models exactly."""

import pytest
from safetensors.torch import load_file

from forge import config as cfg
from forge import tiny


SMALL = [
    cfg.Config("a", vocab=64, hidden=32, layers=2, heads=4, kv_heads=2, inter=64),
    cfg.Config("b", vocab=128, hidden=64, layers=3, heads=8, kv_heads=2, inter=176),
    cfg.Config("c", vocab=96, hidden=48, layers=1, heads=6, kv_heads=3, inter=128),
    cfg.Config("d", vocab=64, hidden=32, layers=2, heads=4, kv_heads=4, inter=64),
]


def _build(conf: cfg.Config, root):
    return tiny.build(
        "llama",
        root,
        vocab=conf.vocab,
        hidden=conf.hidden,
        layers=conf.layers,
        heads=conf.heads,
        kv=conf.kv_heads,
        inter=conf.inter,
    )


@pytest.mark.parametrize("conf", SMALL, ids=[c.name for c in SMALL])
def test_params_match_built_model(conf, tmp_path):
    root = _build(conf, tmp_path / conf.name)
    built = sum(t.numel() for t in load_file(str(root / "model.safetensors")).values())
    assert cfg.params(conf) == built


def test_params_matches_phi_style(tmp_path):
    conf = cfg.Config("phi", vocab=64, hidden=32, layers=2, heads=4, kv_heads=2, inter=64, gate=False)
    root = tiny.build("phi", tmp_path / "phi", vocab=64, hidden=32, layers=2, heads=4, kv=2, inter=64)
    built = sum(t.numel() for t in load_file(str(root / "model.safetensors")).values())
    assert cfg.params(conf) == built


@pytest.mark.parametrize("name", sorted(cfg.PRESETS))
def test_presets_named_for_their_size(name):
    conf = cfg.preset(name)
    want = {"1m": 1e6, "26m": 26e6, "104m": 104e6, "1b": 1e9, "7b": 7e9}[name]
    got = cfg.params(conf)
    assert abs(got - want) / want < 0.05, f"{name}: {got:,} is not within 5% of {want:,.0f}"


def test_preset_lookup_teaches():
    with pytest.raises(KeyError, match="unknown preset"):
        cfg.preset("9q")


def test_yaml_round_trip(tmp_path):
    conf = cfg.preset("1m")
    path = cfg.save(conf, tmp_path / "model.yaml")
    assert cfg.load(path) == conf


def test_unknown_key_refused(tmp_path):
    path = tmp_path / "bad.yaml"
    path.write_text("hidden: 32\nlayers: 2\nheads: 4\nkv_heads: 2\ninter: 64\nvocab: 64\nwobble: 3\n")
    with pytest.raises(ValueError, match="unknown config keys"):
        cfg.load(path)


def test_bad_heads_refused():
    with pytest.raises(ValueError, match="divisible"):
        cfg.Config("x", vocab=64, hidden=30, layers=1, heads=4, kv_heads=2, inter=64)
