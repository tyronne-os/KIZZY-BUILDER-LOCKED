"""Kizzy Highclere on our own GPU: Kandinsky 6 Pro (10 steps) + VSR 2.0 (2 steps) -> 1080p with 44 kHz audio.
Same model revisions and settings as flagship_job.py, served on 127.0.0.1 only. Public MIT weights: no token."""
import base64
import gc
import io
import json
import os
import random
import re
import subprocess
import tempfile
import time

import gradio as gr
import imageio_ffmpeg
import numpy as np
import torch
from diffusers import Kandinsky6SRPipeline, Kandinsky6TI2VAPipeline
from diffusers.utils import encode_video
from huggingface_hub import snapshot_download
from PIL import Image, ImageOps

import optics

PRO = ("kandinskylab/Kandinsky-6.0-Pro-distill-5s-Diffusers", "80d5e6c7f646c5f512b684e2da0765618d805894")
VSR = ("kandinskylab/Kandinsky-6.0-VSR-2.0-distilled2steps-Diffusers", "97dec7ebe8b617aecbaac1938d265c7b6cdb35a3")
SKIP = ["assets/*", "*.bin", "*.pt", "*.pth", "*.ckpt", "*.pkl", "*.mp4", "*.webp"]
SIZES = {"16:9": (480, 864), "9:16": (864, 480), "1:1": (640, 640)}          # (height, width)
FINAL = {"16:9": (1920, 1080), "9:16": (1080, 1920), "1:1": (1440, 1440)}   # (width, height)
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
CONTROL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
Image.MAX_IMAGE_PIXELS = 40_000_000

torch._inductor.config.max_autotune = True
pro = Kandinsky6TI2VAPipeline.from_pretrained(snapshot_download(PRO[0], revision=PRO[1], ignore_patterns=SKIP), torch_dtype=torch.bfloat16, use_safetensors=True)
pro.enable_model_cpu_offload()  # keeps an 80 GB card inside its memory
sr = Kandinsky6SRPipeline.from_pretrained(snapshot_download(VSR[0], revision=VSR[1], ignore_patterns=SKIP), torch_dtype=torch.bfloat16, use_safetensors=True)
sr.transformer.set_attention_backend("flex")
sr.transformer.compile_repeated_blocks(fullgraph=True)
sr.enable_model_cpu_offload()
depth_pipe = None  # loaded on first use: Depth Anything V2 Small, for the optics engine


def depths_of(frames):
    global depth_pipe
    if depth_pipe is None:
        from transformers import pipeline
        depth_pipe = pipeline("depth-estimation", model="depth-anything/Depth-Anything-V2-Small-hf", device=0)
    return [np.asarray(d["predicted_depth"].float().cpu()) for d in depth_pipe(frames, batch_size=8)]


def to_pil(frames):
    if isinstance(frames, np.ndarray) or torch.is_tensor(frames):
        arr = frames.cpu().numpy() if torch.is_tensor(frames) else frames
        if arr.dtype != np.uint8:
            arr = (np.clip(arr, 0, 1) * 255).round().astype(np.uint8)
        return [Image.fromarray(f) for f in arr]
    return list(frames)


PREVIEW = "/root/kizzy-out/preview/latest.json"


class Previews:
    """Health-check snapshots for the Highclere cluster: small JPEGs and the denoising step, in one JSON file
    the laptop reads through the tunnel. A failure here never stops a render."""

    def __init__(self):
        self.data = {"id": f"{int(time.time() * 1000)}", "at": time.time(), "step": 0, "steps": 10, "phase": "starting", "shots": []}
        self.write()

    def write(self):
        try:
            os.makedirs(os.path.dirname(PREVIEW), exist_ok=True)
            tmp = PREVIEW + ".tmp"
            with open(tmp, "w") as f:
                json.dump({**self.data, "at": time.time()}, f)
            os.replace(tmp, PREVIEW)
        except Exception as e:  # never stop the render
            print("preview write failed:", e)

    def shot(self, label, img):
        try:
            img = img.convert("RGB")
            img.thumbnail((640, 640))
            buf = io.BytesIO()
            img.save(buf, "JPEG", quality=78)
            self.data["shots"].append({"label": label, "jpg": base64.b64encode(buf.getvalue()).decode()})
            self.write()
        except Exception as e:
            print("preview shot failed:", e)

    def phase(self, text, step=None):
        self.data["phase"] = text
        if step is not None:
            self.data["step"] = step
        self.write()


def generate(prompt, image, ratio, seed, lens=""):
    """Prompts go to the model word for word."""
    prompt = CONTROL.sub("", str(prompt or "")).strip()[:4000]
    if not prompt:
        raise gr.Error("Describe your shot first.")
    ratio = ratio if ratio in SIZES else "16:9"
    height, width = SIZES[ratio]
    seed = int(seed) if seed is not None and int(seed) >= 0 else random.randrange(2**31 - 1)
    kwargs = dict(prompt=prompt, height=height, width=width, num_frames=121, num_inference_steps=10,
                  guidance_scale=1.0, generator=torch.Generator("cuda").manual_seed(seed))
    view = Previews()
    if image:
        kwargs["image"] = ImageOps.exif_transpose(Image.open(image)).convert("RGB")
        view.shot("Reference", kwargs["image"])
    start = time.time()

    def on_step(pipe, step, timestep, callback_kwargs):
        view.phase(f"Denoising step {step + 1} of 10", step + 1)
        return callback_kwargs

    view.phase("Denoising", 0)
    try:
        out = pro(**kwargs, callback_on_step_end=on_step)
    except TypeError:  # this pipeline version has no step callback: render without step counts
        out = pro(**kwargs)
    frames = to_pil(out.frames[0])
    view.shot("Base pass, 480p", frames[len(frames) // 2])
    try:
        profile = json.loads(lens) if lens else {}
    except ValueError:
        profile = {}
    depths = None
    if profile:
        view.phase("Reading depth for the lens")
        try:
            depths = depths_of(frames)  # on the 480p pass: fast, and enough for focus and blur
        except Exception as e:
            print("depth failed, no lens look:", e)
    view.phase("Upscaling to 1080p", 10)
    audio = out.audio[0][None] if getattr(out, "audio", None) is not None else None
    rate = pro.audio_sample_rate
    del out
    gc.collect()
    torch.cuda.empty_cache()
    frames = to_pil(sr(video=frames, resolution_scale=2.25, num_inference_steps=2, generator=torch.Generator("cuda").manual_seed(seed)).frames[0])
    torch.cuda.empty_cache()
    view.shot("Upscaled, 1080p", frames[len(frames) // 2])
    if depths:
        view.phase(f"Lens: {profile.get('name', 'custom')}")
        try:
            frames = optics.apply(frames, depths, profile)
            view.shot(f"Through the {profile.get('name', 'lens')}", frames[len(frames) // 2])
        except Exception as e:
            print("optics failed, frames left as rendered:", e)
    view.phase("Encoding the clip")
    raw = tempfile.NamedTemporaryFile(suffix=".mp4", delete=False).name
    if audio is not None:
        encode_video(frames, fps=24, output_path=raw, audio=audio, audio_sample_rate=rate)
    else:
        encode_video(frames, fps=24, output_path=raw)
    w, h = FINAL[ratio]
    final = tempfile.NamedTemporaryFile(suffix=".mp4", delete=False, dir="/root/kizzy-out").name
    subprocess.run([FFMPEG, "-y", "-i", raw, "-vf", f"scale={w}:{h}:force_original_aspect_ratio=increase:flags=lanczos,crop={w}:{h},noise=alls=4:allf=t,format=yuv420p",
                    "-c:v", "libx264", "-crf", "14", "-preset", "slow", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", final], check=True)
    view.shot("Last frame", frames[-1])
    view.phase("Done")
    return final, seed, round(time.time() - start, 1)


with gr.Blocks(title="Kizzy Highclere") as demo:
    prompt = gr.Textbox(label="Shot prompt", lines=5)
    image = gr.Image(type="filepath", label="Reference picture (optional)")
    ratio = gr.Radio(list(SIZES), value="16:9", label="Ratio")
    seed = gr.Number(value=-1, precision=0, label="Seed (-1 = random)")
    video = gr.Video(label="Clip")
    used = gr.Number(label="Seed used", precision=0)
    took = gr.Number(label="GPU seconds")
    lens = gr.Textbox(label="Lens profile (JSON)", value="")
    gr.Button("Render").click(generate, [prompt, image, ratio, seed, lens], [video, used, took], api_name="generate")

demo.queue().launch(allowed_paths=["/root/kizzy-out"])
