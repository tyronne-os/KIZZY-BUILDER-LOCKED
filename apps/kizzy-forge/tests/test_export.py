"""WO4.1: a tiny model exports to GGUF that llama-cpp-python loads and generates 8 tokens from."""

import json
from pathlib import Path

import pytest

from forge import export, tiny

llama_cpp = pytest.importorskip("llama_cpp")


@pytest.fixture(scope="module")
def model_dir(tmp_path_factory):
    return tiny.build("llama", tmp_path_factory.mktemp("m") / "tiny",
                      vocab=320, hidden=32, layers=2, heads=4, kv=2, inter=64)


@pytest.fixture(scope="module")
def record(model_dir):
    return export.export(model_dir, "gguf", "f16")


def test_gguf_file_is_written(record):
    f = Path(record["files"][-1]["path"])
    assert f.is_file()
    assert f.read_bytes()[:4] == b"GGUF"
    assert f.stat().st_size > 1024


def test_llama_cpp_loads_it(record):
    f = Path(record["files"][-1]["path"])
    llm = llama_cpp.Llama(model_path=str(f), n_ctx=512, verbose=False)
    try:
        assert llm.n_vocab() >= 256
        assert llm.n_ctx() >= 128
    finally:
        llm.close()


def test_generates_exactly_eight_tokens(record):
    f = Path(record["files"][-1]["path"])
    text = export.generate(f, "Kizzy", 8)
    assert isinstance(text, str)
    assert record["proof_tokens"] == 8
    assert record["proof_text"] == text


def test_generate_refuses_other_counts(record):
    f = Path(record["files"][-1]["path"])
    with pytest.raises(ValueError):
        export.generate(f, "Kizzy", 0)
    with pytest.raises(ValueError):
        export.generate(f, "Kizzy", 4096)


def test_record_is_json_and_names_the_base(record, model_dir):
    blob = json.dumps(record)
    assert "f16" in blob
    assert record["base"] == str(Path(model_dir).resolve())
    assert record["quant"] == "f16"


def test_other_layouts_are_refused(tmp_path):
    root = tiny.build("phi", tmp_path / "g", vocab=320, hidden=32, layers=1,
                      heads=4, kv=2, inter=64)
    with pytest.raises(ValueError):
        export.export(root, "gguf", "f16")
