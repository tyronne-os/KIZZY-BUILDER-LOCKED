# Lulu base staff: 25 models

Compiled 2026-11-30 CST. No Hugging Face sources. Nothing downloaded. Your Gemini research may change picks.

## Text and vision (14), about 114 GB, Ollama (`ollama.com/<name>`)
| # | Model | GB | Paid adult use | Job |
|---|---|---|---|---|
| 1 | HammerAI/mn-mag-mell-r1:12b-q4_K_M | 7.5 | unclear (no license) | Companion chat |
| 2 | HammerAI/wayfarer:12b-q4_K_M | 7.5 | OK | Story with conflict |
| 3 | CognitiveComputations/dolphin-mistral-nemo:12b | 7.1 | OK | General chat |
| 4 | HammerAI/rocinante-v1.1:12b-q4_K_M | 7.5 | unclear | Roleplay |
| 5 | HammerAI/cydonia-v4.3:24b-q4_K_M | 14 | unclear | Long-form, group voices |
| 6 | HammerAI/dans-personalityengine-v1.3.0:24b-q6_K-i1 | 19 | OK | Character consistency |
| 7 | huihui_ai/mistral-small-abliterated:24b | 14 | OK | Long creative writing |
| 8 | huihui_ai/qwen3-abliterated:14b | 9.0 | OK | Plot and scene planning |
| 9 | huihui_ai/qwen3-abliterated:8b | 5.0 | OK | Memory summarizer |
| 10 | library/qwen3:4b (keep censored: screens for minors) | 2.5 | OK | Router and classifier |
| 11 | huihui_ai/qwen3-vl-abliterated:8b | 6.1 | OK | Sees photos |
| 12 | huihui_ai/qwen3.5-abliterated:9b | 6.6 | OK | Sees photos, second chat |
| 13 | library/dolphin-mistral:7b | 4.1 | OK | Fallback chat |
| 14 | HammerAI/openhermes-2.5-mistral:7b-q4_K_M | 4.4 | OK | Light persona chat |

## Live voice (6), about 27 GB, ModelScope
| # | Model | GB | License | Job |
|---|---|---|---|---|
| 15 | PersonaPlex-7B-v1 (nv-community; origin not verified) | 17.1 | NVIDIA OML: trust terms bar sexual content | Full-duplex talk |
| 16 | Qwen3-TTS-12Hz-1.7B-VoiceDesign | 4.5 | Apache-2.0 | Character voices |
| 17 | VibeVoice-Realtime-0.5B | 2.0 | MIT; card says research only | Test only |
| 18 | nemotron-speech-streaming-en-0.6b | 2.5 | NVIDIA OML | Speech to text |
| 19 | Smart Turn v3 | 0.03 | BSD-2 | Turn taking (add Silero VAD) |
| 20 | Kokoro-82M | 0.36 | Apache-2.0 | Backup voice |

Substitute for 15: Kyutai Moshi (CC-BY-4.0, 15.8 GB). PersonaPlex, VibeVoice and Kokoro fetch helpers from Hugging Face by default; point them at local copies.

## Coders (5), about 379 GB
| # | Model | GB | GPU | License | Job |
|---|---|---|---|---|---|
| 21 | qwen2.5-coder:1.5b-base | 0.99 | any | Apache-2.0 | Autocomplete |
| 22 | ornith-1.5:35b | 23 | one 48 GB | MIT (vendor claim) | Daily coder |
| 23 | laguna-xs-2.1:q8_0 | 36 | one 48 GB | OpenMDW-1.1 | Cross-review |
| 24 | ornith-1.5:122b-q4_K_M | 77 | one H200 | MIT (vendor claim) | Multi-file work |
| 25 | ornith-1.5:397b | 242 | 2-3 H200 | MIT (vendor claim) | Architecture |

Ornith benchmark scores are vendor-reported only.

## Totals
About 520 GB on disk. One Vultr Standard bucket (about $18 a month). Serving price not quoted yet.

## Before launch
- Drop or get permission for 1, 4 and 5; PersonaPlex's terms bar sexual content (use Moshi).
- Vultr's terms are a risk for explicit content (docs/BERYL_STRATEGY_2026-11-27.md); pick a host that allows adult content in writing.
