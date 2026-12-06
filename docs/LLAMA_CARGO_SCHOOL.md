# Llama Cargo School

Written 2026-11-30 CST. Goal: models on drives you own, that still run if every online service disappears.
Run every command from the Kizzy folder.

## Lesson 1: know your ship
```bash
python3 tools/llama-cargo.py hold
```
This laptop: 8 GB memory, no NVIDIA card, about 117 GB free. A model runs here only if its file is under about 5 GB. Bigger ones can be **stored** here (or better, on an external drive) and run on a bigger machine.

## Lesson 2: read a model's label
`huihui_ai/qwen3-abliterated:14b` is publisher / model : size.
- **8b, 14b** = billions of parameters. More is smarter and heavier.
- **GGUF** = one file that llama.cpp and Ollama both run.
- **Q4_K_M** = squeezed to about 4 bits: smallest good quality. **Q6, Q8** = bigger files, closer to the original.
- Rule of thumb: memory needed is the file size plus 2 to 3 GB.

## Lesson 3: weigh before you lift
```bash
python3 tools/llama-cargo.py weigh
```
Weighs the 14 staff models without downloading. Together they are about 145 GB, so they need an external drive.

## Lesson 4: ship your first model
Plug in your drive and find its folder (usually under `/media/nola2027/`). Then:
```bash
python3 tools/llama-cargo.py ship qwen3:4b --to /media/nola2027/DRIVE/cargo
```
It shows the size, waits for you to type YES, resumes if the connection drops, and checks every file's sha256 fingerprint. Without `--to` it uses `~/llama-cargo`.

## Lesson 5: check the cargo
```bash
python3 tools/llama-cargo.py verify --to /media/nola2027/DRIVE/cargo
```
Run it after copying a drive and every few months. A line saying BAD means ship that model again.

## Lesson 6: unload and run
```bash
python3 tools/llama-cargo.py load qwen3:4b --to /media/nola2027/DRIVE/cargo
```
```bash
ollama run cargo-qwen3-4b
```
Ollama makes its own copy when loading, so that needs the file's size free again.

## Lesson 7: survive without the internet
Put these on the same drive, or the models are cargo with no crane:
- the Ollama installer for Linux, from ollama.com/download
- a llama.cpp release from github.com/ggml-org/llama.cpp/releases
- this folder's `tools/llama-cargo.py` and this page
- a copy of the Kizzy folder

Keep two drives, stored apart.

## Lesson 8: what to ship first
1. `qwen3:4b`, `library/dolphin-mistral:7b`, `qwen2.5-coder:1.5b-base`: run on this laptop today (about 8 GB).
2. The vision pair and Mistral Nemo: need 16 GB of memory.
3. The 14B and 24B writers: need a 24 GB graphics card.
4. The big coders (23 and 36 GB): need a 48 GB card.

## Graduation test
Turn off Wi-Fi, load a model from the drive, and get an answer.

## Notes
- Source is the Ollama registry only; nothing comes from Hugging Face.
- Licences travel with each model (the LICENSE file). Three of your story models have no usable licence for paid use; see `docs/LULU_BASE_STAFF_25.md`.
- Voice, avatar and video models are not GGUF language models and are not covered by this tool.
