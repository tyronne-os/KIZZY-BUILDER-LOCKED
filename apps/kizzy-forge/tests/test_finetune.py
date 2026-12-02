"""WO3.4: full fine-tune and CPU adapters on an intake model; GPU refused without TJ."""

import pytest
import torch

from forge import config as cfg
from forge import finetune as ft
from forge import tokenizer as tok
from forge.model import build

TINY = cfg.Config("tiny", vocab=320, hidden=32, layers=2, heads=4, kv_heads=2, inter=64, context=64)


def _model_and_tokenizer():
    model = build(TINY)
    tokenizer = tok.train_file(ft.DATA / "corpus.txt", vocab_size=TINY.vocab)
    return model, tokenizer


def test_full_finetune_lowers_loss():
    model, tokenizer = _model_and_tokenizer()
    ft.unfreeze_all(model)
    losses = ft.fine_tune(model, tokenizer, steps=10, batch=2, seq=48)
    assert losses[-1] < losses[0], losses


def test_adapters_train_few_weights():
    model, tokenizer = _model_and_tokenizer()
    ft.freeze_all(model)
    wrapped = ft.attach_adapters(model, ft.AdapterConfig(rank=4))
    assert wrapped == 4  # two layers, q and v each
    learned = ft.trainable_params(model)
    total = sum(p.numel() for p in model.parameters())
    assert 0 < learned < total / 10, (learned, total)
    losses = ft.fine_tune(model, tokenizer, steps=10, batch=2, seq=48)
    assert losses[-1] < losses[0], losses


def test_base_weights_stay_frozen():
    model, _ = _model_and_tokenizer()
    ft.freeze_all(model)
    ft.attach_adapters(model, ft.AdapterConfig())
    before = model.blocks[0].attn.q.base.weight.detach().clone()
    _, tokenizer = _model_and_tokenizer()
    ft.fine_tune(model, tokenizer, steps=3, batch=2, seq=32)
    assert torch.equal(before, model.blocks[0].attn.q.base.weight)


def test_adapters_round_trip(tmp_path):
    model, tokenizer = _model_and_tokenizer()
    ft.freeze_all(model)
    ft.attach_adapters(model, ft.AdapterConfig())
    ft.fine_tune(model, tokenizer, steps=4, batch=2, seq=32)
    path = ft.save_adapters(model, tmp_path / "run")
    fresh, _ = _model_and_tokenizer()
    ft.freeze_all(fresh)
    ft.attach_adapters(fresh, ft.AdapterConfig())
    matched = ft.load_adapters(fresh, path, tmp_path / "run")
    assert matched == 8
    assert torch.equal(fresh.blocks[0].attn.q.up.weight, model.blocks[0].attn.q.up.weight)


def test_adapter_file_outside_run_refused(tmp_path):
    model, _ = _model_and_tokenizer()
    ft.freeze_all(model)
    ft.attach_adapters(model, ft.AdapterConfig())
    with pytest.raises(ft.UnsafePath):
        ft.load_adapters(model, "/etc/passwd", tmp_path / "run")


def test_nothing_to_train_refused():
    model, tokenizer = _model_and_tokenizer()
    ft.freeze_all(model)
    with pytest.raises(ValueError, match="nothing to train"):
        ft.fine_tune(model, tokenizer, steps=1)


def test_gpu_refused_without_tj(monkeypatch):
    monkeypatch.delenv("FORGE_GPU_APPROVED", raising=False)
    assert "needs TJ's approval" in ft.gpu_refused()
    with pytest.raises(SystemExit, match="needs TJ's approval"):
        ft.fine_tune(*_model_and_tokenizer(), steps=1, device="cuda")


def test_gpu_message_clears_with_tj(monkeypatch):
    monkeypatch.setenv("FORGE_GPU_APPROVED", "TJ")
    assert ft.gpu_refused() == ""
