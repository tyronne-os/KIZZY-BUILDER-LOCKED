"""WO3.2: local byte-level BPE tokenizer trained from corpus.txt."""

from pathlib import Path

import pytest

from forge import tokenizer as tok

CORPUS = Path(__file__).resolve().parents[1] / "forge" / "data" / "corpus.txt"


@pytest.fixture(scope="module")
def trained():
    return tok.train_file(CORPUS, vocab_size=512)


def test_corpus_exists():
    assert CORPUS.exists()
    assert len(CORPUS.read_text().splitlines()) >= 40


def test_vocab_size_reached(trained):
    assert trained.vocab_size == 512
    assert len(trained.merges) == 512 - 256


def test_round_trip(trained):
    for line in CORPUS.read_text().splitlines()[:10]:
        assert trained.decode(trained.encode(line)) == line


def test_round_trip_unseen_text(trained):
    text = "A word nobody trained on: zzzqqq 1234 \u00e9\u00e8 \u4f60\u597d"
    assert trained.decode(trained.encode(text)) == text


def test_compression(trained):
    text = CORPUS.read_text()
    assert len(trained.encode(text)) < len(text.encode("utf-8"))


def test_no_unknown_bytes(trained):
    ids = trained.encode("\x00\x01\xff")
    assert all(0 <= i < trained.vocab_size for i in ids)
    assert trained.decode(ids) == "\x00\x01\xff"


def test_save_and_load(trained, tmp_path):
    path = trained.save(tmp_path / "tokenizer.json")
    again = tok.Tokenizer.load(path)
    assert again.merges == trained.merges
    assert again.encode("the shop") == trained.encode("the shop")


def test_refuses_unknown_id(trained):
    with pytest.raises(ValueError, match="not in this vocabulary"):
        trained.decode([trained.vocab_size + 5])


def test_refuses_tiny_vocab():
    with pytest.raises(ValueError, match="at least 256"):
        tok.train("abc", vocab_size=100)


def test_refuses_foreign_file(tmp_path):
    path = tmp_path / "other.json"
    path.write_text('{"kind": "wordpiece", "merges": []}')
    with pytest.raises(ValueError, match="not a byte-bpe"):
        tok.Tokenizer.load(path)


def test_no_network_imports():
    source = Path(tok.__file__).read_text()
    for word in ("requests", "urllib", "http", "huggingface", "socket"):
        assert word not in source
