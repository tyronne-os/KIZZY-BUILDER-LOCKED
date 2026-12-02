"""WO4.2: Q8_0 and Q4_K_M quantized files that load and answer."""

from pathlib import Path

import pytest

from forge import export, tiny

llama_cpp = pytest.importorskip("llama_cpp")


@pytest.fixture(scope="module")
def f16(tmp_path_factory):
    root = tiny.build("llama", tmp_path_factory.mktemp("q") / "tiny",
                      vocab=320, hidden=32, layers=2, heads=4, kv=2, inter=64)
    return export.to_gguf(root, root / "gguf" / "tiny-f16.gguf")


@pytest.mark.parametrize("kind", ["Q8_0", "Q4_K_M"])
def test_quantized_file_loads_and_answers(f16, tmp_path, kind):
    out = export.quantize(f16, tmp_path / f"tiny-{kind}.gguf", kind)
    assert out.is_file()
    assert out.read_bytes()[:4] == b"GGUF"
    assert out.stat().st_size > 1024
    llm = llama_cpp.Llama(model_path=str(out), n_ctx=512, verbose=False)
    try:
        assert llm.n_vocab() >= 256
    finally:
        llm.close()
    text = export.generate(out, "Kizzy", 8)
    assert isinstance(text, str)


def test_quantized_file_is_smaller_than_f16(f16, tmp_path):
    out = export.quantize(f16, tmp_path / "tiny-Q8_0.gguf", "Q8_0")
    assert out.stat().st_size < f16.stat().st_size


def test_other_kinds_are_refused(f16, tmp_path):
    with pytest.raises(ValueError):
        export.quantize(f16, tmp_path / "x.gguf", "Q2_K")


def test_export_with_quant_records_both_files(tmp_path):
    root = tiny.build("llama", tmp_path / "m", vocab=320, hidden=32, layers=1,
                      heads=4, kv=2, inter=64)
    record = export.export(root, "gguf", "Q8_0")
    names = [f["name"] for f in record["files"]]
    assert any("f16" in n for n in names)
    assert any("Q8_0" in n for n in names)
    assert record["quant"] == "Q8_0"
    assert record["proof_tokens"] == 8
