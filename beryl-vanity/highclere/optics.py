"""Kizzy Highclere optics engine (2026-11-29 CST): gives every frame the look of the chosen lens using its depth.
Depth decides how far each pixel is from the focus plane; lens physics decides how much it blurs. Also barrel
distortion, vignetting, lateral colour fringing and the anamorphic oval. numpy and Pillow only.
It changes blur and edges, never the camera position: perspective still comes from the prompt."""
import numpy as np
from PIL import Image, ImageFilter

LEVELS = 6  # blur layers; each pixel blends the two nearest


def strength(profile, width):
    """Largest blur radius in pixels. Thin-lens: blur grows with focal length squared over the f-number."""
    mm = float(profile.get("mm", 65))
    stop = float(str(profile.get("t_stop", "T2.0")).strip("Tf/ ") or 2.0)
    s = (mm / 50.0) ** 2 / (stop / 2.0)
    return float(np.clip(s * 0.0055 * width * float(profile.get("bokeh", 1.0)), 0, 0.025 * width))


def focus_depth(depth):
    """Focus on the subject: the near middle of the frame (median of the centre's nearest third)."""
    h, w = depth.shape
    centre = depth[h // 4: 3 * h // 4, w // 3: 2 * w // 3].ravel()
    return float(np.median(np.sort(centre)[-max(1, centre.size // 3):]))


def _blur(img, r, squeeze):
    if r < 0.6:
        return img
    if squeeze > 1:  # anamorphic: blur with the height squeezed, so out-of-focus light stretches into tall ovals
        w, h = img.size
        small = img.resize((w, max(1, int(h / squeeze))), Image.BILINEAR)
        return small.filter(ImageFilter.GaussianBlur(r / squeeze)).resize((w, h), Image.BILINEAR)
    return img.filter(ImageFilter.GaussianBlur(r))


def bokeh(img, depth, profile, focus):
    w, h = img.size
    smax = strength(profile, w)
    if smax < 0.6:
        return img
    d = np.asarray(Image.fromarray(depth.astype(np.float32)).resize((w, h), Image.BILINEAR))
    coc = np.clip(np.abs(d - focus) / max(1e-6, float(profile.get("depth_of_field", 0.35))), 0, 1) * smax
    radii = np.linspace(0, smax, LEVELS)
    layers = [np.asarray(_blur(img, r, float(profile.get("squeeze", 1))), dtype=np.float32) for r in radii]
    pos = coc / (smax / (LEVELS - 1))
    lo = np.clip(np.floor(pos).astype(int), 0, LEVELS - 1)
    hi = np.clip(lo + 1, 0, LEVELS - 1)
    t = (pos - lo)[..., None]
    stack = np.stack(layers)
    yy, xx = np.indices((h, w))
    out = stack[lo, yy, xx] * (1 - t) + stack[hi, yy, xx] * t
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def lens_edges(img, profile):
    """Barrel or pincushion distortion (k1), lateral colour fringing and vignetting, by radius from the centre."""
    k1, ca, vig = float(profile.get("distortion", 0)), float(profile.get("fringe", 0)), float(profile.get("vignette", 0))
    if not (k1 or ca or vig):
        return img
    a = np.asarray(img, dtype=np.float32)
    h, w = a.shape[:2]
    yy, xx = np.indices((h, w), dtype=np.float32)
    nx, ny = (xx - w / 2) / (w / 2), (yy - h / 2) / (h / 2)
    r2 = nx * nx + ny * ny
    out = np.empty_like(a)
    for c, shift in ((0, ca), (1, 0.0), (2, -ca)):
        scale = (1 + k1 * r2 + shift * np.sqrt(r2)) / (1 + max(k1, 0) * 2 + abs(ca))  # zoom in so no edge pixel is smeared in
        sx = np.clip(nx * scale * (w / 2) + w / 2, 0, w - 1)
        sy = np.clip(ny * scale * (h / 2) + h / 2, 0, h - 1)
        x0, y0 = np.floor(sx).astype(int), np.floor(sy).astype(int)
        x1, y1 = np.minimum(x0 + 1, w - 1), np.minimum(y0 + 1, h - 1)
        fx, fy = sx - x0, sy - y0
        ch = a[..., c]
        out[..., c] = (ch[y0, x0] * (1 - fx) * (1 - fy) + ch[y0, x1] * fx * (1 - fy)
                       + ch[y1, x0] * (1 - fx) * fy + ch[y1, x1] * fx * fy)
    if vig:
        out *= (1 - vig * np.clip(r2 / 2, 0, 1))[..., None]
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def apply(frames, depths, profile):
    """frames: PIL images. depths: one array per frame, larger = nearer (Depth Anything style), any scale.
    Depth and focus are smoothed across frames so the blur does not flicker."""
    if not profile:
        return frames
    out, smooth, focus = [], None, None
    for img, d in zip(frames, depths):
        d = np.asarray(d, dtype=np.float32)
        d = (d - d.min()) / max(1e-6, float(d.max() - d.min()))
        smooth = d if smooth is None or smooth.shape != d.shape else smooth * 0.6 + d * 0.4
        f = focus_depth(smooth)
        focus = f if focus is None else focus * 0.8 + f * 0.2
        out.append(lens_edges(bokeh(img, smooth, profile, focus), profile))
    return out
