"""WO5.5: kizzy has ten subcommands, each with teaching help."""

import subprocess
import sys

import pytest

from forge import cli

NAMES = ["intake", "probe", "ablate", "dial", "train", "export", "bench", "breed", "verify", "replay"]


def test_ten_subcommands():
    assert [c[0] for c in cli.COMMANDS] == NAMES


@pytest.mark.parametrize("name", NAMES)
def test_help_teaches(name, capsys):
    with pytest.raises(SystemExit) as e:
        cli.main([name, "--help"])
    assert e.value.code == 0
    text = capsys.readouterr().out
    assert "Refuses:" in text
    assert "Example:" in text and f"kizzy {name}" in text


def test_intake_tiny_runs(capsys):
    assert cli.main(["intake", "--tiny"]) == 0
    assert '"layers"' in capsys.readouterr().out


def test_dial_tiny_writes_gguf(tmp_path, capsys):
    assert cli.main(["dial", "--tiny", "--starter", "warm", "--out", "dials"]) == 0
    out = capsys.readouterr().out.strip()
    assert out.endswith("warm.gguf")


def test_not_built_says_so(capsys):
    assert cli.main(["train", "--tiny"]) == cli.NOT_BUILT
    assert "not built yet" in capsys.readouterr().err


def test_module_entry():
    r = subprocess.run([sys.executable, "-m", "forge.cli", "--help"], capture_output=True, text=True)
    assert r.returncode == 0 and "intake" in r.stdout
