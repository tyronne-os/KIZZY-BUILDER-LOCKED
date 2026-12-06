# TRELLIS.2 inside Kizzy: what it is and where to change it
2026-11-29 CST. Code: `third_party/trellis2/` (TJ's fork, MIT, Microsoft). Read from the code and its README; nothing has
been run yet. Lens Mount entry: `web/kv-mount.json` (capability lens, registered, not wired).

## Index
1. [What it does](#1-what-it-does)
2. [How it works](#2-how-it-works)
3. [The controls](#3-the-controls)
4. [What it needs](#4-what-it-needs)
5. [Where to change it](#5-where-to-change-it)
6. [Plan for the Lens Mount](#6-plan-for-the-lens-mount)

## 1. What it does
One picture in, a fully textured 3D asset out (GLB with base colour, roughness, metallic and opacity), from a
4-billion-parameter model. A second pipeline paints PBR textures onto an existing mesh. The README times a 1024-cube
asset at about 17 s on an H100.

## 2. How it works
Three generation stages, each a flow-matching diffusion transformer with its own sampler:
| Stage | Code | Makes |
|---|---|---|
| Sparse structure | `trellis2/models/sparse_structure_flow.py` | which voxels are occupied |
| Shape latent | `trellis2/models/structured_latent_flow.py` | the geometry ("O-Voxel") |
| Texture latent | same family | the surface materials |
Background removal first (`trellis2/pipelines/rembg/`, BiRefNet). Mesh export by `o_voxel.postprocess.to_glb`
(`o-voxel/`, compiled C++/CUDA). Video previews by `trellis2/renderers/` with an HDR environment map.

## 3. The controls
`Trellis2ImageTo3DPipeline.run(image, seed=42, pipeline_type=..., *_sampler_params={...}, preprocess_image=True)`
in `trellis2/pipelines/trellis2_image_to_3d.py`.
- `pipeline_type`: `512`, `1024`, `1024_cascade`, `1536_cascade` (detail against time).
- Sampler params (`trellis2/pipelines/samplers/flow_euler.py`): `steps` (default 50), guidance strength and a
  guidance interval (`guidance_interval_mixin.py`: guidance only between two noise levels).
- Export (`example.py`): `decimation_target`, `texture_size` (4096), `remesh`, then `mesh.simplify(...)`.

## 4. What it needs
- Linux; an NVIDIA GPU with **at least 24 GB** (README: verified on A100 and H100); CUDA Toolkit 12.4 recommended.
- Its own environment: Python 3.10, PyTorch 2.6.0 (`setup.sh`). Highclere runs PyTorch 2.11, so the two must live in
  separate environments, or on separate servers.
- Compiled extras (`setup.sh` flags): flash-attn, cumesh, o-voxel, flexgemm, nvdiffrast, nvdiffrec. `o-voxel` needs the
  Eigen library (a git submodule, not copied here).
- Weights: `microsoft/TRELLIS.2-4B`, downloaded from Hugging Face on first use. Kizzy's own Hugging Face block applies to
  the laptop only; a rented server would download them.
- `setup.sh` installs one package straight from GitHub (`utils3d` at a pinned commit). Review before running.

## 5. Where to change it
| Want | Change |
|---|---|
| Faster drafts | `pipeline_type='512'`, fewer `steps` |
| Finer shape | `1536_cascade`, more `steps` |
| Smaller files | `decimation_target`, `texture_size` |
| Keep the background | `preprocess_image=False` |
| Our own subjects | `train.py` and `configs/` (training needs much more GPU; not for now) |

## 6. Plan for the Lens Mount
A TRELLIS lens would take the Render node's last frame or a reference picture, make a GLB, and show a turntable
preview in the cluster. Needs: a separate GPU server (24 GB or more), the TRELLIS environment built once, and a small
API in front of `run()`. Not built. GPU rental waits for TJ.
