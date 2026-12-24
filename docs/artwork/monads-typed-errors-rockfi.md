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

## La fabrique des monades / The Monad Factory

The film follows the first `bind` example in both languages. Each machine returns a `Result`. The belt carries the value inside a `Success` to the next machine. The identifiers and amounts are fictional.

- 0–22.5 s. `findOrder` looks up A17. The €42 order passes the €50 limit check unchanged. `charge` produces receipt R731. The animated arrows trace the types of the successful values.
- 22.5–32.6 s. B18 totals €56. A pusher diverts the parcel to a tray on `limit_exceeded`. The payment press stays idle.
- 32.6–45 s. In a separate example, reading `receipt.id` when `receipt` is undefined throws a `TypeError`. A brass gear breaks. The engineer examines it, then puts his head in his hand as he recalls converting exceptions into failures.

ModernGL renders the miniature factory. Ink outlines, hatched shadows and stepped lighting echo the 27 drawings of the engineer, based on the author's portrait. The same red marker on the dial shows the €50 limit in both runs. The receipt feeds through a slot, so the amount stays legible as the paper moves. When the gear breaks, the missing section bounces onto the workbench.

The engineer narrates both language versions using ElevenLabs v4. Sound supplied the original score and mechanical effects. The site publishes the mixed films without standalone voice samples. Optional WebVTT tracks (`film.fr.vtt` and `film.en.vtt`) follow the timing of the narration and place captions above the on-screen code.

The four designs register `short-film-monads` in `ArticleVideo.tsx`. Exports live under `src/assets/videos/posts/short-films/monads/` as `film.{fr,en}.mp4` (H.264, 1280 × 720, 24 fps, AAC stereo) and matching JPEG posters. Keep the posters free of text so the mobile player controls leave the illustration visible.

## In-article figure

`<ConceptMotionFigure assetId="failures-in-the-type">` uses the generic three-stage storyboard from `figureScenes.ts` (motif `pipeline`). Its three stages repeat the article's own statements; there is no bespoke scene.
