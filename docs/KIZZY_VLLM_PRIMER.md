# vLLM primer for Kizzy: the science, the commands, and what it means for Kizzy Diffusion
2026-11-29 09:20 CST. Versions checked that morning: vLLM 0.34.0 (2026-11-16), vLLM-Omni 0.34.0 (2026-11-22),
llm-compressor 0.15.0, Speculators 0.9.0. Nothing here has been installed or run on our machines.

Sources: [docs](https://docs.vllm.ai/en/stable/), [vllm.ai](https://vllm.ai/),
[repository](https://github.com/vllm-project/vllm), [vLLM-Omni](https://github.com/vllm-project/vllm-omni).

## Index
1. [What vLLM is, and is not](#1-what-vllm-is-and-is-not)
2. [The science](#2-the-science)
3. [What experienced people know](#3-what-experienced-people-know)
4. [Why NVIDIA works with it](#4-why-nvidia-works-with-it)
5. [Kizzy Diffusion](#5-kizzy-diffusion)
6. [Training, merging, specialising](#6-training-merging-specialising)
7. [Commands and SDK](#7-commands-and-sdk)
8. [Study order](#8-study-order)
9. [NVIDIA Model Optimizer](#9-nvidia-model-optimizer)

## 1. What vLLM is, and is not
It is a **serving engine**: it takes a trained model and answers requests fast and efficiently, behind an
OpenAI-compatible web address. It does **not** train models and does not merge them.
**vLLM-Omni** is its sister project for models that take or make images, video and sound, including diffusion models.

## 2. The science
### 2.1 The two halves of a reply
**Prefill** reads your whole prompt at once; it is limited by arithmetic. **Decode** writes one token at a time; it is
limited by how fast memory can be read. Time to first word is mostly prefill; words per second is decode.

### 2.2 The KV cache and PagedAttention
A model keeps notes (keys and values) on every token so far. Older servers reserved one large block per request and
wasted much of it. PagedAttention borrows the operating system's idea of **paging**: small blocks, handed out as needed,
shareable between requests. Result: more requests fit on one card. (Paper: arXiv 2309.06180, SOSP 2023.)

### 2.3 Continuous batching
Requests join and leave the running batch at every step, so the card is not left waiting for the slowest one.
**Chunked prefill** cuts long prompts into pieces so they do not stall everyone else.

### 2.4 Prefix caching
If two requests start with the same text, the notes are reused. For an agent with a long, fixed instruction block,
this saves the most time.

### 2.5 Speculative decoding
A small "draft" guesses several tokens; the big model checks them in one pass. Same output quality, fewer slow steps.
vLLM lists n-gram, suffix, EAGLE and DFlash methods.

### 2.6 Quantization
Storing weights in fewer bits (FP8, NVFP4, INT4, GPTQ, AWQ, GGUF and others) cuts memory and often raises speed.
Quality must be checked, not assumed.

### 2.7 Disaggregation and sleep
Prefill, decode and encoding can run on separate cards. **Sleep mode** moves weights to ordinary memory to free the card
(docs: up to 90% or more of GPU memory) and wakes without reloading from disk.

## 3. What experienced people know
1. **Memory is usually the limit**, not raw compute.
2. **vLLM shines with many users at once.** For one person on one machine, its batching gains little; llama.cpp is often
   the simpler choice.
3. Measure **time to first token** and **time between tokens** separately.
4. Keep the start of every prompt identical, so prefix caching can work.
5. Since 0.34.0, in most cases **do not set `gpu_memory_utilization`**; the cache sizes itself.
6. Versions move fast and break settings (0.34.0 removed the old model runner). Pin the exact version.
7. vLLM and vLLM-Omni major and minor versions must match.
8. Models download from Hugging Face by default. With Hugging Face off, point it at files already on disk.
9. It is a large Python stack. Our own programs, including Rust ones, only need to speak HTTP to it.

## 4. Why NVIDIA works with it
No official statement of motive was found. What is on record: NVIDIA's Dynamo coordinates serving engines and does not
replace them; NVIDIA's compatibility page gives vLLM the broadest Dynamo feature support; NVIDIA says its optimisations
are built into open frameworks including vLLM. Our reading: an engine everyone uses, running well on NVIDIA cards, sells
NVIDIA cards.

## 5. Kizzy Diffusion
### 5.1 Our estate models appear in vLLM-Omni
| Estate | Model we use | vLLM-Omni |
|---|---|---|
| Kizzy Loft | Kandinsky 6.0 Lite distilled | 0.34.0 release notes add Kandinsky 6 Lite and Pro distilled checkpoints |
| Kizzy Château | Wan 2.2 I2V A14B today (hosted route now off); INT8 Kandinsky Pro planned | Wan listed (`WanImageToVideoPipeline`); the INT8 build is not confirmed |
| Kizzy Highclere | Kandinsky 6.0 Pro distilled | Pro distilled added in 0.34.0 notes; VSR step not confirmed |
| Voices | Qwen3 TTS | listed |
Listed is not the same as tested. Memory needed is not stated on the pages read.

### 5.2 Diffusion is a different animal
A diffusion model does not write token by token. It starts from noise and cleans it over many **denoising steps**.
Cost grows with steps, picture size and number of frames. Speed therefore comes from fewer steps (distilled models),
spreading work over several cards, reusing work between steps, and quantization. vLLM-Omni offers request batching,
experimental step-wise batching, streaming output and several kinds of parallelism.

### 5.3 What it could give Kizzy
One server for picture, video and voice with one standard interface; a model loaded once and used for many clips instead
of reloading for each; batching when several people create at once; streaming video as it is made, for models that
support it. For a single creator rendering one clip, expect little speed gain until measured.

## 6. Training, merging, specialising
| Job | Tool | vLLM's part |
|---|---|---|
| Train or fine-tune | diffusers and PEFT (image, video); TRL, verl, NeMo-RL, Unsloth (language) | Generates samples during reinforcement training |
| Merge language models | mergekit | Serves the result |
| Fuse a style adapter into a diffusion model | diffusers | Serves the result |
| Many specialists on one base | LoRA adapters | Serves many adapters together (language models); diffusion requests with different adapters batch separately |
| Shrink a model | llm-compressor | Made for it |
| Make a faster draft model | Speculators | Made for it |
A specialised model is: a good base, a small adapter trained on your own clean examples, a test set that shows it is
better, then quantization and serving. TJ trains by another method; nothing here asks to change that.

## 7. Commands and SDK
Needs Linux, Python 3.11 to 3.14 and in practice a GPU. This laptop is not a vLLM machine.

```bash
uv venv --python 3.12 --seed && source .venv/bin/activate
uv pip install vllm --torch-backend=auto
vllm download-kernels
vllm serve Qwen/Qwen2.5-1.5B-Instruct
curl http://localhost:8000/v1/models
```
```python
from vllm import LLM, SamplingParams
llm = LLM(model="facebook/opt-125m")
for out in llm.generate(["The capital of France is"], SamplingParams(temperature=0.8)):
    print(out.outputs[0].text)
```
Omni, picture server and offline use:
```bash
vllm serve Qwen/Qwen-Image --omni --port 8091
```
```python
from vllm_omni.entrypoints.omni import Omni
omni = Omni(model="Tongyi-MAI/Z-Image-Turbo")
omni.generate("a cup of coffee on the table")[0].images[0].save("coffee.png")
```
Set `--api-key` (or `VLLM_API_KEY`) on any server, and never expose port 8000 to the internet.

## 8. Study order
1. Section 2 here. 2. The PagedAttention paper. 3. The quickstart page. 4. When renting is allowed again: one hour on one
GPU, serve a small model, run the same request twice and watch prefix caching. 5. Then one Loft model in vLLM-Omni,
timed against the current Loft pipeline.

## 9. NVIDIA Model Optimizer
2026-11-29 CST. [Repository](https://github.com/NVIDIA/Model-Optimizer), version 0.48.0 (2026-11-02), Apache-2.0,
package `nvidia-modelopt`. It makes models smaller or faster before serving; it is not a server.

| Technique | In plain words |
|---|---|
| Quantization (after training, or during) | Fewer bits per number |
| Distillation | A smaller or fewer-step model learns from a big one |
| Pruning and architecture search | Cut parts that matter little |
| Speculative drafts | Train the small guesser |
| Cache diffusion | Reuse work between denoising steps |

For Kizzy: Wan 2.2 in FP8 is the proven video case. NVFP4 serving needs a Blackwell card (Highclere class, not A40 or
L40S). One vLLM-Omni benchmark reports 53.3 GB peak for FP8 Wan 2.2 14B, 43.5 GB for NVFP4 and 39.5 GB mixed. Nothing
was found for Kandinsky. Loft's 3B model is already small. Always compare clips side by side before keeping a
compressed model.
