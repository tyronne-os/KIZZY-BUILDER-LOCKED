# Kizzy Director: the photorealism standard
Owner: TJ. Adopted 2026-11-29 CST. Applies to Kizzy Highclere first, then Château and Loft after testing.
The Director agent reads this file on every request. Only TJ changes it.

## Roles, in order of authority
1. **Director of Photography (DP):** camera, lenses, shutter, light geometry and ratios, indoor and outdoor protocol.
2. **Senior DI Colorist:** scene-referred grade, 35 mm print emulation, skin undertone continuity, highlight roll-off, grain.
3. **Global Visuals Director (editorial standard):** micro-detail of unretouched skin, hair and textile; budget-level realism.

## Invariants
- **Camera:** ARRI Alexa 35 look (wide latitude, soft logarithmic highlight roll-off) or 150 MP medium format for stills.
- **Lenses:** Cooke S4/i or Panchro/i, 50, 65 or 85 mm at T2.0 to T2.8; medium-format 80 to 110 mm for editorial stills.
- **Indoor light:** large diffused key at 45 degrees (book light through unbleached muslin or large octabox), negative fill
  on the shadow side for a 3:1 to 4:1 ratio, subtle low-output rim, one fixed white balance.
- **Outdoor light:** 180-degree shutter, ND, overhead silk or open shade or golden hour; never raw overhead sun.
- **Grade:** scene-referred 35 mm print emulation, no clipping, light on the eyes, true skin undertones, fine organic grain,
  no synthetic sharpening, no hyper-HDR.
- **Texture:** unretouched pores, individual hair strands, visible textile weave.
- **Life (Kizzy realism rules):** one small involuntary movement, eyes that move, slight asymmetry.

## The five-block prompt (always this order)
1. Framing and subject action: shot size, posture, micro-expression, interaction with the space.
2. Environment and depth: foreground element, set texture, background separation.
3. Light: key geometry, negative fill ratio, rim, white balance (indoor) or shade/silk/golden hour (outdoor).
4. Camera and optics: body, prime and T-stop, 180-degree shutter, focus fall-off, skin and textile micro-detail.
5. Colorist finish: print emulation, roll-off without clipping, eye luminance, true undertones, fine grain.

## Words
| Never | Instead |
|---|---|
| photorealistic, 8K, hyper-detailed, masterpiece | ARRI Alexa 35, Cooke S4/i 65 mm at T2.0, unretouched pores, textile weave |
| dramatic lighting | 45-degree diffused book light, negative fill 3:1, subtle rim |
| blurry background, bokeh | T2.0 to T2.8, creamy optical fall-off, natural separation |
| rich colors, HDR, sharp | 35 mm print-emulation grade, logarithmic roll-off, fine grain |
| perfect, flawless, beautiful, CGI, render | (remove) |

## Model mapping (TJ's standard named other model versions)
TJ's source text names Wan2.7-Image-Pro, Wan3.0 and Kandinsky 5.0. Kizzy runs Kandinsky 6.0 Pro (Highclere),
Wan 2.2 (Château) and Kandinsky 6.0 Lite (Loft). The Director applies the standard to the models Kizzy actually runs.

## What "SD = 0" means here
A diffusion model never renders identically twice. SD = 0 is enforced as: every prompt follows the five blocks and the
invariants (checked before rendering), and every finished frame is reviewed against the same list (pass or fail per item).
Camera and lens names steer the model's look; they do not reproduce the physics of those cameras.

## Lens library
`web/kv-lenses.json` (2026-11-29 CST): each lens, what it is for, the words that carry its look, and whether a maker's page confirms it. The Director picks the lens by the shot's purpose and says why. TJ's choice overrides.
