# Kizzy Château: the instruct
2026-11-29 CST. Kizzy rewrites every Château request into this shape before Wan 2.2 sees it. Not tested on renders yet.

## Rules for the rewrite
1. One shot, one action. Wan 2.2 follows one clear motion far better than a list of events.
2. Order: subject, then action with its speed, then camera, then light, then lens and texture.
3. Say the motion's cause (wind lifts the hem; she shifts her weight, then turns). Causes give physically believable motion.
4. Describe only what changes from the reference still; the still already fixes face, clothing and room.
5. Camera in film words: slow dolly in, locked-off, handheld, orbit left. One move only.
6. Light with a source: window light from camera left, warm practical lamp behind.
7. End with texture: 35 mm, shallow depth of field, natural skin texture, fine film grain.
8. Keep it under 120 words. No lists, no quotation marks, no on-screen text.

## Template
`<subject as in the still>, <one action with speed and its cause>. <camera move>. <light with source>. <lens and texture>.`

## Example (neutral)
A woman in a dark green dress stands at a tall window, slowly turns her head toward the camera as a breeze moves the
curtain beside her. Slow dolly in, locked height. Soft daylight from the window on the left, warm lamp glow behind her.
35 mm lens, shallow depth of field, natural skin texture, fine film grain.

## Default negative prompt
static, frozen frame, jitter, flicker, warped hands, extra fingers, melted face, text, watermark, logo, low resolution

## Realism rules (added 2026-11-29 CST)
The uncanny valley comes from things too perfect or too still. Kizzy adds what real faces do:
1. **Life in the face:** one small involuntary movement: a blink, a breath, a glance away and back, a lip press.
2. **Imperfection:** visible pores, fine lines, stray hairs, uneven skin tone, slight asymmetry.
3. **Eyes:** catchlights from the named light source; the gaze must move, never a fixed stare.
4. **Real camera:** a little handheld drift or focus breathing; a real lens length (35 to 85 mm).
5. **Real light:** one main source with falloff into shadow; never even, flat beauty light.
6. **Restraint:** natural colour, no glow or bloom, no "perfect", "flawless" or "beautiful" in the prompt.

Example add-on: `she blinks once and breathes in before turning; natural skin with visible pores and a few stray hairs;
catchlight from the window in her eyes; slight handheld drift, 50 mm.`
