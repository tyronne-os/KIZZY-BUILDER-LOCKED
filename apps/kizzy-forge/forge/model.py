"""A small trainable transformer built from a Config, on CPU.

WO3.3: the trainer needs a model it can build from a preset and save. The tensor
shapes here are the same ones ``forge.config.params`` counts, so the count is exact.
"""

from __future__ import annotations

import math

import torch
from torch import nn

from .config import Config


class RMSNorm(nn.Module):
    def __init__(self, dim: int, eps: float = 1e-6) -> None:
        super().__init__()
        self.weight = nn.Parameter(torch.ones(dim))
        self.eps = eps

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return x * torch.rsqrt(x.pow(2).mean(-1, keepdim=True) + self.eps) * self.weight


class Attention(nn.Module):
    def __init__(self, conf: Config) -> None:
        super().__init__()
        self.n_heads = conf.heads
        self.n_kv = conf.kv_heads
        self.head_dim = conf.head_dim
        self.q = nn.Linear(conf.hidden, conf.heads * self.head_dim, bias=False)
        self.k = nn.Linear(conf.hidden, conf.kv_heads * self.head_dim, bias=False)
        self.v = nn.Linear(conf.hidden, conf.kv_heads * self.head_dim, bias=False)
        self.o = nn.Linear(conf.heads * self.head_dim, conf.hidden, bias=False)

    def forward(self, x: torch.Tensor, mask: torch.Tensor) -> torch.Tensor:
        b, t, _ = x.shape
        q = self.q(x).view(b, t, self.n_heads, self.head_dim).transpose(1, 2)
        k = self.k(x).view(b, t, self.n_kv, self.head_dim).transpose(1, 2)
        v = self.v(x).view(b, t, self.n_kv, self.head_dim).transpose(1, 2)
        rep = self.n_heads // self.n_kv
        k = k.repeat_interleave(rep, dim=1)
        v = v.repeat_interleave(rep, dim=1)
        scores = (q @ k.transpose(-1, -2)) / math.sqrt(self.head_dim)
        scores = scores.masked_fill(mask[:t, :t], float("-inf"))
        ctx = (torch.softmax(scores, dim=-1) @ v).transpose(1, 2).reshape(b, t, -1)
        return self.o(ctx)


class Block(nn.Module):
    def __init__(self, conf: Config) -> None:
        super().__init__()
        self.input_norm = RMSNorm(conf.hidden)
        self.post_norm = RMSNorm(conf.hidden)
        self.attn = Attention(conf)
        self.gate = nn.Linear(conf.hidden, conf.inter, bias=False) if conf.gate else None
        self.up = nn.Linear(conf.hidden, conf.inter, bias=False)
        self.down = nn.Linear(conf.inter, conf.hidden, bias=False)
        self.act = nn.SiLU() if conf.act == "silu" else nn.GELU()

    def forward(self, x: torch.Tensor, mask: torch.Tensor) -> torch.Tensor:
        x = x + self.attn(self.input_norm(x), mask)
        h = self.post_norm(x)
        mid = self.up(h)
        if self.gate is not None:
            mid = self.act(self.gate(h)) * mid
        else:
            mid = self.act(mid)
        return x + self.down(mid)


class ForgeModel(nn.Module):
    """A decoder-only transformer: embedding, blocks, final norm, untied head."""

    def __init__(self, conf: Config) -> None:
        super().__init__()
        self.conf = conf
        self.embed = nn.Embedding(conf.vocab, conf.hidden)
        self.blocks = nn.ModuleList([Block(conf) for _ in range(conf.layers)])
        self.final_norm = RMSNorm(conf.hidden)
        self.lm_head = nn.Linear(conf.hidden, conf.vocab, bias=False)
        mask = torch.triu(torch.ones(conf.context, conf.context, dtype=torch.bool), diagonal=1)
        self.register_buffer("mask", mask, persistent=False)
        self.apply(self._init)

    @staticmethod
    def _init(module: nn.Module) -> None:
        if isinstance(module, nn.Linear):
            nn.init.normal_(module.weight, mean=0.0, std=0.02)
        elif isinstance(module, nn.Embedding):
            nn.init.normal_(module.weight, mean=0.0, std=0.02)

    def forward(self, ids: torch.Tensor) -> torch.Tensor:
        x = self.embed(ids)
        for block in self.blocks:
            x = block(x, self.mask)
        return self.lm_head(self.final_norm(x))

    def count_params(self) -> int:
        return sum(p.numel() for p in self.parameters())


def build(conf: Config) -> ForgeModel:
    """Build a model from a config; its parameter count equals config.params(conf)."""
    return ForgeModel(conf)
