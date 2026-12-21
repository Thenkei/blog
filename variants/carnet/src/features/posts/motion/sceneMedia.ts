/**
 * Below this width a scene is drawn in its compact composition (540 × 720);
 * article-scenes.css and figures.css fold at the same width.
 *
 * The poster, the still and the player of a scene read it with the site's
 * `useMediaQuery` (features/reading), which answers on the first render and
 * follows the query afterwards: they agree from their first frame, a phone
 * never draws the wide scene first, and nothing changes size when the player
 * takes the place of the still.
 */
export const COMPACT_SCENE_QUERY = "(max-width: 650px)";
