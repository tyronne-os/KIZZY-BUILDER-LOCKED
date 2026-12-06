# Advanced Prompting for Maximum Human Realness in Synthetic Image Generation
### A Comprehensive Theory Document for Kizzy Nine

**Author:** Kizzy Builder Lab  
**Date:** 2026-11-29 CST  
**Version:** 1.0  

---

## Abstract

This document is a theory-first treatment of a prompting methodology called **Kizzy Nine** — a nine-section structured prompt architecture designed to defeat the most common failure mode in generative image synthesis: the synthetic look. By encoding the decisions a working film photographer, director of photography, and senior colorist actually make, the prompt provides a model with the same informational scaffolding a real cinematographer gives a camera operator before the first take. The result is not merely better aesthetics; it is a fundamentally different category of image — one that the viewer's perceptual system cannot distinguish from a document of real light.

This paper lays out the theory behind every section, the physics that govern each decision, and the specific language patterns that have been empirically found to shift model behavior toward photographic truth.

---

## Part I: The Problem — Why Generated Images Look Fake

### 1.1 The Synthetic Tell

A model trained on photographs learns the statistical average of what photographs look like. The average of a thousand portraits is not a great portrait; it is a portrait that smells of average. The model's default is to produce what it has seen the most: soft global illumination, saturated color, slightly exaggerated sharpness, and a compression of fine texture into smooth gradients. These choices are not wrong in isolation. Together, they produce the specific uncanniness we call "generated."

The root cause is **distributional averaging**. Unless the prompt explicitly constrains the model's choices at the level of physical causation, it will regress toward the center of its training distribution. That center is not a great photograph. It is a composite of every okay photograph the model has ever seen, weighted toward the most common shooting conditions (ambient light, kit zoom lenses, default JPG processing).

### 1.2 Why Aesthetic Language Fails

Most prompt engineering attempts to solve this by layering aesthetic descriptors: "photorealistic," "8K," "hyper-detailed," "masterpiece," "perfect skin," "beautiful." These words are actively counterproductive for two reasons.

First, they are associated in the training corpus with generated images, not real photographs. A human photographer never writes "photorealistic 8K" in a caption; that phrase appears almost exclusively on model output boards and prompt-sharing sites. The model has learned that these tokens correlate with synthetic-looking images, not real ones. Using them biases the output toward the synthetic distribution.

Second, aesthetic descriptors are **underspecified**. "Beautiful light" could mean a hundred things. "Diffused 2×2 m silk through 3200 K tungsten from camera-left at 25°, with a white bounce card at 3:1 at camera-right" is a physical setup that produces one specific quality of light. The more physically specific a prompt is, the more constrained the solution space, and the more any given output must conform to real-world physics.

**The core thesis of Kizzy Nine:** Replace aesthetic language with physical causation. Tell the model not what the image should look like, but what the physical world that produced it was like. The model, trained on photographs of real physical worlds, will produce an image that looks like a photograph of a real physical world — because that is exactly what you asked for.

### 1.3 The Uncanny Valley of Perfection

There is a specific failure mode worse than general softness: **the perfection trap**. A model that has learned to please will, by default, produce faces without pores, fabric without lint, walls without scuffs, light without falloff. This hyper-cleanliness reads as synthetic immediately, because real life is not clean. Real life has a crease at the toe flex point where the shoe has been worn. Real life has a hairline crack at the base of the chip. Real life has canvas weave showing through the dry scumble of a thinly painted sky.

The antidote is what this methodology calls **the life signal** — deliberate specification of imperfection at the micro level. Not damage, not ugliness, but the small accumulation of use and time that marks an object as having existed in the world before the photographer arrived.

---

## Part II: The Physics of Realism

### 2.1 Light as Physical Event

Light is not a mood; it is a measurement. It has a source (a point, a surface, a window), a direction (the angle between the source and the subject), a quality (hard: sharp shadows; soft: diffused, with large-source behavior), a color temperature (Kelvin), and an intensity ratio between key and fill.

Every great photograph is the record of a specific physical lighting event. The model has seen millions of these records. When you describe a physical lighting event precisely — not the feeling you want but the actual geometry and source quality — the model's learned association between physics and appearance works for you instead of against you.

**Key principles:**

**The 3:1 to 4:1 ratio:** This is the workhorse lighting ratio for portraits and editorial work. The key side of the face receives three to four times as much light as the fill side. It is enough contrast to give dimension without crossing into interrogation lighting. It corresponds roughly to a one-stop difference between key and fill. Any lesser ratio (flatter) loses sculptural dimension; any greater ratio (harder) requires specific narrative justification.

**Diffusion:** Raw tungsten, raw HMI, and direct sunlight all produce hard specular highlights and sharp shadow edges. The human visual system reads hard sources as aggressive, studio-flash, or midday-harsh — none of which is a default of the natural, unhurried world. A 2×2 m or 4×4 m silk converts a hard point source into a broad soft source, wrapping the subject and producing the gentle shadow graduation that film cameras have recorded for a century. Specifying the silk or the equivalent ("window light," "open shade," "overcast sky") tells the model you are in the soft-source regime.

**Golden hour vs. overhead sun:** Sun at eight degrees elevation produces raking warm light at a very low ratio because the sky itself acts as a giant fill card. Sun at 70 degrees elevation produces hard, cool, overhead light with a compression of shadow that flattens form and bleaches color. Generated images default toward the latter because it is statistically more common. Specifying golden hour, blue hour, or overcast eliminates this default.

**Practical lights:** Gas lamps, neon, candles, and domestic bulbs are "practicals" — they appear in the frame and they motivate the light source the camera sees. Naming a practical gives the model two things simultaneously: a visual element in the composition and a physical explanation for the warm ambient. Practically-lit interiors read as real because every element of the frame is consistent with the same physical world.

### 2.2 Optics as Physical Constraint

A lens is not a tool for making pictures; it is a physical system that determines how the three-dimensional world collapses into a two-dimensional plane. Its choices shape the image more fundamentally than almost any other decision.

**Focal length and subject compression:**  
A 24 mm lens, shooting from 1 m, makes a nose look enormous and an ear look distant. A 85 mm lens, shooting from 2 m to fill the same frame, compresses those features into something much closer to how the eye perceives a face from across the table. This is why portrait photographers default to 85–105 mm: not for shallow depth of field, but for facial geometry that matches human spatial memory.

The specific range 50–85 mm prime is the core of the Kizzy Nine camera standard because it encompasses the full range of natural-geometry shooting — from the slight exaggeration of a 50 mm to the gentle compression of an 85 mm. Neither end of this range produces the disturbing geometry of extreme wide angles or the telephoto flatness that reads as paparazzi documentation.

**T-stop (transmission stop) vs. f-stop (aperture):**  
An f-stop is a geometric ratio of aperture diameter to focal length. A T-stop is the measured light transmission of a specific lens — it accounts for glass elements' absorption and coating losses. Cinema lenses are rated in T-stops because a T2.0 on one lens delivers the same exposure as a T2.0 on any other. For the purpose of communicating with a model, using T-stop (T2.0, T2.8) rather than f-stop (f/2, f/2.8) signals cinema context — a world of controlled lighting and deliberate choices.

**T2.0 to T2.8:** This range corresponds to shooting wide open on cinema glass — maximum light transmission, shallow depth of field, and the characteristic "look" of a photographically-lit shot. T2.0 gives slightly more depth falloff; T2.8 gives slightly more definition at the edges of the focus plane. Both are physically distinguishable from the flat, everything-sharp look of a camera phone or a scan.

**The 180-degree shutter rule:**  
In cinema, the shutter angle convention is 180 degrees: the shutter is open for half the duration of one frame. At 24 fps, this produces a 1/48 s exposure. At 1/48 s, a moving subject or camera produces a specific blur that the eye has associated, through decades of cinema, with the feeling of watching a real event unfold. A 1/4000 s exposure freezes motion into glass-like stillness; a 1/13 s exposure blurs it into abstraction. The 180-degree shutter produces motion rendering that reads as documentary real.

For still images, specifying "180-degree shutter" does not literally constrain shutter speed. What it does is activate the model's learned associations between cinema-standard exposure and the entire ecosystem of choices — lighting quality, depth of field, color rendering — that accompanies cinema production. It is a system signal, not a single parameter.

### 2.3 Color Science and the Colorist

Color grading is the final act of image creation. It is also the act most likely to destroy a real image's credibility if done wrong.

**Print emulation grade:**  
Film stocks are photochemical systems. Light causes a physical change in a silver-halide emulsion; the development chemistry produces a specific relationship between exposure and dye density; the final print on paper introduces another layer of transformation. The cumulative effect is a color response that is not linear, not uniform across the spectrum, and deeply shaped by the specific chemical formulations of a given stock (Kodak Portra 160, Fuji Velvia 50, Kodak 5219).

A "print emulation grade" in digital color work is the process of making a digital image respond like it was shot on a specific film stock and printed on a specific paper. The result is color that feels chemical and organic rather than digital and clean. Shadows have color (film stocks lift and tint their shadow tones — often toward blue or green). Highlights have roll-off rather than clipping (film compresses the top of its exposure latitude before it clips; digital clips without warning). Midtones carry the characteristic hue shift of a known emulsion.

**True skin undertones / true material undertones:**  
The most synthetic-looking aspect of generated faces is their color. Models, left to their average, produce skin that is the same orange-pink across all tones, without undertone variation — no cool shadow tones, no warm flush at the apples of the cheeks, no slight olive in the under-eye. Real skin is a complex, layered biological material. The light that reflects from it is modified by the depth it penetrates, the vascularity underneath, the melanin concentration, and the surface texture.

Specifying "true skin undertones" activates the model's learned representation of real, photographed skin — skin with cool shadow tones and warm highlight areas, with the natural variation that results from photographing a biological surface rather than rendering a smooth procedural material.

For non-person subjects (ceramic cups, leather shoes, risograph prints), the equivalent is "true material undertones" — the color behavior of the actual substance photographed. A matte ceramic cup is cool grey with a slight blue cast in shadow and a warm, slightly amber highlight from the raking light. Its shadow tone is not the same color as a highlight; the light bouncing off it has been filtered through the cup's color-reflectance curve. Specifying this explicitly prevents the model from defaulting to a neutral-grey-everywhere ceramic that reads as a CAD model.

**No clipping, fine organic grain, no synthetic sharpening:**  
These three constraints together define what digital destruction of a good image looks like. Clipped highlights lose all information; they become pure white zones with no texture. Synthetic sharpening (high-radius unsharp masking, clarity sliders, structure sliders) adds a halo around every edge that the eye reads immediately as processing artifact. The absence of grain — which all digital-native images have by default — produces a smooth, plastic texture in the shadow areas that reads as rendered, not photographed.

Fine organic grain is not noise. Film grain is silver-halide clumping, spatially correlated, luminance-channel-predominant, and aesthetically neutral-to-positive at fine grain sizes. Digital noise is random, chroma-contaminated, and ugly. Specifying "fine organic grain" activates the film-noise pattern rather than the digital noise pattern, and places the image squarely in the history of photographs rather than the history of renders.

---

## Part III: The Kizzy Nine Architecture

### 3.1 Why Nine Sections

A prompt without structure is a paragraph of competing instructions. The model must infer what matters most, what constrains what, and where conflicts should be resolved. Nine sections with clearly defined scopes eliminate ambiguity by establishing a hierarchy: what is the subject, who or what it is, where it is, why the shot exists, what concrete facts are non-negotiable, what physics govern the frame, how the camera was set up, what the output is, and what must never appear.

This is not arbitrary. It maps precisely onto the information a director of photography needs before shooting:
- What am I shooting? (PRIMA_DONNA)
- Who or what is the subject and how are they positioned? (WHO)
- Where are we and what light is available? (SETTING)
- Why does this shot exist and what feeling does it serve? (REASON)
- What specific details must be present? (FACTS)
- Where is the subject in the frame and how does it move? (PHYSICS)
- What are the camera settings? (DIRECTOR)
- What is the deliverable format? (OUTPUT)
- What must absolutely not appear? (NEGATIVE)

Each section is both prose and a structured query block. The prose gives the model context — a narrative that lets it infer intent. The query block gives it exact values — a checklist that leaves no room for drift.

### 3.2 PRIMA_DONNA — The Star

The word "prima donna" in opera means the principal soprano: the one person the entire production serves. In Kizzy Nine, PRIMA_DONNA is the name of the governing element — the one subject that every other section must serve.

This section is the most important and the most commonly underdeveloped. A prompt that lists many interesting elements without naming a single star will produce an image that is compositionally undecided — the model distributes attention across the frame and nothing reads as the subject.

The PRIMA_DONNA section answers three questions:
1. **What is the star?** (name and type)
2. **What is its purpose?** (what this image is for)
3. **How must it read?** (what the image must communicate about the star)

The `kind` field has four values: `person`, `people`, `thing`, `place`. This field governs which standards Jev applies: for `person` and `people`, it checks skin, hair, fabric, and human aliveness. For `thing` and `place`, it checks material truth and object realness instead.

The `featured_by` field is the secret weapon. It answers: "what is the specific visual element that makes this star the star?" Not "it's beautiful" but "the raking light across the chip in the rim is what makes it a document of use." This phrase directly activates the model's understanding of what the shot is for, which shapes every downstream decision.

### 3.3 WHO — Posture, Shot Size, and Micro-Detail

WHO is not a description of appearance. It is a description of physical state at the moment of the shot: what the subject is doing, how they are positioned, what size they appear in the frame, and what small detail — the micro-detail — makes the image feel like it was caught rather than staged.

The micro-detail is the most photographically important element of this section. It is the difference between a portrait that feels like it was taken and one that feels like it was set up. In a real portrait, there is always a small involuntary element — a slight parting of the lips just before the subject exhales, a tension in the jaw from holding still, the specific way weight has shifted to the left hip. For objects, it is the small mark of use: the crease at the toe flex point, the coffee stain inside the rim, the curl at the lower-left corner of a printed sheet.

**Shot size taxonomy:** The model understands standard cinematographic shot sizes. Using the correct term — extreme close-up, close-up, medium close-up, medium shot, medium long shot, full shot, wide shot, extreme wide shot — directly maps to compositional ratios the model has seen thousands of times in captioned films and photographs.

**Framing geometry for place subjects:** When there is no person or object, WHO must describe the compositional architecture instead — the near/mid/far planes, the specific element that anchors each plane, and the visual path the eye takes through the frame. "One empty French Quarter street; near wet cobbles anchor the foreground; mid-ground lamp and galleries; far shuttered facade closes the top" is a composition brief in prose form.

### 3.4 SETTING — Physical World

SETTING establishes the physical world: where, when, in what weather, with what light already present. It is the director's location survey.

The most critical field is `light_available`. This is not a creative direction — it is a physical description of the light that exists at this location at this moment. Its content must be physically consistent with every lighting field in DIRECTOR. If SETTING says "single raking tungsten from upper left" and DIRECTOR says "golden-hour sun from camera-left," the model receives a contradiction and resolves it by averaging — which is worse than either.

The rule: SETTING.light_available describes the source; DIRECTOR.key describes how the camera relationship to that source is set up. They must be two descriptions of the same physical event.

### 3.5 REASON — Emotional Physics

REASON is the shot's reason for existing. It answers why a photographer picked up a camera at this specific moment. It is not a description of technique; it is a description of the feeling the shot must carry.

This section seems soft compared to the others, but it is load-bearing in a specific way: it provides the model with intent. A model given emotional intent produces images where the compositional choices — where the subject falls in frame, what the light does, what the background is — cohere into a unified statement. Without it, compositional choices are arbitrary.

The `story_beat` field names the moment in time: not "a portrait" but "the instant before the horn speaks." The `first_look` field names the first thing the viewer's eye should land on. The `emphasis` field names what the shot is specifically not about — it rules out what might otherwise compete.

### 3.6 FACTS — Non-Negotiable Details

FACTS is the production checklist. Every detail here must appear in the final frame. These are the elements that, if absent, would make the image unusable for its purpose — the specific typography on the poster, the exact crease in the shoe, the hairline crack at the base of the chip.

FACTS is also where you lock color palette. Named, specific colors — "Fluorescent Pink #FF48B0, Teal #00838A, overprint plum #3A1B3F, cream stock #F2EAD9" — are far more reliable than descriptive language like "pink and teal." The model has seen hex values and named Pantone references in its training data; they activate more specific color representations than descriptive prose.

### 3.7 PHYSICS — Spatial Geometry

PHYSICS governs where the subject sits in the frame, the depth structure of the image, and (for motion) the trajectory and timing of movement.

The `frame_box` field is the most precise element in the entire prompt. It is a four-fraction bounding box in normalized image coordinates: `left,top,right,bottom`, where `0.0,0.0,1.0,1.0` is the full frame. Specifying `0.18,0.22,0.82,0.78` for a product shot tells the model that the subject should occupy roughly the central 60% of the frame width, starting about a quarter of the way down. This is not a suggestion; it is a spatial constraint that, when combined with the shot size in WHO, pins the composition.

The `depth_plane` field establishes the z-axis structure of the image. It names the subject's position in depth and the depth structure around it. This is what prevents the model from producing compositionally flat images where every element appears to be at the same distance from the camera.

### 3.8 DIRECTOR — The Camera Package

DIRECTOR is the technical core of the prompt. It specifies the full camera package: body, lens, focal length, T-stop, depth of field, key light, fill ratio, rim light, white balance, grade, and method. Every field has a specific, physically-grounded value.

The `camera` field names a cinema camera body. Naming a specific body (Arri Alexa 35, Sony Venice 2, RED Dragon) activates the model's knowledge of that system's specific rendering characteristics — the Venice 2's dual native ISO and its behavior in shadow, the Alexa 35's color science and its separation of similar tones. This is not decoration; different cinema cameras have documented, recognizable rendering signatures that model training reflects.

The `lens` field names a specific prime — Cooke S4, Zeiss Master Prime, Leica Summilux-C. Cinema primes have character: a Cooke S4 50 mm has a specific oval bokeh and a warm, slightly low-contrast rendering that is used deliberately in certain genre contexts. Naming the lens is more precise than naming a focal length, because the lens encodes both focal length and characteristic rendering.

The `why` field is the DIRECTOR's reasoning: a single sentence that justifies every choice in this block from first principles. "Sony Venice 2 with 85 mm S4 at T2.8 gives maximum separation between the chipped rim and the table surface at 0.4 m; 3:1 ratio accentuates the matte glaze micro-texture." This field has two effects: it makes the model's internal representation of the shot coherent (all choices are motivated by the same physical situation), and it allows Jev to verify that the choices are physically consistent.

### 3.9 OUTPUT — Deliverable Specification

OUTPUT is the technical specification of the deliverable. `medium` must be exactly one of: `still`, `motion`, `3d_turntable`, `4d`. This field is not a description of content; it is a machine-readable routing instruction that determines which pipeline processes the prompt. Getting this wrong is not an aesthetic failure; it is a routing failure.

`ratio` governs the aspect ratio of the composition. 4:5 is the native format for a vertical portrait (Instagram, tall print); 2.39:1 is cinematic widescreen; 1:1 is editorial square. This choice reshapes everything — a portrait at 4:5 has very different compositional algebra than the same shot at 1:1.

### 3.10 NEGATIVE — What Must Not Appear

NEGATIVE is not a list of aesthetic preferences. It is an enumeration of specific, concrete failure modes known to occur with this type of subject.

Good NEGATIVE entries name specific visual elements, not abstract qualities. "No plastic or waxy skin sheen" is better than "no unrealistic skin." "No warped, garbled, or mis-kerned lettering" is better than "no weird text." "No four-colour CMYK look, no gloss stock, no mockup frame, no watermark" is specific enough to prevent the five most common failures on a printed-poster subject.

The function of NEGATIVE is to suppress the model's most common failure modes for this category of subject, without restricting the solution space for everything else.

---

## Part IV: The Realness Stack — How the Sections Work Together

### 4.1 Physical Coherence as Quality Signal

The power of Kizzy Nine is not in any single field. It is in the coherence of the complete specification. When every section's choices are physically motivated by the same real-world situation — the same light, the same location, the same moment, the same camera position — the model receives a unified description of a real event. Its training distribution strongly favors images that look like they were shot in real physical worlds. By describing a real physical world in enough detail that the model's physical simulation can resolve it, you bias the output toward the high-quality, physically coherent images in the training corpus rather than the synthetic-looking, averaged ones.

Incoherence is the enemy of quality. A prompt that specifies golden-hour outdoor light in SETTING and then specifies a 3200 K tungsten key in DIRECTOR has described a physical impossibility. The model, faced with this contradiction, will average — producing an image that is neither correct outdoor golden hour nor correct indoor tungsten, but a muddy combination of both. The model cannot decide how to weight the contradiction.

### 4.2 The Standard as Learned Prior

Jev's eight standards (framing, environment, light, camera, colorist, texture, life, banned_words) are not arbitrary quality criteria. They are the minimum conditions for an image to be in the same quality regime as the best photographs in the training corpus — the photographs the model has learned to associate with high-quality image production.

Each standard, when met, activates a region of the model's learned representation that is populated by real, photographically-produced images. When all eight are met simultaneously — along with the prima donna and director fidelity checks — the prompt has specified a physical situation consistent with professional image production, and the model's output draws from that portion of its learned representation.

**Framing and subject action** (shot size, posture, micro-expression, interaction with space): These are the elements that separate a photograph taken by someone who cared about the subject from a snapshot. Specifying them tells the model you are in the former regime.

**Environment and depth** (foreground, texture, background separation): Without depth cues, the model's default is a subject floating in front of a soft gradient. With specific foreground and background elements at distinct distances, the model must produce a three-dimensional space — which forces it to reason about the physics of lens behavior, depth of field, and atmospheric perspective.

**Light** (diffused key, ratio, source quality): As described in Part II. The specific language of the light standard — "diffused key with negative fill around 3:1 to 4:1 indoors; outdoors silk, open shade or golden hour, never raw overhead sun" — was developed by testing which language patterns produced the most consistent photography-regime outputs.

**Camera** (cinema body, 50–85 mm prime, T2.0–T2.8, 180-degree shutter): This standard is a minimum cinema production specification. It describes the smallest camera package you would bring to a professional shoot. Any image consistent with this standard was not taken with a phone, was not a quick snapshot, and was not lit by available light alone.

**Colorist** (print emulation grade, no clipping, true undertones, fine organic grain, no synthetic sharpening): These five properties together define an image that was graded by a colorist who understands film chemistry. No image that fails all five simultaneously looks like it was produced for professional distribution.

**Texture** (unretouched skin/material): The specific failure mode this combats is the softening pass. Generated images default to reducing high-frequency texture — smoothing skin, blurring fabric weave, eliminating grain. Specifying visible pores, individual hair strands, fabric weave, and no waxy sheen forces the model to retain the high-frequency information that makes an image feel real.

**Life** (small involuntary movement or natural expression for people; believable weight, scale, imperfection for objects): This is the hardest standard to formalize and the most important for avoiding the perfection trap. Life is not disorder; it is the specific, low-level physics of a thing having existed in the world before the photographer arrived.

**Banned words** (photorealistic, 8K, hyper-detailed, masterpiece, perfect, flawless, beautiful, CGI, render): These are words that, when present in the prompt, bias the model toward its synthetic-output distribution. They should never appear in the prompt text or in any of the query block values.

---

## Part V: Writing for Specific Subject Categories

### 5.1 People — The Hardest Subject

People are the most difficult subject because the human visual system is exquisitely sensitive to facial geometry, skin tone, eye focus, and the subtle physics of a person breathing in a room. The model's default for people — smooth skin, symmetrical features, forward-facing gaze, clean commercial makeup — is the opposite of a real person in a real moment.

**Skin as biology:** Specify the skin as a biological material. "Warm brown complexion, cool shadow undertone, slight warmth at the apples of the cheeks, micro-pores visible in the highlight zone" is a description of a specific, real skin that a camera has photographed. "Beautiful dark skin" is a compliment to a statistical average.

**Eyes as physics:** The eye is a wet, curved surface that specularly reflects the key light. The reflection should appear at the correct angle (consistent with the key light direction), on a surface that is demonstrably round (there should be a gradient from sharp specular to soft iris). Specifying "catch-light from the key at 11 o'clock" activates this physics.

**Expression as micro-event:** The best portraits are taken at a specific fraction of a second when the subject's expression is in transition — not frozen at a held pose, but caught between states. "Cheeks full, lips just parting" is a physical description of a specific moment. "Happy smile" is a category.

### 5.2 Objects — Material Truth

For objects, the equivalent of human realness is material truth: the object must behave optically like the material it is made of. A matte ceramic surface absorbs and scatters light; it has a specific, identifiable sheen at grazing angles and a flat, slightly rough appearance at direct angles. A polished watch crystal is a curved mirror that images the room around it. Bone leather is porous and slightly napped at the edge.

The model has seen thousands of photographs of real materials. When you describe a material with physical precision — its surface treatment, its wear, its behavior in the specific light you have specified — the model produces a surface that behaves according to its learned physics of that material.

**Wear as proof of existence:** An object that shows no wear has never been used. The specific wear pattern of an everyday object — the crease where the shoe bends, the ring where the cup sits in the saucer, the slight softening of the type on a poster that has been handled — proves that the object has had a life before the camera arrived. This is the object equivalent of the micro-detail in WHO.

### 5.3 Places — Atmospheric Perspective

For places, the challenge is depth: a generated exterior defaults to a flat backdrop, with no atmospheric perspective (the slight blue-grey haze that accumulates in distant objects, reducing their contrast and shifting them toward the sky color), no coherent light direction, and no visual path through the frame.

**Three-plane composition:** The clearest signal for a photographically real place is a composition with three distinct depth planes, each with different qualities of light, focus, and contrast. Near things are sharp, contrasty, and saturated. Middle-ground things are slightly less so. Far things are flatter, cooler, and softer. This is not a creative choice; it is the physics of lenses and atmosphere.

**Foreground as anchor:** The near plane is the proof that you are inside the scene rather than looking at a painted backdrop. A foreground element — wet cobblestones, a rippled sand ridge, a table edge — gives the model a surface it must render consistently with the physics of the described light. Wet cobblestones in golden-hour gaslight must have warm specular highlights and cool reflected sky in the shadows of the gaps between stones. Getting this right requires physics, not aesthetics.

**Light direction consistency:** The sun (or the key) is always in one place. Its shadows always point away from it. For every element in the frame — the near cobblestone, the mid-ground lamp post, the far facade — the highlights and shadows must be consistent with the same light source at the same angle. Incoherent light direction is the most common sign of a generated exterior.

---

## Part VI: Common Failure Modes and Their Fixes

### 6.1 Framing Stuck Below 70%

The framing item checks whether the shot size, subject posture, a micro-expression, and the subject's interaction with the space are all specified. The most common failure is a prompt that names the shot size and posture but provides no micro-detail — no specific small thing that makes the moment concrete rather than generic.

**Fix:** Add a micro-detail to WHO.action that is specific to this subject and this moment. Not "standing in the kitchen" but "one hand on the counter, weight on the left hip, looking down at the coffee cup before picking it up." The more physically specific the action, the more the framing item can verify that something specific is being described.

### 6.2 Light Below 70%

This almost always means one of two things: the light_available field in SETTING uses language that is not in the standard's vocabulary (not "diffused key," "open shade," "golden hour," "silk"), or there is a contradiction between SETTING and DIRECTOR.

**Fix:** Use the standard's exact vocabulary. For indoors: "diffused key through [diffusion material] from [direction], white bounce fill at [ratio]." For outdoors: exactly one of "silk," "open shade," "golden hour" — no substitutes, no paraphrases.

### 6.3 Camera Below 70%

This means the prompt does not contain the phrase "180-degree shutter" verbatim, does not name a cinema camera body, does not specify a focal length in the 50–85 mm range, and/or does not specify a T-stop in the T2.0–T2.8 range.

**Fix:** Every one of these four elements must appear, explicitly, in the DIRECTOR section prose and in the query block. The shutter must say "180-degree shutter" (not "1/50 s," not "180°," not "half-shutter"). The body must be a named cinema camera. The focal length and T-stop must be in range.

### 6.4 Colorist Below 70%

For person subjects: the words "print-emulation grade" and "true skin undertones" must appear. The grade must name a specific film stock (Kodak Portra 160, Fuji 400H, Kodak Vision3 5219) for the association to activate correctly.

For thing/place subjects: the words "print-emulation grade" and "true material undertones" must appear. The named film stock should be appropriate to the subject's color palette — Portra for warm editorial, Velvia for saturated landscape, Tri-X for high-contrast graphic work.

### 6.5 Fidelity Below 70%

Low DIRECTOR fidelity means the DIRECTOR section's choices are physically inconsistent with each other or with the other sections. Common causes:
- T-stop inconsistent with subject distance (T2.8 at 0.4 m creates extreme DOF that makes the DIRECTOR fields about focus range contradictory)
- Light direction in DIRECTOR contradicts light_available in SETTING
- Camera body is not a cinema camera (using a DSLR body name, a phone camera, a studio camera not used in cinema contexts)
- The `why` field contradicts the values in the other fields

**Fix:** Write the `why` field last, after all other DIRECTOR fields are set, as a single sentence that explains every other field from first principles of the physical situation.

---

## Part VII: The Document as Model Instruction

This paper exists for a specific purpose: to give a generative model a complete theory of why each element of a Kizzy Nine prompt works the way it does. A model that understands the physical principles behind the standard will be able to write, evaluate, and revise prompts that meet it, not by pattern-matching to examples, but by reasoning from cause to effect.

The theory can be summarized in three rules:

**Rule 1: Describe physical causation, not aesthetic effect.** Don't say "beautiful golden light." Say "sun at eight degrees elevation through atmospheric haze from camera-left, 4:1 ratio with open sky bounce." The model knows what this light looks like; your job is to tell it what physical situation produced it.

**Rule 2: Specify imperfection at the micro level.** The perfection trap is the most reliable signal of synthetic origin. For every subject — people, objects, places — name the specific small mark of use, age, or accident that makes it real. Not the concept of imperfection, but the specific, nameable detail.

**Rule 3: Maintain physical coherence across all sections.** Every section of the prompt must describe the same physical world from a different angle. The light in SETTING must be the same light in DIRECTOR. The subject position in WHO must be consistent with the frame geometry in PHYSICS. The feeling in REASON must be consistent with the technical choices in DIRECTOR. A prompt that is internally coherent at the level of physics will produce an image that is photographically real.

---

## Appendix A: Reference Standards (Jev Eight)

The following are the exact standard texts that Jev evaluates against. These exact phrasings should appear in every prompt they describe.

**Framing:**  
"Framing and subject action are stated: shot size, posture, a micro-expression, interaction with the space."

**Environment:**  
"Environment and depth are stated: a foreground element, set texture and background separation."

**Light:**  
"Light follows the standard: diffused key with negative fill around 3:1 to 4:1 indoors; outdoors silk, open shade or golden hour, never raw overhead sun."

**Camera:**  
"Camera and optics follow the standard: cinema camera, 50 to 85 mm prime at T2.0 to T2.8, 180-degree shutter."

**Colorist (person):**  
"The finish follows the standard: print-emulation grade, no clipping, true skin undertones, fine organic grain, no hyper-HDR or synthetic sharpening."

**Colorist (thing or place):**  
"The finish follows the standard: print-emulation grade, no clipping, true material undertones, fine organic grain, no hyper-HDR or synthetic sharpening."

**Texture (person):**  
"Skin, hair and fabric look unretouched: visible pores, individual hair strands, fabric weave, no waxy or oily sheen."

**Texture (thing or place):**  
"Materials read true: surface sheen, wear, scratches, fibres or ink at the stated scale; no decal-flat or plastic sheen."

**Life (person):**  
"The person looks alive: a small involuntary movement or natural expression, nothing frozen, doll-like or uncanny."

**Life (thing or place):**  
"The star and its space read as real and used: believable weight, scale and imperfection; nothing frozen, toy-like or synthetic."

**Banned words:**  
"The text avoids the banned words: photorealistic, 8K, hyper-detailed, masterpiece, perfect, flawless, beautiful, CGI, render."

---

## Appendix B: Banned Words and Why

The following words must never appear anywhere in a Kizzy Nine prompt:

| Word | Why it harms |
|------|-------------|
| photorealistic | Correlates with synthetic-looking renders in training data |
| 8K | Associated with upscaled generative output boards |
| hyper-detailed | Correlates with over-processed images, texture enhancement artifacts |
| masterpiece | Used in anime-community prompts; activates anime distribution |
| perfect | Activates the perfection trap; suppresses imperfection |
| flawless | Same as above, stronger signal |
| beautiful | Activates the aesthetic-compliment distribution, not the photographic one |
| CGI | Directly activates computer graphics rendering mode |
| render | Same as CGI |

None of these words should appear in PRIMA_DONNA, WHO, SETTING, REASON, FACTS, PHYSICS, DIRECTOR, OUTPUT, or NEGATIVE — including in query block values.

---

## Appendix C: Film Stock Reference

The following stocks are physically accurate references for the colorist grade:

| Stock | Character | Use for |
|-------|-----------|---------|
| Kodak Portra 160 | Warm, fine-grained, lifted shadows, subtle skin tones | Portraits in controlled light, editorial still life |
| Kodak Portra 400 | Warm, slightly more grain, strong shadow lift, great latitude | Natural light portraits, mixed lighting |
| Fuji 400H | Cool-neutral, slight green in shadows, very natural skin | Outdoor portraits, daylight |
| Kodak Vision3 5219 | High-speed cinema stock, strong grain, deep blacks | Night interiors, low-light cinema work |
| Kodak Ektar 100 | Saturated, fine-grained, strong reds | Product, landscape, graphics |
| Kodak Tri-X | High-contrast B&W, coarse grain, deep blacks | High-contrast editorial, documentary |

---

*Document compiled 2026-11-29 CST. For internal use in Kizzy Builder Lab. Governs all Kizzy Nine prompt production.*
