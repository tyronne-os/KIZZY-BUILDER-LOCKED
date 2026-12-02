"""Byte-level BPE tokenizer, trained on a local text file. No downloads, no hub.

WO3.2: the vocabulary starts as the 256 byte values, so no word is ever unknown;
then the most frequent adjacent pair is merged, again and again, until the
requested vocabulary size is reached. Encoding applies the merges in the order
they were learned, which is what makes it reversible.
"""

from __future__ import annotations

import json
from collections import Counter
from pathlib import Path


class Tokenizer:
    """A byte-level BPE tokenizer: bytes in, ids out, and back again."""

    def __init__(self, merges: list[tuple[int, int]] | None = None) -> None:
        self.merges: list[tuple[int, int]] = list(merges or [])
        self._ranks: dict[tuple[int, int], int] = {pair: i for i, pair in enumerate(self.merges)}
        self._pieces: dict[int, bytes] = {i: bytes([i]) for i in range(256)}
        for i, (a, b) in enumerate(self.merges):
            self._pieces[256 + i] = self._pieces[a] + self._pieces[b]

    @property
    def vocab_size(self) -> int:
        return 256 + len(self.merges)

    def _merge_once(self, ids: list[int]) -> list[int]:
        """Merge every occurrence of the lowest-ranked adjacent pair."""
        if len(ids) < 2:
            return ids
        best = None
        for pair in zip(ids, ids[1:]):
            rank = self._ranks.get(pair)
            if rank is not None and (best is None or rank < best):
                best = rank
        if best is None:
            return ids
        pair = self.merges[best]
        new_id = 256 + best
        out: list[int] = []
        i = 0
        while i < len(ids):
            if i + 1 < len(ids) and ids[i] == pair[0] and ids[i + 1] == pair[1]:
                out.append(new_id)
                i += 2
            else:
                out.append(ids[i])
                i += 1
        return out

    def encode(self, text: str) -> list[int]:
        """Turn text into ids by applying the learned merges in order."""
        ids = list(text.encode("utf-8"))
        while True:
            merged = self._merge_once(ids)
            if merged == ids:
                return ids
            ids = merged

    def decode(self, ids: list[int]) -> str:
        """Turn ids back into text; unknown ids are refused, never guessed."""
        out = bytearray()
        for i in ids:
            piece = self._pieces.get(int(i))
            if piece is None:
                raise ValueError(f"id {i} is not in this vocabulary (size {self.vocab_size})")
            out.extend(piece)
        return out.decode("utf-8", errors="replace")

    def to_dict(self) -> dict:
        return {"kind": "byte-bpe", "merges": [[a, b] for a, b in self.merges]}

    @classmethod
    def from_dict(cls, data: dict) -> "Tokenizer":
        if data.get("kind") != "byte-bpe":
            raise ValueError(f"not a byte-bpe tokenizer: {data.get('kind')!r}")
        return cls([(int(a), int(b)) for a, b in data["merges"]])

    def save(self, path: str | Path) -> Path:
        out = Path(path)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(self.to_dict()))
        return out

    @classmethod
    def load(cls, path: str | Path) -> "Tokenizer":
        return cls.from_dict(json.loads(Path(path).read_text()))


def _pairs(ids: list[int]) -> Counter:
    return Counter(zip(ids, ids[1:]))


def train(text: str, vocab_size: int = 512, min_frequency: int = 2) -> Tokenizer:
    """Learn merges from text until the vocabulary reaches vocab_size."""
    if vocab_size < 256:
        raise ValueError("vocab_size must be at least 256 (the byte values)")
    ids = list(text.encode("utf-8"))
    merges: list[tuple[int, int]] = []
    while 256 + len(merges) < vocab_size:
        counts = _pairs(ids)
        if not counts:
            break
        pair, freq = counts.most_common(1)[0]
        if freq < min_frequency:
            break
        merges.append(pair)
        new_id = 256 + len(merges) - 1
        out: list[int] = []
        i = 0
        while i < len(ids):
            if i + 1 < len(ids) and ids[i] == pair[0] and ids[i + 1] == pair[1]:
                out.append(new_id)
                i += 2
            else:
                out.append(ids[i])
                i += 1
        ids = out
    return Tokenizer(merges)


def train_file(path: str | Path, vocab_size: int = 512, min_frequency: int = 2) -> Tokenizer:
    """Train from a local text file. Nothing is fetched."""
    return train(Path(path).read_text(), vocab_size=vocab_size, min_frequency=min_frequency)
