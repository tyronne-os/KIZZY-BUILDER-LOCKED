# Kizzy Loft: free quality improvements
2026-11-29 09:55 CST. Loft is Kandinsky 6.0 Lite distilled (not Wan; Wan is Chateau). None of these has a published
before-and-after quality measurement for this model: test them yourself. Nothing here was rendered.

## Keep
10 steps, guidance 1.0 (the model card's requirement for this checkpoint).

## Five improvements
1. **Documented sizes:** 864x480, 480x864, 512x512. Square was 640x640 (undocumented); now 512x512 in `lite/app.py`.
2. **Prompt written the way it was trained:** long and detailed was the most common training caption.
   `cinematic shot: <who, action, camera>. <style and light>. Audio: <sounds>. No text or logos.`
   Speech: `<S>Hello<E>` (documented for the native repository).
3. **Built-in prompt expansion:** start the prompt with `enhance:` (added today; off unless typed).
4. **Image-to-video:** give a strong still as the reference picture and describe what happens next.
5. **Super resolution** (`Kandinsky6SRPipeline`, model `Kandinsky-6.0-VSR-distilled2steps-5s-Diffusers` or the 4-step
   one): not added yet. Paper figures: about 40 s extra for Full HD on an H100, up to 21.7 GiB memory.

## Fair test (when renting is allowed again)
Five prompts, same seed (11), one change at a time against today's output; judge the clips side by side without
knowing which is which; keep a change only if it wins at least four of five.

Sources: [model card](https://huggingface.co/kandinskylab/Kandinsky-6.0-Lite-distill-5s-Diffusers),
[repository](https://github.com/kandinskylab/kandinsky-6), [paper](https://arxiv.org/abs/2610.05608).
