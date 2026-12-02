"""WO2.6: ablated weights land only inside the output folder; user paths cannot escape."""

import os

import numpy as np
import pytest

from forge import ablate, cli, dials, intake, paths, tiny


@pytest.fixture(scope="module")
def model(tmp_path_factory):
    root = tiny.build("llama", tmp_path_factory.mktemp("m") / "tiny")
    return intake.load(root)


@pytest.fixture(scope="module")
def direction(model):
    rng = np.random.RandomState(0)
    vec = rng.randn(model.hidden).astype(np.float32)
    return vec / np.linalg.norm(vec)


# ── resolve_inside: the one gate every writer goes through ─────────────

@pytest.mark.parametrize("bad", [
    "..",
    "../escape",
    "../../etc",
    "a/../../b",
    "/tmp/elsewhere",
    "/etc/passwd",
    ".",
    "",
])
def test_resolve_inside_refuses_escapes(model, bad):
    with pytest.raises(paths.UnsafePath):
        paths.resolve_inside(model.path, bad)


@pytest.mark.parametrize("good", ["ablated", "out/run1", "a/b/c"])
def test_resolve_inside_allows_children(model, good):
    target = paths.resolve_inside(model.path, good)
    assert model.path.resolve() in target.parents


def test_symlink_out_of_the_root_is_refused(model, tmp_path):
    outside = tmp_path / "outside"
    outside.mkdir()
    link = model.path / "sneaky"
    if link.exists() or link.is_symlink():
        link.unlink()
    os.symlink(outside, link)
    try:
        with pytest.raises(paths.UnsafePath):
            paths.resolve_inside(model.path, "sneaky/weights")
    finally:
        link.unlink()


def test_base_must_be_a_directory(tmp_path):
    with pytest.raises(paths.UnsafePath):
        paths.resolve_inside(tmp_path / "missing", "out")


# ── ablate: weights only inside the output folder ──────────────────────

@pytest.mark.parametrize("bad", ["../escape", "/tmp/escape", ".."])
def test_ablate_refuses_escape(model, direction, bad):
    with pytest.raises(paths.UnsafePath):
        ablate.orthogonalize(model, direction, out_dir=bad)


def test_ablate_writes_only_inside_out(model, direction, tmp_path):
    before = sorted(p.name for p in model.path.iterdir())
    out = ablate.orthogonalize(model, direction, out_dir="ablated")
    assert out.parent == model.path.resolve()
    assert (out / "model.safetensors").exists()
    assert (out / "ablation.json").exists()
    # the base folder gained nothing but the new child folder
    after = sorted(p.name for p in model.path.iterdir())
    assert set(after) - set(before) == {"ablated"}
    # nothing was written outside the model folder
    stray = [p for p in tmp_path.rglob("model.safetensors") if model.path not in p.parents]
    assert stray == []


def test_ablate_refuses_to_overwrite_a_model(model, direction):
    ablate.orthogonalize(model, direction, out_dir="twice")
    with pytest.raises(paths.UnsafePath):
        ablate.orthogonalize(model, direction, out_dir="twice")


# ── the command line turns an escape into a plain refusal ──────────────

@pytest.mark.parametrize("bad", ["../escape", "/tmp/escape"])
def test_cli_safe_out_refuses_escape(model, bad):
    with pytest.raises(cli.Refused):
        cli.safe_out(model.path, bad)


def test_cli_safe_out_allows_a_child(model):
    target = cli.safe_out(model.path, "ablated")
    assert model.path.resolve() in target.parents


# ── dials: the same gate ───────────────────────────────────────────────

@pytest.mark.parametrize("bad", ["../escape", "/tmp/escape"])
def test_make_dial_refuses_escape(model, bad):
    a, b = dials.starter_sets("brief")
    with pytest.raises(paths.UnsafePath):
        dials.make_dial(model, a, b, "brief", out_dir=bad)
