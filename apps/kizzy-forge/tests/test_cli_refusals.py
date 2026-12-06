"""WO5.6: every subcommand refuses downloads, unapproved GPU and writes outside its folder."""

import pytest

from forge import cli, tiny

NAMES = [c[0] for c in cli.COMMANDS]
DOWNLOADS = ["https://example.com/model", "hf://org/model", "some-org/some-model"]


@pytest.mark.parametrize("name", NAMES)
@pytest.mark.parametrize("src", DOWNLOADS)
def test_refuses_downloads(name, src, capsys):
    assert cli.main([name, "--model", src]) == cli.REFUSED
    assert "refused" in capsys.readouterr().err


@pytest.mark.parametrize("name", NAMES)
def test_refuses_gpu_without_tj(name, capsys):
    assert cli.main([name, "--tiny", "--gpu"]) == cli.REFUSED
    assert "GPU refused" in capsys.readouterr().err


@pytest.mark.parametrize("name", NAMES)
def test_refuses_gpu_with_wrong_approval(name):
    assert cli.main([name, "--tiny", "--gpu", "--approve", "sure"]) == cli.REFUSED


@pytest.mark.parametrize("name", ["probe", "ablate", "dial"])
@pytest.mark.parametrize("bad", ["../escape", "/tmp/elsewhere", "."])
def test_refuses_writes_outside(name, bad, tmp_path, capsys):
    root = tiny.build("llama", tmp_path / "m")
    args = [name, "--model", str(root), "--out", bad]
    if name == "dial":
        args += ["--starter", "warm"]
    assert cli.main(args) == cli.REFUSED
    assert "outside the output folder" in capsys.readouterr().err
