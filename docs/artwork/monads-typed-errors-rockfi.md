# Monads Had Not Convinced Me — cover

Prepared on 2026-12-23 for the article scheduled on 2026-12-29.

## Cover

Generated with the Codex CLI's built-in image generation (`codex exec`), 1664 × 936, then run through `npm run optimize:image`. Mapped by slug in `PostEditorialArt.tsx`, shared by both locales.

Assets: `src/assets/images/posts/editorial/monads-typed-errors-rockfi-source-960.{avif,webp}` and `-source-1600.{avif,webp,jpg}`.

The three sidings stand for the three failures of the article's code sample.

### Final prompt

Use case: stylized-concept. An original editorial blog cover, landscape 16:9, at least 1600x900, exactly 16:9.

Art direction: a detailed inked editorial illustration, clean confident line work with light cross-hatching, flat colours with soft painterly shading, in the spirit of a European graphic novel. Night-time interior, warm lamp light against deep navy and teal shadows, a few small amber and teal light accents. Hand-made feel, not photorealistic, not glossy 3D, not a neon tech network.

Subject: a miniature model railway built on an engineer's wooden desk at night. One main track runs from left to right across the desk and reaches a small lit terminus station on the right. Along the main track there are exactly three railway switches. At each switch, one side track branches off towards the viewer and ends at its own small buffer stop, each with a differently coloured signal lamp: one red, one amber, one teal. A small steam locomotive with one wagon is on the main track, just before the second switch. A desk lamp lights the scene; a mug, a small screwdriver and a closed notebook with a pencil sit beside the tracks. Through a window behind, a quiet town at night.

Composition: the main track reads clearly from left to right as one continuous line, and the three side tracks are clearly separate from each other; the subject occupies the central 75% with breathing room and works under a centred crop to a wide banner as well as a small card. One strong idea readable at thumbnail size: one main line, and a separate, clearly marked siding for each way the journey can stop.

Constraints: no people, no lettering, no numbers, no logos, no watermarks, no readable text anywhere. No recognisable characters or brands.

## In-article figure

`<ConceptMotionFigure assetId="failures-in-the-type">` uses the generic three-stage storyboard from `figureScenes.ts` (motif `pipeline`). Its three stages repeat the article's own statements; there is no bespoke scene.
